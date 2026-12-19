"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { OnMount } from "@monaco-editor/react";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/swr";
import { ZBR_LANGUAGE_CONFIG, ZBR_TOKENS_PROVIDER, ZBR_THEME } from "@/lib/zbr-monaco";
import { getZBRCompletions } from "@/lib/zbr-completions";
import { diagnose, type Marker } from "@/lib/zbr-diagnostics";
import { fileName, parseOptions, presetKey, type Option } from "@/lib/commands";
import FunctionPanel from "../../../../components/FunctionPanel";
import ConfirmationModal from "../../../../components/ConfirmationModal";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

type Form = { name: string; trigger: string; body: string; type: string; scope: string; description: string; options: Option[] };

const EMPTY: Form = { name: "", trigger: "", body: "", type: "prefix", scope: "guild", description: "", options: [] };
const TYPES = [["prefix", "Prefix"], ["slash", "Slash"], ["sub-slash", "Sub-slash"], ["interaction", "Interaction"], ["event", "Event"]];
const OPTION_TYPES = ["string", "integer", "boolean", "user", "channel", "role", "number"];

function beforeMount(monaco: typeof import("monaco-editor")) {
  if (monaco.languages.getLanguages().some((l) => l.id === "zbr")) return;
  monaco.languages.register({ id: "zbr" });
  monaco.languages.setLanguageConfiguration("zbr", ZBR_LANGUAGE_CONFIG);
  monaco.languages.setMonarchTokensProvider("zbr", ZBR_TOKENS_PROVIDER);
  monaco.editor.defineTheme("zbr-dark", ZBR_THEME);
  monaco.languages.registerCompletionItemProvider("zbr", {
    triggerCharacters: ["Z"],
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      if (!word.word.startsWith("Z")) return { suggestions: [] };
      return getZBRCompletions(monaco, { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn });
    },
  });
}

export default function CommandPage() {
  const { botId, commandId } = useParams<{ botId: string; commandId: string }>();
  const isNew = commandId === "new";
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const { data, error } = useSWR(isNew ? null : `/api/bots/${botId}/commands?id=${commandId}`, fetcher, { revalidateOnFocus: false, revalidateOnMount: true });

  if (!mounted) return <p className="m-auto dim">Loading...</p>;
  if (error) return <p className="m-auto dim">Could not load this command.</p>;
  if (!isNew && data === undefined) return <p className="m-auto dim">Loading...</p>;
  if (!isNew && data === null) return <p className="m-auto dim">This command does not exist.</p>;

  const options = parseOptions(data?.options);
  const saved: Form = isNew ? EMPTY : {
    name: data.name || "", trigger: data.trigger || "", body: data.body || "", type: data.type || "prefix",
    scope: data.scope || "guild", description: data.description || "", options,
  };
  return <Editor key={commandId} botId={botId} commandId={commandId} saved={saved} />;
}

function Editor({ botId, commandId, saved }: { botId: string; commandId: string; saved: Form }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const isNew = commandId === "new";
  const draftKey = `zbr-draft-${botId}-${commandId}`;
  const [start] = useState(() => {
    try {
      const preset = isNew && sessionStorage.getItem(presetKey(botId));
      if (preset) return { form: { ...saved, ...JSON.parse(preset) } as Form, restored: false };
      const draft = localStorage.getItem(draftKey);
      if (draft) return { form: { ...saved, ...JSON.parse(draft) } as Form, restored: true };
      const old = !isNew && localStorage.getItem(`zbr-draft-${commandId}`);
      if (old && old !== saved.body) return { form: { ...saved, body: old }, restored: true };
    } catch {}
    return { form: saved, restored: false };
  });
  const [form, setForm] = useState<Form>(start.form);
  const [base, setBase] = useState<Form>(saved);
  const [restored, setRestored] = useState(start.restored);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const editor = useRef<Parameters<import("@monaco-editor/react").OnMount>[0] | null>(null);
  const [panel, setPanel] = useState(() => window.innerWidth >= 1200);
  const [problems, setProblems] = useState<Marker[]>([]);
  const [showProblems, setShowProblems] = useState(false);
  const checking = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const slash = form.type === "slash" || form.type === "sub-slash";
  const filename = fileName(form.name);
  const errors = problems.filter((p) => p.severity === "error").length;
  const hints = problems.length - errors;

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const setOption = (i: number, patch: Partial<Option>) => set({ options: form.options.map((o, n) => (n === i ? { ...o, ...patch } : o)) });
  const clearDraft = () => { localStorage.removeItem(draftKey); localStorage.removeItem(`zbr-draft-${commandId}`); };

  useEffect(() => { if (isNew) sessionStorage.removeItem(presetKey(botId)); }, [isNew, botId]);
  useEffect(() => () => { if (checking.current) clearTimeout(checking.current); }, []);

  const mount: OnMount = (instance, monaco) => {
    editor.current = instance;
    const model = instance.getModel();
    if (!model) return;
    const run = () => setProblems(diagnose(monaco, model));
    run();
    instance.onDidChangeModelContent(() => {
      if (checking.current) clearTimeout(checking.current);
      checking.current = setTimeout(run, 300);
    });
  };

  const jump = (m: Marker) => {
    editor.current?.setPosition({ lineNumber: m.line, column: m.column });
    editor.current?.revealLineInCenter(m.line);
    editor.current?.focus();
  };

  const insert = (snippet: string) => {
    const current = editor.current;
    if (!current) return;
    current.focus();
    (current.getContribution("snippetController2") as unknown as { insert(text: string): void }).insert(snippet);
    if (window.innerWidth < 761) setPanel(false);
  };

  const download = () => {
    const head = [`#trigger ${form.trigger}`, `#name ${form.name}`, `#type ${form.type}`, ...(slash ? [`#scope ${form.scope}`, `#description ${form.description}`, ...form.options.map((o) => `#option ${o.name}|${o.description}|${o.type}|${o.required ? "required" : "optional"}`)] : [])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([head.join("\n") + "\n\n" + form.body], { type: "text/plain" }));
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  useEffect(() => {
    if (dirty) localStorage.setItem(draftKey, JSON.stringify(form));
    else localStorage.removeItem(draftKey);
  }, [form, dirty, draftKey]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "s" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  const problem = () => {
    if (!form.name || !form.trigger) return "Name and trigger are required";
    if (slash && form.options.some((o) => !o.name || !o.description)) return "All options need a name and description";
    if (form.type === "interaction" && form.trigger !== "onInteraction" && !(form.trigger.startsWith("onInteraction{") && form.trigger.endsWith("}"))) return "Interaction trigger must be onInteraction or onInteraction{...}";
    if (form.type === "event" && !form.trigger.startsWith("on")) return "Event trigger must start with 'on'";
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const wrong = problem();
    if (wrong) return void toast.error(wrong);
    setSaving(true);
    try {
      const res = await fetch(isNew ? `/api/bots/${botId}/commands` : `/api/bots/${botId}/commands/${commandId}`, {
        method: isNew ? "POST" : "PATCH",
        body: JSON.stringify({ name: form.name, trigger: form.trigger, body: form.body, type: form.type, filename, scope: slash ? form.scope : null, description: slash ? form.description : "", options: slash ? JSON.stringify(form.options) : null }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error);
      clearDraft();
      setBase(form);
      setRestored(false);
      mutate(`/api/bots/${botId}/commands`);
      mutate(`/api/bots/${botId}/commands?id=${commandId}`);
      toast.success(isNew ? "Command created" : "Saved");
      if (isNew) router.replace(`/dashboard/${botId}/commands/${data.id}`);
    } catch (e) {
      toast.error(`${(e instanceof Error && e.message) || "Not saved"}. Your draft is kept.`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const res = await fetch(`/api/bots/${botId}/commands/${commandId}`, { method: "DELETE" });
    if (!res.ok) return void toast.error("Failed to delete command");
    clearDraft();
    toast.success(`Command "${base.name}" deleted`);
    await mutate(`/api/bots/${botId}/commands`);
    router.replace(`/dashboard/${botId}/commands`);
  };

  return (
    <form ref={formRef} className="editor" onSubmit={save} noValidate>
      <div className="meta">
        <Link href={`/dashboard/${botId}/commands`} className="btn back-small" aria-label="Back to commands">←</Link>
        <input className="field" placeholder="Command name" aria-label="Command name" value={form.name} onChange={(e) => set({ name: e.target.value })} autoFocus={isNew} />
        <input className="field mono" placeholder="Trigger" aria-label="Trigger" value={form.trigger} onChange={(e) => set({ trigger: e.target.value })} />
        <select className="field" aria-label="Type" value={form.type} onChange={(e) => {
          const type = e.target.value;
          set({ type, ...(type === "interaction" && !form.trigger.startsWith("onInteraction") ? { trigger: "onInteraction{ }" } : {}) });
        }}>
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button className="btn primary" disabled={saving || (!dirty && !isNew)} title="Ctrl+S">{saving ? "Saving..." : isNew ? "Create" : "Save"}</button>
        <button type="button" className="btn" aria-pressed={panel} onClick={() => setPanel(!panel)}>Functions</button>
        <button type="button" className="btn" onClick={download}>Download</button>
        {!isNew && <button type="button" className="btn" onClick={() => setDeleting(true)}>Delete</button>}
      </div>

      {restored && dirty && (
        <div className="note">
          <span>Restored unsaved changes from last time.</span>
          <button type="button" onClick={() => { clearDraft(); setForm(base); setRestored(false); }}>Discard them</button>
        </div>
      )}

      {slash && (
        <div className="slash">
          <div className="line">
            <select className="field" style={{ flex: "0 0 140px" }} aria-label="Scope" value={form.scope} onChange={(e) => set({ scope: e.target.value })}>
              <option value="guild">Guild</option>
              <option value="global">Global</option>
            </select>
            <input className="field" placeholder="Command description" aria-label="Command description" value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </div>
          {form.options.map((o, i) => (
            <div className="line" key={i}>
              <input className="field" placeholder="Option name" aria-label="Option name" value={o.name} onChange={(e) => setOption(i, { name: e.target.value })} />
              <input className="field" placeholder="Option description" aria-label="Option description" value={o.description} onChange={(e) => setOption(i, { description: e.target.value })} />
              <select className="field" style={{ flex: "0 0 110px" }} aria-label="Option type" value={o.type} onChange={(e) => setOption(i, { type: e.target.value })}>
                {OPTION_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <label className="flex items-center gap-1"><input type="checkbox" checked={o.required} onChange={(e) => setOption(i, { required: e.target.checked })} />Required</label>
              <button type="button" className="btn" aria-label="Remove option" onClick={() => set({ options: form.options.filter((_, n) => n !== i) })}>✕</button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => set({ options: [...form.options, { name: "", description: "", type: "string", required: false }] })}>Add option</button>
        </div>
      )}

      <div className="work">
      <div className="code">
        <MonacoEditor onMount={mount} height="100%" language="zbr" theme="zbr-dark" value={form.body} onChange={(v) => set({ body: v || "" })} beforeMount={beforeMount}
          options={{ minimap: { enabled: false }, fontSize: 14, fontFamily: "'JetBrains Mono', 'Fira Code', monospace", scrollBeyondLastLine: false, wordWrap: "on", automaticLayout: true, padding: { top: 10 } }} />
      </div>
      {panel && <FunctionPanel insert={insert} onClose={() => setPanel(false)} />}
      </div>
      {showProblems && problems.length > 0 && (
        <ul className="problems" aria-label="Problems">
          {problems.map((p, i) => (
            <li key={i}>
              <button type="button" onClick={() => jump(p)}>
                <b>{p.severity === "error" ? "Error" : "Hint"}</b>
                <span className="mono">{p.line}:{p.column}</span>
                <span>{p.message}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="foot">
        <span className="mono truncate">{filename}</span>
        <span>
          <button type="button" className="problems-toggle" aria-expanded={showProblems} disabled={problems.length === 0} onClick={() => setShowProblems(!showProblems)}>
            {problems.length === 0 ? "No problems" : `${errors} error${errors === 1 ? "" : "s"}, ${hints} hint${hints === 1 ? "" : "s"}`}
          </button>
          {" · "}{dirty ? "Unsaved changes" : "Saved"} · Ctrl+S
        </span>
      </div>

      <ConfirmationModal isOpen={deleting} onClose={() => setDeleting(false)} onConfirm={remove} title="Delete command" description={`Delete "${base.name}"? This cannot be undone.`} confirmText="Delete" />
    </form>
  );
}

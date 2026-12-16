"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/swr";
import { Command, commandBody, parseOptions, parseZbr, Preset, presetKey, TEMPLATES } from "@/lib/commands";
import ConfirmationModal from "../../../components/ConfirmationModal";

export default function CommandsPage() {
  const { botId } = useParams<{ botId: string }>();
  const router = useRouter();
  const url = `/api/bots/${botId}/commands`;
  const { data, mutate } = useSWR<Command[]>(url, fetcher);
  const [doomed, setDoomed] = useState<Command | null>(null);
  const files = useRef<HTMLInputElement>(null);
  const list = [...(Array.isArray(data) ? data : [])].sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const openNew = (preset: Preset) => {
    sessionStorage.setItem(presetKey(botId), JSON.stringify(preset));
    router.push(`/dashboard/${botId}/commands/new`);
  };

  const importFiles = async (picked: FileList | null) => {
    let added = 0;
    for (const file of Array.from(picked ?? [])) {
      const res = await fetch(url, { method: "POST", body: commandBody(parseZbr(await file.text(), file.name)) });
      if (res.ok) added++;
      else toast.error(`Could not import ${file.name}`);
    }
    if (added) toast.success(`Imported ${added} command${added === 1 ? "" : "s"}`);
    if (files.current) files.current.value = "";
    mutate();
  };

  const remove = async () => {
    const res = await fetch(`${url}/${doomed!.id}`, { method: "DELETE" });
    if (!res.ok) return void toast.error("Failed to delete command");
    toast.success("Command deleted");
    mutate();
  };

  return (
    <div className="page wide">
      <div className="head">
        <h1>Commands</h1>
        <div className="flex flex-wrap gap-2">
          <input ref={files} type="file" accept=".zbr" multiple hidden onChange={(e) => importFiles(e.target.files)} />
          <button className="btn" onClick={() => files.current?.click()}>Import .zbr</button>
          <Link href={`/dashboard/${botId}/commands/new`} className="btn primary">New command</Link>
        </div>
      </div>
      {!data ? <p className="dim">Loading...</p> : list.length === 0 ? <p className="empty">No commands yet. Make one, import a file, or start from a template.</p> : (
        <table className="table">
          <thead><tr><th>Name</th><th className="hide-small" style={{ width: 110 }}>Type</th><th>Trigger</th><th className="acts" style={{ width: 170 }} /></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/dashboard/${botId}/commands/${c.id}`} className="font-semibold hover:underline">{c.name}</Link></td>
                <td className="hide-small dim">{c.type}</td>
                <td className="mono">{c.trigger}</td>
                <td className="text-right">
                  <button className="btn hide-small" onClick={() => openNew({ name: `${c.name}-copy`, trigger: c.trigger, type: c.type, body: c.body || "", description: c.description, options: parseOptions(c.options) })}>Duplicate</button>{" "}
                  <button className="btn" onClick={() => setDoomed(c)} aria-label={`Delete ${c.name}`}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2 className="mt-8 mb-3">Templates</h2>
      <div className="tiles">
        {TEMPLATES.map((t) => <button key={t.title} onClick={() => openNew(t)}><b>{t.title}</b><span>{t.about}</span></button>)}
      </div>
      <ConfirmationModal isOpen={!!doomed} onClose={() => setDoomed(null)} onConfirm={remove} title="Delete command" description={`Delete "${doomed?.name}"? This cannot be undone.`} confirmText="Delete" />
    </div>
  );
}

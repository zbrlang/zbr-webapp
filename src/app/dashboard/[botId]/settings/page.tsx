"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/swr";
import ConfirmationModal from "../../../components/ConfirmationModal";
import ExportGuideModal from "../../../components/ExportGuideModal";

type Stored = { botToken?: string; guildId?: string; isLoginEnabled?: boolean };

export default function SettingsPage() {
  const { botId } = useParams<{ botId: string }>();
  const { data, error } = useSWR<Stored>(`/api/bots/${botId}/settings`, fetcher, { revalidateOnFocus: false });
  if (error) return <p className="page dim">Could not load the settings.</p>;
  if (!data) return <p className="page dim">Loading...</p>;
  return <Settings key={botId} botId={botId} stored={data} />;
}

function Settings({ botId, stored }: { botId: string; stored: Stored }) {
  const [botToken, setToken] = useState(stored.botToken || "");
  const [guildId, setGuild] = useState(stored.guildId || "");
  const [login, setLogin] = useState(stored.isLoginEnabled ?? true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { mutate } = useSWRConfig();
  const url = `/api/bots/${botId}/settings`;

  const post = async (body: object, done: string) => {
    setBusy(true);
    try {
      const res = await fetch(url, { method: "POST", body: JSON.stringify(body) });
      const { tokenError } = await res.json();
      if (!res.ok) throw new Error();
      if (tokenError) toast.error("The token appears to be invalid.");
      else toast.success(done);
      mutate(url);
      mutate(`/api/bots/${botId}/meta`);
    } catch {
      toast.error("Failed to save");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const res = await fetch(`/api/bots/${botId}`, { method: "DELETE" });
    if (!res.ok) return void toast.error("Failed to delete the bot");
    toast.success("Bot deleted");
    window.location.href = "/dashboard";
  };

  return (
    <div className="page">
      <div className="head"><h1>Settings</h1></div>
      <form onSubmit={(e) => { e.preventDefault(); post({ botToken, guildId }, "Connection updated"); }}>
        <div className="row">
          <div><b>Bot token</b><span>Never share this with anyone.</span></div>
          <div className="flex gap-2">
            <input className="field mono" type={show ? "text" : "password"} aria-label="Bot token" value={botToken} onChange={(e) => setToken(e.target.value)} />
            <button type="button" className="btn" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
          </div>
        </div>
        <label className="row">
          <div><b>Guild ID</b><span>Optional. Limits the bot to one server.</span></div>
          <input className="field mono" value={guildId} onChange={(e) => setGuild(e.target.value)} placeholder="123456789012345678" />
        </label>
        <div className="row"><div /><div><button className="btn primary" disabled={busy}>Update connection</button></div></div>
      </form>
      <div className="row">
        <div><b>Enable login</b><span>Require authentication for dashboard access.</span></div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={login} onChange={(e) => { setLogin(e.target.checked); post({ isLoginEnabled: e.target.checked }, "Security settings updated"); }} />Enabled</label>
      </div>
      <div className="row">
        <div><b>Screen reader support</b><span>Enhanced labels for screen readers.</span></div>
        <span className="dim">Not available yet</span>
      </div>
      <div className="row">
        <div><b>Export project</b><span>Download this bot as a ZIP file.</span></div>
        <div><button className="btn" onClick={() => setExporting(true)}>Export</button></div>
      </div>
      <label className="row">
        <div><b>Import project</b><span>Adds a ZIP's commands and variables. A token in the ZIP replaces this one.</span></div>
        <input className="field" type="file" accept=".zip" disabled={busy} onChange={async (e) => {
          const file = e.target.files?.[0];
          const input = e.target;
          if (!file) return;
          setBusy(true);
          const form = new FormData();
          form.append("file", file);
          const res = await fetch(`/api/bots/${botId}/import`, { method: "POST", body: form }).catch(() => null);
          if (res?.ok) toast.success("Project imported");
          else toast.error((await res?.json().catch(() => null))?.error || "Could not import that file");
          input.value = "";
          setBusy(false);
        }} />
      </label>
      <div className="row">
        <div><b>Delete bot</b><span>Removes all its commands and variables. There is no undo.</span></div>
        <div><button className="btn" onClick={() => setDeleting(true)}>Delete this bot</button></div>
      </div>
      <ExportGuideModal isOpen={exporting} onClose={() => setExporting(false)} onConfirm={() => window.open(`/api/bots/${botId}/export`)} />
      <ConfirmationModal isOpen={deleting} onClose={() => setDeleting(false)} onConfirm={remove} title="Delete bot" description="This permanently deletes the bot with all its commands and variables." confirmText="Delete permanently" confirmValue={botId} />
    </div>
  );
}

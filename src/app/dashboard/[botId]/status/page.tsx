"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/swr";

type Stored = { status?: string; activity?: { type?: string; name?: string }; logging?: boolean };

export default function StatusPage() {
  const { botId } = useParams<{ botId: string }>();
  const { data, error, mutate } = useSWR<Stored>(`/api/bots/${botId}/status`, fetcher);
  if (error) return <p className="page dim">Could not load the status.</p>;
  if (!data) return <p className="page dim">Loading...</p>;
  return <StatusForm key={botId} botId={botId} stored={data} saved={() => mutate()} />;
}

function StatusForm({ botId, stored, saved }: { botId: string; stored: Stored; saved: () => void }) {
  const [status, setStatus] = useState(stored.status || "online");
  const [activityType, setType] = useState(stored.activity?.type || "playing");
  const [activityName, setName] = useState(stored.activity?.name || "");
  const [isLoggingEnabled, setLogging] = useState(stored.logging ?? true);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/bots/${botId}/status`, { method: "POST", body: JSON.stringify({ status, activityType, activityName, isLoggingEnabled }) });
    setBusy(false);
    if (!res.ok) return void toast.error("Failed to save the status");
    toast.success("Status and activity updated");
    saved();
  };

  return (
    <form className="page" onSubmit={save}>
      <div className="head"><h1>Status</h1></div>
      <div className="row">
        <div><b>Presence</b><span>How the bot appears on Discord.</span></div>
        <div className="choices">
          {[["online", "Online"], ["idle", "Idle"], ["dnd", "Do not disturb"], ["invisible", "Invisible"]].map(([v, l]) => (
            <button key={v} type="button" className="btn" aria-pressed={status === v} onClick={() => setStatus(v)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="row">
        <div><b>Activity</b><span>The line under the bot&apos;s name.</span></div>
        <div className="flex flex-wrap gap-2">
          <select className="field" style={{ width: 140 }} aria-label="Activity type" value={activityType} onChange={(e) => setType(e.target.value)}>
            {["playing", "streaming", "listening", "watching", "competing"].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
          <input className="field flex-1" aria-label="Activity name" placeholder="with commands" value={activityName} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <label className="row">
        <div><b>Logging</b><span>Record command usage and errors.</span></div>
        <span className="flex items-center gap-2"><input type="checkbox" checked={isLoggingEnabled} onChange={(e) => setLogging(e.target.checked)} />Enabled</span>
      </label>
      <div className="row"><div /><div><button className="btn primary" disabled={busy}>{busy ? "Saving..." : "Save changes"}</button></div></div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import TopBar from "../../components/TopBar";

export default function NewBotPage() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/bots/new", { method: "POST", body: JSON.stringify({ name, token }) });
      const { botId, error } = await res.json();
      if (!res.ok || !botId) throw new Error();
      let imported = true;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        imported = (await fetch(`/api/bots/${botId}/import`, { method: "POST", body: form })).ok;
      }
      await mutate("/api/bots");
      if (error) toast.error("Bot added, but the token appears to be invalid. Fix it in Settings.");
      else if (!imported) toast.error("Bot added, but the project could not be imported.");
      else toast.success(`Bot "${name}" added`);
      router.push(error ? `/dashboard/${botId}/settings` : `/dashboard/${botId}`);
    } catch {
      toast.error("Could not add the bot");
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <TopBar crumb="New bot" />
      <main className="main">
        <form onSubmit={submit} className="page">
          <Link href="/dashboard" className="dim hover:underline">← All bots</Link>
          <div className="head mt-2"><h1>Add a bot</h1></div>
          <label className="row"><div><b>Bot name</b></div><input className="field" required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="ZBR Assistant" /></label>
          <label className="row"><div><b>Bot token</b><span>From the Discord developer portal.</span></div><input className="field mono" type="password" required value={token} onChange={(e) => setToken(e.target.value)} /></label>
          <label className="row"><div><b>Import project</b><span>Optional .zip of an existing project.</span></div><input className="field" type="file" accept=".zip" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
          <div className="row"><div><b>Where to find the token</b></div><p className="dim">Open the <a className="underline" href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer">Discord developer portal</a>, pick your application, then Bot, then Reset Token. Turn on the Message Content intent there too.</p></div>
          <div className="row"><div /><div className="flex gap-2"><button className="btn primary" disabled={busy}>{busy ? "Connecting..." : "Add bot"}</button><Link href="/dashboard" className="btn">Cancel</Link></div></div>
        </form>
      </main>
    </div>
  );
}

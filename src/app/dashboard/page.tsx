"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { fetcher } from "@/lib/swr";
import TopBar from "../components/TopBar";
import Footer from "../components/Footer";
import { clock, useBot } from "../components/useBot";

type Bot = { id: string; name: string; commandCount: number; variableCount: number };

function BotCard({ bot }: { bot: Bot }) {
  const live = useBot(bot.id);
  const base = `/dashboard/${bot.id}`;
  return (
    <article className="card">
      <Link href={`${base}/overview`} className="top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {live.meta?.avatar ? <img src={live.meta.avatar} alt="" width={44} height={44} /> : <span className="initials">{bot.name.slice(0, 2).toUpperCase()}</span>}
        <span className="min-w-0">
          <b className="block truncate">{bot.name}</b>
          <span className="state" data-on={live.running}>{!live.status ? "Checking..." : live.running ? `Running${live.left !== null ? ` ${clock(live.left)}` : ""}` : "Stopped"}</span>
        </span>
      </Link>
      <div className="counts">
        <Link href={`${base}/commands`}><b>{bot.commandCount}</b> commands</Link>
        <Link href={`${base}/variables`}><b>{bot.variableCount}</b> variables</Link>
      </div>
      <div className="acts">
        <button className={live.running ? "btn" : "btn primary"} onClick={live.toggle} disabled={live.busy || !live.status}>{live.label}</button>
        <Link href={`${base}/commands/new`} className="btn">New command</Link>
        <Link href={`${base}/settings`} className="btn">Settings</Link>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const { data: session } = useSession();
  const { data: bots, error } = useSWR<Bot[]>("/api/bots", fetcher, { revalidateOnFocus: false });
  const [query, setQuery] = useState("");
  const all = Array.isArray(bots) ? bots : [];
  const shown = all.filter((b) => b.name.toLowerCase().includes(query.toLowerCase()));
  const total = (key: "commandCount" | "variableCount") => all.reduce((n, b) => n + b[key], 0);

  return (
    <div className="app">
      <TopBar />
      <main className="main flex flex-col">
        <div className="page wide flex-1">
          <div className="head">
            <div>
              <h1>{session?.user?.name ? `Hey, ${session.user.name}` : "Your bots"}</h1>
              <p className="dim">{bots ? `${all.length} bot${all.length === 1 ? "" : "s"}, ${total("commandCount")} commands, ${total("variableCount")} variables` : "Loading your bots..."}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input className="field" style={{ width: 220 }} placeholder="Search bots" aria-label="Search bots" value={query} onChange={(e) => setQuery(e.target.value)} />
              <Link href="/dashboard/new" className="btn primary">Add new bot</Link>
            </div>
          </div>
          {error && <p className="empty">Could not load your bots. Reload to try again.</p>}
          <div className="cards">
            {shown.map((b) => <BotCard key={b.id} bot={b} />)}
            {bots && !query && <button className="card add" onClick={() => router.push("/dashboard/new")}><b>+</b>Add a bot</button>}
          </div>
          {bots && query && shown.length === 0 && <p className="empty">No bot matches that.</p>}

          <h2 className="mt-8 mb-3">Learn ZBR</h2>
          <div className="tiles">
            {[["Getting started", "Build your first bot in the webapp.", "/docs/guides/webapp-getting-started"], ["Functions", "What every Z function does.", "/docs"], ["Changelog", "What changed in each release.", "/docs/changelog"], ["Get help", "The support bot and community.", "/support-bot"]].map(([title, about, path]) => (
              <a key={title} href={`https://zbrlang.tech${path}`} target="_blank" rel="noopener noreferrer"><b>{title} ↗</b><span>{about}</span></a>
            ))}
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}

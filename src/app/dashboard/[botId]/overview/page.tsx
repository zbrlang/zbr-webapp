"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { fetcher } from "@/lib/swr";
import { Command, Preset, presetKey, TEMPLATES, TYPES } from "@/lib/commands";
import { clock, useBot } from "../../../components/useBot";

export default function OverviewPage() {
  const { botId } = useParams<{ botId: string }>();
  const router = useRouter();
  const bot = useBot(botId);
  const base = `/dashboard/${botId}`;
  const { data: commands } = useSWR<Command[]>(`/api/bots/${botId}/commands`, fetcher);
  const { data: variables } = useSWR<{ id: string }[]>(`/api/bots/${botId}/variables`, fetcher);
  const { data: settings } = useSWR<{ botToken?: string; botId?: string }>(`/api/bots/${botId}/settings`, fetcher, { revalidateOnFocus: false });
  const list = Array.isArray(commands) ? commands : [];
  const invite = settings?.botId ? `https://discord.com/oauth2/authorize?client_id=${settings.botId}&scope=bot+applications.commands&permissions=8` : null;

  const openNew = (preset: Preset) => {
    sessionStorage.setItem(presetKey(botId), JSON.stringify(preset));
    router.push(`${base}/commands/new`);
  };

  const steps = [
    { done: !!settings?.botToken, text: "Add your bot token", href: `${base}/settings` },
    { done: list.length > 0, text: "Create your first command", href: `${base}/commands/new` },
    { done: !!bot.status?.activity?.name, text: "Give it an activity status", href: `${base}/status` },
    { done: bot.running, text: "Run the bot", href: null },
  ];

  return (
    <div className="page wide">
      <div className="head">
        <div className="flex items-center gap-3 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {bot.meta?.avatar && <img src={bot.meta.avatar} alt="" width={44} height={44} />}
          <h1>{bot.meta?.name || "..."}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {invite && <a className="btn" href={invite} target="_blank" rel="noopener noreferrer">Invite to a server ↗</a>}
          <Link href={`${base}/commands/new`} className="btn">New command</Link>
          <button className="btn primary" onClick={bot.toggle} disabled={bot.busy || !bot.status}>{bot.label}</button>
        </div>
      </div>

      <div className="stats">
        <Link href={`${base}/status`}><span>State</span><b>{bot.running ? "Running" : "Stopped"}</b><small>{bot.running && bot.left !== null ? `${clock(bot.left)} left` : "Runs for up to 2 hours"}</small></Link>
        <Link href={`${base}/commands`}><span>Commands</span><b>{commands ? list.length : "–"}</b><small>{TYPES.map((t) => [t, list.filter((c) => c.type === t).length] as const).filter(([, n]) => n).map(([t, n]) => `${n} ${t}`).join(", ") || "None yet"}</small></Link>
        <Link href={`${base}/variables`}><span>Variables</span><b>{variables ? variables.length : "–"}</b><small>Stored values</small></Link>
        <Link href={`${base}/status`}><span>Presence</span><b className="capitalize">{bot.status?.status === "dnd" ? "Busy" : bot.status?.status || "online"}</b><small>{bot.status?.activity?.name ? `${bot.status.activity.type} ${bot.status.activity.name}` : "No activity set"}</small></Link>
      </div>

      <div className="columns">
        <section className="card">
          <h2>Get set up</h2>
          {steps.map((s) => {
            const row = <><span aria-hidden>{s.done ? "■" : "□"}</span><span className={s.done ? "dim line-through" : undefined}>{s.text}</span></>;
            return s.href ? <Link key={s.text} href={s.href} className="item">{row}</Link> : <div key={s.text} className="item">{row}</div>;
          })}
        </section>
        <section className="card">
          <h2>Commands</h2>
          {list.length === 0 && <p className="dim p-3">{commands ? "None yet. Start from a template below." : "Loading..."}</p>}
          {list.slice(0, 6).map((c) => <Link key={c.id} href={`${base}/commands/${c.id}`} className="item"><b>{c.name}</b><span className="dim mono truncate">{c.trigger}</span></Link>)}
          {list.length > 6 && <Link href={`${base}/commands`} className="item dim">All {list.length} commands →</Link>}
        </section>
      </div>

      <h2 className="mt-8 mb-3">Start from a template</h2>
      <div className="tiles">
        {TEMPLATES.map((t) => <button key={t.title} onClick={() => openNew(t)}><b>{t.title}</b><span>{t.about}</span></button>)}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/swr";
import TopBar from "../../components/TopBar";
import { clock, useBot } from "../../components/useBot";

const TABS = ["overview", "commands", "variables", "status", "settings"];

export default function BotLayout({ children }: { children: React.ReactNode }) {
  const { botId } = useParams<{ botId: string }>();
  const path = usePathname();
  const router = useRouter();
  const bot = useBot(botId);
  const { data: bots } = useSWR<{ id: string; name: string }[]>("/api/bots", fetcher, { revalidateOnFocus: false });
  const section = TABS.find((t) => path.startsWith(`/dashboard/${botId}/${t}`)) ?? "overview";
  const { left, refresh } = bot;

  useEffect(() => {
    if (left !== 0) return;
    fetch(`/api/bots/${botId}/stop`, { method: "POST" }).finally(() => refresh());
  }, [left, botId, refresh]);

  return (
    <div className="app">
      <TopBar crumb={bot.meta?.name || "..."}>
        <span className="state hide-small" data-on={bot.running}>{bot.running ? `Running${left !== null ? ` ${clock(left)}` : ""}` : "Stopped"}</span>
        <button className={bot.running ? "btn" : "btn primary"} onClick={bot.toggle} disabled={bot.busy || !bot.status}>{bot.label}</button>
      </TopBar>
      <div className="bot">
        <nav className="rail" aria-label="Bot">
          <Link href="/dashboard" className="back">← All bots</Link>
          <select className="field switch" aria-label="Switch bot" value={botId} onChange={(e) => router.push(`/dashboard/${e.target.value}/${section}`)}>
            {Array.isArray(bots) && bots.some((b) => b.id === botId)
              ? bots.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)
              : <option value={botId}>{bot.meta?.name || "..."}</option>}
          </select>
          {TABS.map((t) => (
            <Link key={t} href={`/dashboard/${botId}/${t}`} className="capitalize" aria-current={section === t ? "page" : undefined}>{t}</Link>
          ))}
          <div className="foot">
            <a href="https://zbrlang.tech/docs" target="_blank" rel="noopener noreferrer">Docs ↗</a>
            <a href="https://zbrlang.tech/docs/guides/webapp-getting-started" target="_blank" rel="noopener noreferrer">Help ↗</a>
          </div>
        </nav>
        <main className="main">{children}</main>
      </div>
    </div>
  );
}

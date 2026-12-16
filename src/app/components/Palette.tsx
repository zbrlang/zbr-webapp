"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/swr";
import type { Command } from "@/lib/commands";
import Dialog from "./Dialog";
import { toggleTheme } from "./theme";

type Item = { label: string; hint: string; run: () => void };

export default function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { botId } = useParams<{ botId?: string }>();
  const { data: bots } = useSWR<{ id: string; name: string }[]>("/api/bots", fetcher);
  const { data: commands } = useSWR<Command[]>(botId ? `/api/bots/${botId}/commands` : null, fetcher);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);

  const go = (url: string) => () => router.push(url);
  const items: Item[] = [
    ...(botId
      ? [
          ...["overview", "commands", "variables", "status", "settings"].map((p) => ({ label: p[0].toUpperCase() + p.slice(1), hint: "this bot", run: go(`/dashboard/${botId}/${p}`) })),
          { label: "New command", hint: "action", run: go(`/dashboard/${botId}/commands/new`) },
          ...(Array.isArray(commands) ? commands : []).map((c) => ({ label: c.name, hint: c.trigger, run: go(`/dashboard/${botId}/commands/${c.id}`) })),
        ]
      : []),
    ...(Array.isArray(bots) ? bots : []).map((b) => ({ label: b.name, hint: "bot", run: go(`/dashboard/${b.id}/overview`) })),
    { label: "All bots", hint: "page", run: go("/dashboard") },
    { label: "Add new bot", hint: "action", run: go("/dashboard/new") },
    { label: "Profile", hint: "account", run: go("/dashboard/profile") },
    { label: "Account settings", hint: "account", run: go("/dashboard/settings") },
    { label: "Switch light / dark", hint: "action", run: toggleTheme },
    { label: "Open the docs", hint: "new tab", run: () => window.open("https://zbrlang.tech/docs", "_blank", "noopener") },
  ];
  const found = items.filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(query.toLowerCase())).slice(0, 40);
  const pick = (i: Item) => { onClose(); i.run(); };

  return (
    <Dialog title="Go to" onClose={onClose}>
      <input
        className="field" autoFocus placeholder="Search pages, bots and commands" aria-label="Search" value={query}
        onChange={(e) => { setQuery(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % (found.length || 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt((at - 1 + found.length) % (found.length || 1)); }
          if (e.key === "Enter" && found[at]) pick(found[at]);
        }}
      />
      <div className="results">
        {found.map((i, n) => (
          <button key={i.label + i.hint + n} aria-selected={n === at} ref={n === at ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined} onPointerMove={() => setAt(n)} onClick={() => pick(i)}>
            <span>{i.label}</span><span className="mono">{i.hint}</span>
          </button>
        ))}
        {found.length === 0 && <p className="dim p-2">Nothing matches.</p>}
      </div>
    </Dialog>
  );
}

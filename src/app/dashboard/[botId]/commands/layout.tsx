"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/swr";

type Command = { id: string; name: string; trigger: string; type: string };
const TYPES = ["prefix", "slash", "sub-slash", "interaction", "event"];

export default function CommandsLayout({ children }: { children: React.ReactNode }) {
  const { botId, commandId } = useParams<{ botId: string; commandId?: string }>();
  const { data, error } = useSWR<Command[]>(`/api/bots/${botId}/commands`, fetcher);
  const [query, setQuery] = useState("");
  const q = query.toLowerCase();
  const all = Array.isArray(data) ? data : [];
  const shown = all.filter((c) => `${c.name} ${c.trigger}`.toLowerCase().includes(q)).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const kinds = [...TYPES, ...new Set(shown.map((c) => c.type).filter((t) => !TYPES.includes(t)))];

  return (
    <div className="commands" data-open={!!commandId}>
      <div className="list">
        <div className="tools">
          <input className="field" placeholder="Search commands" aria-label="Search commands" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Link href={`/dashboard/${botId}/commands/new`} className="btn primary">New</Link>
        </div>
        <div className="items">
          {error && <p className="dim p-2">Could not load commands.</p>}
          {!error && !data && <p className="dim p-2">Loading...</p>}
          {data && shown.length === 0 && <p className="dim p-2">{query ? "Nothing matches." : "No commands yet."}</p>}
          {kinds.map((type) => {
            const group = shown.filter((c) => c.type === type);
            return group.length > 0 && (
              <div key={type}>
                <h3>{type}</h3>
                {group.map((c) => (
                  <Link key={c.id} href={`/dashboard/${botId}/commands/${c.id}`} aria-current={c.id === commandId ? "page" : undefined}>
                    {c.name}<span className="mono">{c.trigger}</span>
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="pane">{children}</div>
    </div>
  );
}

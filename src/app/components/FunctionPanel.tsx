"use client";

import { useState } from "react";
import snippets from "@/lib/snippets.json";

const ALL = Object.entries(snippets as Record<string, { body: string[]; description: string; prefix?: string }>)
  .filter(([name]) => name.startsWith("Z"))
  .map(([name, s]) => ({ name, snippet: s.body.join("\n"), about: s.description }));

export default function FunctionPanel({ insert, onClose }: { insert: (snippet: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const q = query.toLowerCase();
  const found = q ? ALL.filter((f) => `${f.name} ${f.about}`.toLowerCase().includes(q)).sort((a, b) => Number(!a.name.toLowerCase().includes(q)) - Number(!b.name.toLowerCase().includes(q))) : ALL;

  return (
    <aside className="functions" aria-label="Functions">
      <div className="tools">
        <input className="field" placeholder={`Search ${ALL.length} functions`} aria-label="Search functions" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
        <button type="button" className="btn" onClick={onClose} aria-label="Close functions">✕</button>
      </div>
      <div className="items">
        {found.slice(0, 80).map((f) => (
          <button key={f.name} type="button" onClick={() => insert(f.snippet)}>
            <b className="mono">{f.name}</b><span>{f.about}</span>
          </button>
        ))}
        {found.length > 80 && <p className="dim p-2">Search to narrow down the other {found.length - 80}.</p>}
        <a className="p-2 block underline" href="https://zbrlang.tech/docs" target="_blank" rel="noopener noreferrer">Full docs ↗</a>
      </div>
    </aside>
  );
}

"use client";

import { useParams } from "next/navigation";
import { Fragment, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/swr";
import ConfirmationModal from "../../../components/ConfirmationModal";

type Variable = { id: string; name: string; value: string; scope?: string };

export default function VariablesPage() {
  const { botId } = useParams<{ botId: string }>();
  const url = `/api/bots/${botId}/variables`;
  const { data, error, mutate } = useSWR<Variable[]>(url, fetcher);
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<{ id: string | null; name: string; value: string } | null>(null);
  const [doomed, setDoomed] = useState<Variable | null>(null);
  const shown = (Array.isArray(data) ? data : []).filter((v) => `${v.name} ${v.value}`.toLowerCase().includes(query.toLowerCase()));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit?.name) return;
    const res = await fetch(edit.id ? `${url}/${edit.id}` : url, { method: edit.id ? "PATCH" : "POST", body: JSON.stringify({ name: edit.name, value: edit.value }) });
    if (!res.ok) return void toast.error((await res.json().catch(() => null))?.error || "Failed to save the variable");
    toast.success(edit.id ? "Variable updated" : "Variable created");
    setEdit(null);
    mutate();
  };

  const remove = async () => {
    const res = await fetch(`${url}/${doomed!.id}`, { method: "DELETE" });
    if (!res.ok) return void toast.error("Failed to delete variable");
    toast.success("Variable deleted");
    mutate();
  };

  const editor = (
    <tr onKeyDown={(e) => e.key === "Escape" && setEdit(null)}>
      <td><input className="field mono" form="var" placeholder="name" aria-label="Variable name" required autoFocus value={edit?.name ?? ""} onChange={(e) => setEdit({ ...edit!, name: e.target.value })} /></td>
      <td><input className="field mono" form="var" placeholder="value" aria-label="Value" value={edit?.value ?? ""} onChange={(e) => setEdit({ ...edit!, value: e.target.value })} /></td>
      <td className="text-right"><button className="btn primary" form="var">Save</button> <button type="button" className="btn" onClick={() => setEdit(null)} aria-label="Cancel">✕</button></td>
    </tr>
  );

  return (
    <div className="page wide">
      <div className="head">
        <h1>Variables</h1>
        <div className="flex flex-wrap gap-2">
          <input className="field" style={{ width: 200 }} placeholder="Search variables" aria-label="Search variables" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className="btn" disabled={!shown.length} onClick={() => {
            const link = document.createElement("a");
            link.href = URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(shown.map((v) => [v.name, v.value])), null, 2)], { type: "application/json" }));
            link.download = "variables.json";
            link.click();
            URL.revokeObjectURL(link.href);
          }}>Export JSON</button>
          <button className="btn primary" onClick={() => setEdit({ id: null, name: "", value: "" })}>Add variable</button>
        </div>
      </div>
      <form id="var" onSubmit={save} />
      {error ? <p className="empty">Could not load variables.</p>
        : !data ? <p className="dim">Loading...</p>
        : shown.length === 0 && !edit ? <p className="empty">{query ? "Nothing matches." : "No variables yet."}</p>
        : (
          <table className="table">
            <thead><tr><th style={{ width: "30%" }}>Name</th><th>Value</th><th className="acts" style={{ width: 230 }} /></tr></thead>
            <tbody>
              {edit && !edit.id && editor}
              {shown.map((v) => edit?.id === v.id ? <Fragment key={v.id}>{editor}</Fragment> : (
                <tr key={v.id}>
                  <td className="mono">{v.name}{v.scope && v.scope !== "global" && <span className="dim"> ({v.scope})</span>}</td>
                  <td className="mono">{v.value || <span className="dim">empty</span>}</td>
                  <td className="text-right"><button className="btn hide-small" title="Copy the code that reads this variable" onClick={() => navigator.clipboard.writeText(`ZgetVar{${v.name}}`).then(() => toast.success(`Copied ZgetVar{${v.name}}`))}>Copy</button> <button className="btn" onClick={() => setEdit({ id: v.id, name: v.name, value: v.value })}>Edit</button> <button className="btn" onClick={() => setDoomed(v)} aria-label={`Delete ${v.name}`}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      <p className="dim mt-4">In a command, read a value with <code className="mono">ZgetVar{"{name}"}</code> and change it with <code className="mono">ZsetVar{"{name;value}"}</code>.</p>
      <ConfirmationModal isOpen={!!doomed} onClose={() => setDoomed(null)} onConfirm={remove} title="Delete variable" description={`Delete "${doomed?.name}"? This cannot be undone.`} confirmText="Delete" />
    </div>
  );
}

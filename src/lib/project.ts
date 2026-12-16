import { HttpError } from "./errors";
import { TYPES } from "./commands";

export const line = (v: unknown) => String(v ?? "").replace(/[\r\n]+/g, " ").trim();

export function safeFileName(name: unknown) {
  const base = String(name ?? "")
    .replace(/\.zbr$/i, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .slice(0, 60);
  return `${base || "command"}.zbr`;
}

export function uniqueFileName(name: unknown, taken: Set<string>) {
  const file = safeFileName(name);
  let next = file;
  for (let i = 2; taken.has(next); i++) next = file.replace(/\.zbr$/, `-${i}.zbr`);
  taken.add(next);
  return next;
}

const text = (v: unknown, field: string, max: number) => {
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text`);
  if (v.length > max) throw new HttpError(400, `${field} is too long`);
  return v;
};

export function cleanCommand(data: any, partial = false) {
  const out: Record<string, string | null> = {};
  const has = (key: string) => !partial || data?.[key] !== undefined;
  for (const key of ["name", "trigger"]) {
    if (!has(key)) continue;
    out[key] = line(text(data?.[key], key, 200));
    if (!out[key]) throw new HttpError(400, `A command needs a ${key}`);
  }
  if (has("type")) {
    if (!TYPES.includes(data?.type)) throw new HttpError(400, "Unknown command type");
    out.type = data.type;
  }
  if (has("body")) out.body = text(data?.body ?? "", "Code", 100_000);
  if (data?.filename !== undefined) out.filename = safeFileName(data.filename);
  if (data?.scope !== undefined) out.scope = ["guild", "global", "both"].includes(data.scope) ? data.scope : null;
  if (data?.description !== undefined) out.description = line(text(data.description ?? "", "Description", 200));
  if (data?.options !== undefined) out.options = data.options === null ? null : text(data.options, "Options", 20_000);
  return out;
}

export function cleanVariable(data: any) {
  const name = text(data?.name, "Name", 100).trim();
  if (!name) throw new HttpError(400, "A variable needs a name");
  return { name, value: text(String(data?.value ?? ""), "Value", 10_000) };
}

export type Severity = "error" | "hint";
export type Problem = { start: number; end: number; severity: Severity; message: string };
export type Signatures = Record<string, number[]>;

const RUNTIME = new Set(["if", "tryRun", "delay", "repeat", "forSplit", "forJson", "async", "await", "alias", "eval"]);
const ESCAPABLE = new Set(["{", "}", ";", "\\", "Z"]);
const ASCII_ALNUM = /[A-Za-z0-9]/;
const ALNUM = /[\p{L}\p{N}]/u;

function distance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const current = [i + 1];
    for (let j = 0; j < b.length; j++) {
      current.push(Math.min(previous[j] + (a[i] === b[j] ? 0 : 1), previous[j + 1] + 1, current[j] + 1));
    }
    previous = current;
  }
  return previous[b.length];
}

export function suggest(name: string, signatures: Signatures) {
  const lowered = name.toLowerCase();
  const limit = Math.min(3, Math.max(1, Math.floor(name.length / 3)));
  let best: [number, string] | null = null;
  for (const candidate of [...Object.keys(signatures), ...RUNTIME]) {
    const d = candidate.toLowerCase() === lowered ? 0 : distance(lowered, candidate.toLowerCase());
    if (d <= limit && (!best || d < best[0] || (d === best[0] && candidate < best[1]))) best = [d, candidate];
  }
  return best?.[1] ?? null;
}

function statements(text: string) {
  const out: [number, number][] = [];
  let depth = 0;
  let start = -1;
  let end = 0;
  let position = 0;
  for (const line of text.split("\n")) {
    const lineStart = position;
    position += line.length + 1;
    const trimmed = line.trim();
    if (trimmed === "" && depth === 0) continue;
    if (trimmed.startsWith("//") && depth === 0) continue;
    if (start < 0) start = lineStart + (line.length - line.trimStart().length);
    end = lineStart + line.trimEnd().length;
    for (const ch of trimmed) {
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
    }
    if (depth <= 0) {
      out.push([start, end]);
      start = -1;
      depth = 0;
    }
  }
  if (start >= 0) out.push([start, end]);
  return out;
}

function withoutComment(text: string, from: number, to: number) {
  let depth = 0;
  for (let i = from; i < to; i++) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < to && ESCAPABLE.has(text[i + 1])) {
      i++;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
    } else if (ch === "/" && depth === 0 && text[i + 1] === "/" && !(i > from && text[i - 1] === ":")) {
      return text.slice(from, i).trimEnd().length + from;
    }
  }
  return to;
}

function callEnd(text: string, open: number, to: number) {
  let depth = 0;
  for (let i = open; i < to; i++) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < to && ESCAPABLE.has(text[i + 1])) {
      i++;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

function splitArgs(text: string, from: number, to: number) {
  if (from >= to) return [];
  const out: [number, number][] = [];
  let depth = 0;
  let start = from;
  for (let i = from; i < to; i++) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < to && ESCAPABLE.has(text[i + 1])) {
      i++;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
    } else if (ch === ";" && depth === 0) {
      out.push([start, i]);
      start = i + 1;
    }
  }
  out.push([start, to]);
  return out;
}

export function checkZbr(text: string, signatures: Signatures): Problem[] {
  const problems: Problem[] = [];

  const hints = (from: number, to: number) => {
    for (const match of text.slice(from, to).matchAll(/[A-Za-z]+/g)) {
      const word = match[0];
      const known = signatures[word];
      if (word.length >= 4 && known && known[0] === 0) {
        const start = from + match.index;
        problems.push({ start, end: start + word.length, severity: "hint", message: `"${word}" is plain text here. Write Z${word} to run it.` });
      }
    }
  };

  const scan = (from: number, to: number) => {
    let plain = -1;
    const flush = (until: number) => {
      if (plain >= 0) hints(plain, until);
      plain = -1;
    };
    let i = from;
    while (i < to) {
      const ch = text[i];
      if (ch === "\\") {
        const next = text[i + 1];
        if (plain < 0) plain = i;
        if (i + 1 < to && next === "Z") {
          i += 2;
          while (i < to && ALNUM.test(text[i])) i++;
        } else if (i + 1 < to && ESCAPABLE.has(next)) {
          i += 2;
        } else {
          i++;
        }
        continue;
      }
      if (ch === "Z") {
        let nameEnd = i + 1;
        while (nameEnd < to && ASCII_ALNUM.test(text[nameEnd])) nameEnd++;
        const name = text.slice(i, nameEnd);
        if (text[nameEnd] === "{" && nameEnd < to) {
          if (name.length > 1) {
            const end = callEnd(text, nameEnd, to);
            if (end < 0) {
              problems.push({ start: i, end: nameEnd + 1, severity: "error", message: `${name}{ is never closed. Add a } at the end.` });
            } else {
              flush(i);
              const args = splitArgs(text, nameEnd + 1, end - 1);
              const bare = name.slice(1).replace(/^Z+/, "");
              if (!RUNTIME.has(bare)) {
                const known = signatures[bare];
                if (!known) {
                  const hint = suggest(bare, signatures);
                  problems.push({ start: i, end: nameEnd, severity: "error", message: `Z${bare} is not a function${hint ? `. Did you mean Z${hint}?` : ""}` });
                } else if (args.length < known[0]) {
                  problems.push({ start: i, end: nameEnd, severity: "error", message: `Z${bare} needs at least ${known[0]} argument${known[0] === 1 ? "" : "s"}, got ${args.length}` });
                } else if (args.length > known[1]) {
                  problems.push({ start: i, end: nameEnd, severity: "error", message: `Z${bare} takes at most ${known[1]} argument${known[1] === 1 ? "" : "s"}, got ${args.length}` });
                }
              }
              for (const [a, b] of args) scan(a, b);
              i = end;
              continue;
            }
          }
        } else {
          const known = signatures[name.slice(1)];
          if (known && known[0] === 0) {
            flush(i);
            i = nameEnd;
            continue;
          }
        }
      }
      if (plain < 0) plain = i;
      i++;
    }
    flush(to);
  };

  for (const [start, end] of statements(text)) scan(start, withoutComment(text, start, end));
  return problems.sort((a, b) => a.start - b.start);
}

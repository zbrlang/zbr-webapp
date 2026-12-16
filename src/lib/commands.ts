export type Option = { name: string; description: string; type: string; required: boolean };
export type Command = { id: string; name: string; trigger: string; type: string; body?: string; scope?: string; description?: string; options?: string; filename?: string };
export type Preset = { name: string; trigger: string; type: string; body: string; description?: string; options?: Option[]; scope?: string };

export const TYPES = ["prefix", "slash", "sub-slash", "interaction", "event"];

export const TEMPLATES: (Preset & { title: string; about: string })[] = [
  { title: "Ping", about: "Show the bot's latency.", name: "ping", trigger: "!ping", type: "prefix", body: "Pong! Zping ms" },
  { title: "Greeting", about: "Say hello to whoever asked.", name: "hello", trigger: "!hello", type: "prefix", body: "Hello, Zusername!" },
  { title: "Dice roll", about: "Pick a number from 1 to 6.", name: "roll", trigger: "!roll", type: "prefix", body: "You rolled Zrandom{1;6}" },
  { title: "Embed", about: "A reply with a title, text and footer.", name: "info", trigger: "!info", type: "prefix", body: "Ztitle{About this server}\nZdescription{Members: ZmembersCount}\nZfooter{Powered by ZBR}" },
  { title: "Slash command", about: "A /say command with one option.", name: "say", trigger: "say", type: "slash", description: "Repeat what you type", options: [{ name: "text", description: "What to say", type: "string", required: true }], body: "Zoption{text}" },
  { title: "Welcome message", about: "Runs when someone joins.", name: "welcome", trigger: "onMemberJoin", type: "event", body: "Welcome, Zusername!" },
];

export const parseOptions = (raw?: string): Option[] => {
  try { return raw ? JSON.parse(raw) : []; } catch { return []; }
};

export const fileName = (name: string) => (name || "script").toLowerCase().replace(/\s+/g, "-") + ".zbr";

export const presetKey = (botId: string) => `zbr-new-${botId}`;

export function parseZbr(text: string, file: string): Preset {
  const lines = text.replace(/\r/g, "").split("\n");
  const head: Record<string, string> = {};
  const options: Option[] = [];
  let i = 0;
  for (; i < lines.length && lines[i].startsWith("#"); i++) {
    const [key, ...rest] = lines[i].slice(1).split(" ");
    const value = rest.join(" ");
    if (key === "option") {
      const [name, description, type, required] = value.split("|");
      options.push({ name, description, type: type || "string", required: required === "required" });
    } else head[key] = value;
  }
  if (lines[i]?.trim() === "") i++;
  const name = head.name || file.replace(/\.zbr$/, "");
  return { name, trigger: head.trigger || `!${name}`, type: head.type || "prefix", description: head.description || "", scope: head.scope, options, body: lines.slice(i).join("\n") };
}

export const commandBody = (p: Preset, scope = "guild") => {
  const slash = p.type === "slash" || p.type === "sub-slash";
  return JSON.stringify({ name: p.name, trigger: p.trigger, type: p.type, body: p.body, filename: fileName(p.name), scope: slash ? p.scope || scope : null, description: slash ? p.description || "" : "", options: slash ? JSON.stringify(p.options || []) : null });
};

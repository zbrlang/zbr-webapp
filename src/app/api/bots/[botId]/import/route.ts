import { NextRequest } from "next/server";
import * as admin from "firebase-admin";
import { db } from "@/lib/firebase";
import { getDiscordId } from "@/lib/auth";
import { createApiResponse, handleApiError } from "@/lib/api-response";
import { encrypt } from "@/lib/crypto";
import { HttpError } from "@/lib/errors";
import { parseZbr, commandBody } from "@/lib/commands";
import { cleanCommand, cleanVariable } from "@/lib/project";
import AdmZip from "adm-zip";
import Database from "better-sqlite3";
import { randomUUID } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

const MAX_ZIP = 5 * 1024 * 1024;
const MAX_UNPACKED = 20 * 1024 * 1024;
const SCOPES = { global_vars: "global", server_vars: "server", user_vars: "user", channel_vars: "channel" };

type Variable = { scope: string; name: string; value: string; guild_id: string | null; user_id: string | null; channel_id: string | null };
const variableKey = (v: any) => [v.scope || "global", v.name, v.guild_id || "", v.user_id || "", v.channel_id || ""].join("\u0000");

function readVariables(data: Buffer) {
  const dbPath = path.join(os.tmpdir(), `import_${randomUUID()}.db`);
  fs.writeFileSync(dbPath, data);
  try {
    const sqlite = new Database(dbPath, { readonly: true });
    try {
      const found: Variable[] = [];
      const tables = new Set(sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t: any) => t.name));
      for (const [table, scope] of Object.entries(SCOPES)) {
        if (!tables.has(table)) continue;
        for (const row of sqlite.prepare(`SELECT * FROM ${table}`).all() as any[]) {
          found.push({ scope, ...cleanVariable(row), guild_id: row.guild_id || null, user_id: row.user_id || null, channel_id: row.channel_id || null });
        }
      }
      return found;
    } finally {
      sqlite.close();
    }
  } finally {
    fs.rmSync(dbPath, { force: true });
  }
}

function readProject(buffer: Buffer) {
  let entries;
  try {
    entries = new AdmZip(buffer).getEntries();
  } catch {
    throw new HttpError(400, "That is not a ZIP file");
  }
  if (entries.length > 500 || entries.reduce((sum, e) => sum + e.header.size, 0) > MAX_UNPACKED) {
    throw new HttpError(400, "That project is too large");
  }

  const commands: ReturnType<typeof cleanCommand>[] = [];
  const variables: Variable[] = [];
  const settings: Record<string, string> = {};
  let status: Record<string, unknown> | null = null;

  for (const entry of entries) {
    const name = entry.entryName;
    if (name.startsWith("commands/") && name.endsWith(".zbr")) {
      const preset = parseZbr(entry.getData().toString("utf8"), path.basename(name));
      commands.push(cleanCommand(JSON.parse(commandBody(preset))));
    } else if (name === ".env") {
      for (const row of entry.getData().toString("utf8").split("\n")) {
        const [key, ...rest] = row.split("=");
        const value = rest.join("=").trim();
        if (!value) continue;
        if (key === "DISCORD_TOKEN") settings.botToken = encrypt(value);
        if (key === "GUILD_ID") settings.guildId = value;
        if (key === "BOT_ID") settings.botId = value;
      }
    } else if (name === "zbr.json") {
      let config;
      try {
        config = JSON.parse(entry.getData().toString("utf8"));
      } catch {
        throw new HttpError(400, "zbr.json is not valid JSON");
      }
      status = Object.fromEntries(Object.entries(config || {}).filter(([k, v]) => ["status", "activity", "logging"].includes(k) && v != null));
    } else if (name === "zbr.db") {
      variables.push(...readVariables(entry.getData()));
    }
  }
  return { commands, variables, settings, status };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
) {
  try {
    const { botId } = await params;
    const discordId = await getDiscordId();
    const file = (await request.formData()).get("file") as File | null;
    if (!file) throw new HttpError(400, "No file uploaded");
    if (file.size > MAX_ZIP) throw new HttpError(400, "That ZIP is larger than 5 MB");

    const project = readProject(Buffer.from(await file.arrayBuffer()));

    const botRef = db.collection("users").doc(discordId).collection("bots").doc(botId);
    if (!(await botRef.get()).exists) throw new HttpError(404, "Bot not found");

    for (const command of project.commands) await botRef.collection("commands").add(command);

    const existing = new Map((await botRef.collection("variables").get()).docs.map((d) => [variableKey(d.data()), d.ref]));
    let added = 0;
    for (const variable of project.variables) {
      const ref = existing.get(variableKey(variable));
      if (ref) await ref.set(variable, { merge: true });
      else {
        existing.set(variableKey(variable), await botRef.collection("variables").add(variable));
        added++;
      }
    }

    if (Object.keys(project.settings).length) {
      await botRef.collection("config").doc("settings").set(project.settings, { merge: true });
    }
    if (project.status && Object.keys(project.status).length) {
      await botRef.collection("config").doc("status").set(project.status, { merge: true });
    }

    await botRef.update({
      commandCount: admin.firestore.FieldValue.increment(project.commands.length),
      variableCount: admin.firestore.FieldValue.increment(added),
    });

    return createApiResponse({ success: true, importedCommandsCount: project.commands.length, importedVarsCount: project.variables.length });
  } catch (error) {
    return handleApiError(error);
  }
}

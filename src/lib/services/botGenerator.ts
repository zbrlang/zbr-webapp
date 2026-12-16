import { db } from "@/lib/firebase";
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import os from "os";
import { randomUUID } from "crypto";
import { decrypt } from "@/lib/crypto";
import { parseOptions } from "@/lib/commands";
import { line, uniqueFileName } from "@/lib/project";

export async function generateBotProject(discordId: string, botId: string) {
  const botRef = db
    .collection("users")
    .doc(discordId)
    .collection("bots")
    .doc(botId);

  // 1. Generate commands
  const commands = [];
  const commandsSnapshot = await botRef.collection("commands").get();
  const taken = new Set<string>();
  for (const doc of commandsSnapshot.docs) {
    const cmd = doc.data();

    let fileContent = `#trigger ${line(cmd.trigger)}\n`;
    fileContent += `#name ${line(cmd.name)}\n`;
    fileContent += `#type ${line(cmd.type) || "prefix"}\n`;
    if (cmd.scope) fileContent += `#scope ${line(cmd.scope)}\n`;
    if (cmd.description) fileContent += `#description ${line(cmd.description)}\n`;

    const part = (v: unknown) => line(v).replace(/\|/g, "/");
    for (const opt of parseOptions(cmd.options)) {
      fileContent += `#option ${part(opt.name)}|${part(opt.description)}|${part(opt.type)}|${opt.required ? "required" : "optional"}\n`;
    }

    fileContent += `\n${cmd.body || ""}`;

    commands.push({ filename: uniqueFileName(cmd.filename || cmd.name, taken), content: fileContent });
  }

  const statusDoc = await botRef.collection("config").doc("status").get();
  const status = statusDoc.data() || {};
  const zbrJson = JSON.stringify(
    {
      status: status.status,
      activity: status.activity?.name ? status.activity : undefined,
      logging: status.logging,
    },
    null,
    2,
  );

  // 3. Generate .env
  const settingsDoc = await botRef.collection("config").doc("settings").get();
  const settings = settingsDoc.exists ? settingsDoc.data() : {};
  const token = settings?.botToken ? decrypt(settings.botToken) : "";
  const envFile = `DISCORD_TOKEN=${line(token)}
DATABASE_URL=sqlite:./zbr.db
BOT_ID=${line(settings?.botId)}
GUILD_ID=${line(settings?.guildId)}
`;

  // 4. Generate zbr.db
  const dbPath = path.join(os.tmpdir(), `zbr_${randomUUID()}.db`);
  const sqliteDb = new Database(dbPath);

  const tables = [
    `CREATE TABLE IF NOT EXISTS global_vars (bot_id TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL DEFAULT '', PRIMARY KEY (bot_id, name));`,
    `CREATE TABLE IF NOT EXISTS server_vars (bot_id TEXT NOT NULL, guild_id TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL DEFAULT '', PRIMARY KEY (bot_id, guild_id, name));`,
    `CREATE TABLE IF NOT EXISTS user_vars (bot_id TEXT NOT NULL, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL DEFAULT '', PRIMARY KEY (bot_id, guild_id, user_id, name));`,
    `CREATE TABLE IF NOT EXISTS channel_vars (bot_id TEXT NOT NULL, channel_id TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL DEFAULT '', PRIMARY KEY (bot_id, channel_id, name));`,
    `CREATE TABLE IF NOT EXISTS user_cooldowns (bot_id TEXT NOT NULL, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, command TEXT NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY (bot_id, guild_id, user_id, command));`,
    `CREATE TABLE IF NOT EXISTS server_cooldowns (bot_id TEXT NOT NULL, guild_id TEXT NOT NULL, command TEXT NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY (bot_id, guild_id, command));`,
    `CREATE TABLE IF NOT EXISTS global_cooldowns (bot_id TEXT NOT NULL, user_id TEXT NOT NULL, command TEXT NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY (bot_id, user_id, command));`,
  ];
  tables.forEach((t) => sqliteDb.exec(t));

  const varsSnapshot = await botRef.collection("variables").get();
  for (const doc of varsSnapshot.docs) {
    const v = doc.data();
    const scope = v.scope || "global";

    if (scope === "global") {
      sqliteDb
        .prepare(
          `INSERT OR REPLACE INTO global_vars (bot_id, name, value) VALUES (?, ?, ?)`,
        )
        .run(botId, v.name, String(v.value ?? ""));
    } else if (scope === "server") {
      sqliteDb
        .prepare(
          `INSERT OR REPLACE INTO server_vars (bot_id, guild_id, name, value) VALUES (?, ?, ?, ?)`,
        )
        .run(botId, v.guild_id || "", v.name, String(v.value ?? ""));
    } else if (scope === "user") {
      sqliteDb
        .prepare(
          `INSERT OR REPLACE INTO user_vars (bot_id, guild_id, user_id, name, value) VALUES (?, ?, ?, ?, ?)`,
        )
        .run(botId, v.guild_id || "", v.user_id || "", v.name, String(v.value ?? ""));
    } else if (scope === "channel") {
      sqliteDb
        .prepare(
          `INSERT OR REPLACE INTO channel_vars (bot_id, channel_id, name, value) VALUES (?, ?, ?, ?)`,
        )
        .run(botId, v.channel_id || "", v.name, String(v.value ?? ""));
    }
  }

  sqliteDb.close();
  const dbBuffer = fs.readFileSync(dbPath);
  fs.unlinkSync(dbPath);
  const dbBase64 = dbBuffer.toString("base64");

  return { envFile, zbrJson, commands, dbBase64 };
}

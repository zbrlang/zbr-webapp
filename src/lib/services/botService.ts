import { db } from "@/lib/firebase";
import { Bot } from "@/lib/types/bot";
import * as admin from "firebase-admin";
import { encrypt, decrypt } from "@/lib/crypto";
import { HttpError } from "@/lib/errors";
import { cleanCommand, cleanVariable, line } from "@/lib/project";
import { stopRunner } from "@/lib/runner";

const botDoc = (discordId: string, botId: string) =>
  db.collection("users").doc(discordId).collection("bots").doc(botId);

const mustExist = async (ref: admin.firestore.DocumentReference, what: string) => {
  const doc = await ref.get();
  if (!doc.exists) throw new HttpError(404, `${what} not found`);
  return doc;
};

const nameFree = async (discordId: string, botId: string, name: string, self?: string) => {
  const snapshot = await botDoc(discordId, botId).collection("variables").get();
  const clash = snapshot.docs.some((d) => d.id !== self && d.data().name === name && (d.data().scope || "global") === "global");
  if (clash) throw new HttpError(409, `A variable called "${name}" already exists`);
};

export const botService = {
  async listBots(discordId: string): Promise<Bot[]> {
    const botsSnapshot = await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .get();

    return botsSnapshot.docs.map((botDoc) => {
      const data = botDoc.data();
      return {
        id: botDoc.id,
        name: data.name || "Unnamed Bot",
        commandCount: data.commandCount || 0,
        variableCount: data.variableCount || 0,
      };
    });
  },

  async createBot(
    discordId: string,
    name: string,
    token?: string,
  ): Promise<{ botId: string; botIdFromToken: string | null }> {
    name = line(name).slice(0, 100);
    if (!name) throw new HttpError(400, "A bot needs a name");
    token = token?.trim();
    let botIdFromToken = null;
    if (token) {
      try {
        const response = await fetch("https://discord.com/api/v10/users/@me", {
          headers: { Authorization: `Bot ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          botIdFromToken = data.id;
        }
      } catch (e) {
        console.error("Failed to fetch bot ID", e);
      }
    }

    const botRef = await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .add({
        name,
        commandCount: 0,
        variableCount: 0,
      });

    const settings: any = { name };
    if (token) {
      settings.botToken = encrypt(token);
    }
    if (botIdFromToken) {
      settings.botId = botIdFromToken;
    }

    await botRef.collection("config").doc("settings").set(settings);

    return { botId: botRef.id, botIdFromToken };
  },

  async getCommands(discordId: string, botId: string) {
    const snapshot = await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .doc(botId)
      .collection("commands")
      .get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  },

  async addCommand(discordId: string, botId: string, data: any) {
    const command = cleanCommand(data);
    await mustExist(botDoc(discordId, botId), "Bot");
    const docRef = await botDoc(discordId, botId).collection("commands").add(command);
    await botDoc(discordId, botId).update({ commandCount: admin.firestore.FieldValue.increment(1) });
    return { id: docRef.id, ...command };
  },

  async updateCommand(
    discordId: string,
    botId: string,
    commandId: string,
    data: any,
  ) {
    const command = cleanCommand(data, true);
    const ref = botDoc(discordId, botId).collection("commands").doc(commandId);
    await mustExist(ref, "Command");
    await ref.set(command, { merge: true });
  },

  async deleteCommand(discordId: string, botId: string, commandId: string) {
    const ref = botDoc(discordId, botId).collection("commands").doc(commandId);
    await mustExist(ref, "Command");
    await ref.delete();
    await botDoc(discordId, botId).update({ commandCount: admin.firestore.FieldValue.increment(-1) });
  },

  async getVariables(discordId: string, botId: string) {
    const snapshot = await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .doc(botId)
      .collection("variables")
      .get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  },

  async addVariable(discordId: string, botId: string, data: any) {
    const variable = { ...cleanVariable(data), scope: "global" };
    await mustExist(botDoc(discordId, botId), "Bot");
    await nameFree(discordId, botId, variable.name);
    const docRef = await botDoc(discordId, botId).collection("variables").add(variable);
    await botDoc(discordId, botId).update({ variableCount: admin.firestore.FieldValue.increment(1) });
    return { id: docRef.id, ...variable };
  },

  async updateVariable(
    discordId: string,
    botId: string,
    variableId: string,
    data: any,
  ) {
    const variable = cleanVariable(data);
    const ref = botDoc(discordId, botId).collection("variables").doc(variableId);
    const doc = await mustExist(ref, "Variable");
    if (doc.data()?.name !== variable.name) await nameFree(discordId, botId, variable.name, variableId);
    await ref.update(variable);
  },

  async deleteVariable(discordId: string, botId: string, variableId: string) {
    const ref = botDoc(discordId, botId).collection("variables").doc(variableId);
    await mustExist(ref, "Variable");
    await ref.delete();
    await botDoc(discordId, botId).update({ variableCount: admin.firestore.FieldValue.increment(-1) });
  },

  async getStatus(discordId: string, botId: string) {
    const doc = await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .doc(botId)
      .collection("config")
      .doc("status")
      .get();
    return doc.exists ? doc.data() : {};
  },

  async setStatus(discordId: string, botId: string, data: any) {
    const pick = (v: unknown, allowed: string[]) => (allowed.includes(v as string) ? (v as string) : allowed[0]);
    const zbrConfig = {
      status: pick(data?.status, ["online", "idle", "dnd", "invisible"]),
      activity: {
        name: line(data?.activityName).slice(0, 128),
        type: pick(data?.activityType, ["playing", "watching", "listening", "competing", "streaming", "custom"]),
      },
      logging: !!data?.isLoggingEnabled,
    };
    await botDoc(discordId, botId).collection("config").doc("status")
      .set(zbrConfig, { mergeFields: Object.keys(zbrConfig) });
  },

  async getSettings(discordId: string, botId: string) {
    const doc = await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .doc(botId)
      .collection("config")
      .doc("settings")
      .get();
    if (!doc.exists) return {};
    const data = doc.data();
    if (data?.botToken) {
      data.botToken = decrypt(data.botToken);
    }
    return data;
  },

  async updateSettings(discordId: string, botId: string, data: any) {
    const settings: any = {};
    if (typeof data?.name === "string" && line(data.name)) settings.name = line(data.name).slice(0, 100);
    if (typeof data?.botToken === "string") settings.botToken = data.botToken.trim();
    if (typeof data?.guildId === "string") settings.guildId = data.guildId.replace(/\D/g, "").slice(0, 25);
    if (typeof data?.isLoginEnabled === "boolean") settings.isLoginEnabled = data.isLoginEnabled;
    let tokenError = false;
    if (settings.botToken) {
      const response = await fetch("https://discord.com/api/v10/users/@me", {
        headers: { Authorization: `Bot ${settings.botToken}` },
      });
      if (response.ok) {
        const botData = await response.json();
        settings.botId = botData.id;
      } else {
        tokenError = true;
      }
      settings.botToken = encrypt(settings.botToken);
    }
    await db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .doc(botId)
      .collection("config")
      .doc("settings")
      .set(settings, { merge: true });
    return { tokenError };
  },

  async deleteBot(discordId: string, botId: string) {
    const botRef = db
      .collection("users")
      .doc(discordId)
      .collection("bots")
      .doc(botId);
    await stopRunner(discordId, botId).catch((e) => console.error("Could not stop bot before deleting", e));
    await db.recursiveDelete(botRef);
  },
};

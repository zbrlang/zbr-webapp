import { NextRequest } from "next/server";
import { getDiscordId } from "@/lib/auth";
import { generateBotProject } from "@/lib/services/botGenerator";
import { createApiResponse, handleApiError } from "@/lib/api-response";
import { db } from "@/lib/firebase";
import { HttpError } from "@/lib/errors";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
) {
  try {
    const { botId } = await params;
    const discordId = await getDiscordId();

    const projectData = await generateBotProject(discordId, botId);

    if (/^DISCORD_TOKEN=$/m.test(projectData.envFile)) {
      throw new HttpError(400, "Add a bot token in Settings first");
    }

    const response = await fetch(`${process.env.ZBR_SERVER_URL}/run`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ZBR-Secret": process.env.ZBR_SECRET || ""
      },
      body: JSON.stringify({
        botId,
        discordId,
        ...projectData
      })
    });

    const responseBody = await response.text();
    console.log("ZBR server response:", response.status, responseBody);

    if (!response.ok) throw new HttpError(response.status === 400 ? 400 : 502, responseBody || "Failed to start bot");

    await db.collection("users").doc(discordId).collection("bots").doc(botId).collection("config").doc("status").set({ processStatus: "running", startedAt: Date.now() }, { merge: true });
    return createApiResponse({ success: true, status: "running" });
  } catch (error) {
    return handleApiError(error);
  }
}

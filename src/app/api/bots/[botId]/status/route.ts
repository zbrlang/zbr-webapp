import { NextRequest } from "next/server";
import { getDiscordId } from "@/lib/auth";
import { botService } from "@/lib/services/botService";
import { createApiResponse, handleApiError } from "@/lib/api-response";
import { db } from "@/lib/firebase";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
) {
  try {
    const { botId } = await params;
    const discordId = await getDiscordId();

    const stored = await botService.getStatus(discordId, botId);
    const storedStatus = stored?.processStatus || "stopped";

    let processStatus: string = storedStatus;
    let startedAt: number | null = stored?.startedAt ?? null;

    try {
      const res = await fetch(
        `${process.env.ZBR_SERVER_URL}/status/${discordId}/${botId}`,
        {
          headers: { "X-ZBR-Secret": process.env.ZBR_SECRET || "" },
          cache: "no-store",
        },
      );

      if (res.ok) {
        const runner = await res.json();
        processStatus = runner.status === "running" ? "running" : "stopped";
        startedAt = processStatus === "running" ? runner.startedAt ?? null : null;
      }
    } catch {
    }

    if (processStatus !== storedStatus || startedAt !== (stored?.startedAt ?? null)) {
      await db
        .collection("users")
        .doc(discordId)
        .collection("bots")
        .doc(botId)
        .collection("config")
        .doc("status")
        .set({ processStatus, startedAt }, { merge: true });
    }

    return createApiResponse({
      ...stored,
      processStatus,
      startedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
) {
  try {
    const { botId } = await params;
    const discordId = await getDiscordId();
    const data = await request.json();

    await botService.setStatus(discordId, botId, data);
    return createApiResponse({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}

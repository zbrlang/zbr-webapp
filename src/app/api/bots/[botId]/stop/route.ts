import { NextRequest } from "next/server";
import { getDiscordId } from "@/lib/auth";
import { botService } from "@/lib/services/botService";
import { createApiResponse, handleApiError } from "@/lib/api-response";
import { stopRunner } from "@/lib/runner";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
) {
  try {
    const { botId } = await params;
    const discordId = await getDiscordId();

    await stopRunner(discordId, botId);
    return createApiResponse({ success: true, status: "stopped" });
  } catch (error) {
    return handleApiError(error);
  }
}

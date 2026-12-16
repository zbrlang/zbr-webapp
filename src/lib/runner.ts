import { db } from "@/lib/firebase";

export async function stopRunner(discordId: string, botId: string) {
  const response = await fetch(`${process.env.ZBR_SERVER_URL}/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-ZBR-Secret": process.env.ZBR_SECRET || "" },
    body: JSON.stringify({ botId, discordId }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error("Failed to stop bot");
  await db.collection("users").doc(discordId).collection("bots").doc(botId).collection("config").doc("status")
    .set({ processStatus: "stopped", startedAt: null }, { merge: true });
}

import { redirect } from "next/navigation";

export default async function BotPage({ params }: { params: Promise<{ botId: string }> }) {
  redirect(`/dashboard/${(await params).botId}/overview`);
}

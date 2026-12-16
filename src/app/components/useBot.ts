"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/swr";

const LIMIT = 2 * 60 * 60 * 1000;
export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function useBot(botId: string) {
  const { data: meta } = useSWR(`/api/bots/${botId}/meta`, fetcher, { revalidateOnFocus: false });
  const { data: status, mutate } = useSWR(`/api/bots/${botId}/status`, fetcher, { refreshInterval: 30000 });
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const running = status?.processStatus === "running";
  const left = running && status?.startedAt ? Math.max(0, status.startedAt + LIMIT - now) : null;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const toggle = async () => {
    const action = running ? "stop" : "run";
    setBusy(true);
    try {
      const res = await fetch(`/api/bots/${botId}/${action}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setNow(Date.now());
      await mutate();
      toast.success(running ? "Bot stopped" : "Bot started");
    } catch (e) {
      toast.error((e instanceof Error && e.message) || `Could not ${action} the bot`);
    } finally {
      setBusy(false);
    }
  };

  return { meta, status, running, left, busy, toggle, refresh: mutate, label: busy ? (running ? "Stopping..." : "Starting...") : running ? "■ Stop" : "▶ Run" };
}

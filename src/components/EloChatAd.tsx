import { useEffect, useState } from "react";
import { EloAd } from "@elo-ads/web-sdk";
import type { AdCreative } from "@elo-ads/web-sdk";
import type { ChatMessage } from "../types";
import { getEloSdk, initEloSdk } from "../lib/elo";

interface EloChatAdProps {
  messages: ChatMessage[];
  conversationId?: string | null;
  isStreaming: boolean;
}

export function EloChatAd({ messages, conversationId, isStreaming }: EloChatAdProps) {
  const [ad, setAd] = useState<AdCreative | null>(null);

  // Trigger a fresh ad request once a new completed assistant turn appears
  const lastCompletedAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant" && !m.isStreaming && m.content.trim().length > 0);
  const turnKey = lastCompletedAssistant?.id ?? "";

  useEffect(() => {
    if (isStreaming || !turnKey || messages.length < 2) {
      return;
    }

    const sdk = getEloSdk();
    if (!sdk) return;

    const controller = new AbortController();
    let cancelled = false;

    const eloMessages = messages
      .filter((m) => !m.isStreaming && m.content.trim().length > 0)
      .slice(-12)
      .map((m) => ({
        role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.content.slice(0, 1500),
        id: m.id,
        createdAt: new Date(m.created_at || Date.now()).toISOString(),
      }));

    if (eloMessages.length === 0) return;

    initEloSdk()
      .then((status) => {
        if (cancelled || status !== "ready") return null;
        return sdk.fetchAds({
          messages: eloMessages,
          chatId: conversationId ?? undefined,
          placementType: "in_chat",
          signal: controller.signal,
        });
      })
      .then((res) => {
        if (cancelled || !res) return;
        setAd(res.ad ?? null);
      })
      .catch(() => {
        // No-fill, timeout, or network error: hide cleanly without breaking chat
        if (!cancelled) setAd(null);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // Only re-fetch when a completed assistant turn finishes or conversation changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey, conversationId, isStreaming]);

  // Clear stale ad when switching conversations or clearing chat
  useEffect(() => {
    setAd(null);
  }, [conversationId]);

  useEffect(() => {
    if (messages.length === 0) {
      setAd(null);
    }
  }, [messages.length]);

  const sdk = getEloSdk();
  if (!sdk || !ad || messages.length === 0) return null;

  return (
    <div className="pt-2 pb-1 w-full min-w-0">
      <EloAd sdk={sdk} ad={ad} className="w-full" />
    </div>
  );
}

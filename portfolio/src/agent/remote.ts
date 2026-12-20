import type { Source } from "./types";

export type RemoteAnswer = { text: string; sources: Source[]; via?: string; trace?: string; ms?: number; cached?: boolean };
export type RemoteResult = { answer: RemoteAnswer } | { answer: null; reason: string; trace?: string; intent?: string };

const TIMEOUT_MS = 9000;

/**
 * Asks the hosted AI for a natural-language answer. Never throws: on ANY problem (not set up, busy, slow,
 * offline, rate limited, rejected) it says why, so the page can use its built-in writer and show the reason.
 */
export async function askRemoteDetailed(question: string, history: { q: string; a: string }[] = []): Promise<RemoteResult> {
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, history: history.slice(-1) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return { answer: null, reason: res.status === 429 ? "rate-limited" : `http-${res.status}` };
    const data = (await res.json()) as { fallback?: boolean; reason?: unknown; intent?: unknown; text?: unknown; sources?: unknown; via?: unknown; trace?: { id?: unknown; ms?: unknown } };
    const trace = typeof data.trace?.id === "string" ? data.trace.id : undefined;
    if (data.fallback || typeof data.text !== "string" || !data.text) return { answer: null, reason: typeof data.reason === "string" ? data.reason : "no-answer", trace, intent: typeof data.intent === "string" ? data.intent : undefined };
    const sources = Array.isArray(data.sources) ? (data.sources as Source[]).filter((s) => typeof s?.id === "string" && typeof s?.title === "string") : [];
    return {
      answer: { text: data.text, sources, via: typeof data.via === "string" ? data.via : undefined, trace, ms: typeof data.trace?.ms === "number" ? data.trace.ms : undefined, cached: (data as { cached?: unknown }).cached === true },
    };
  } catch {
    return { answer: null, reason: "offline-or-slow" };
  }
}

/** Same call, returning just the answer or null. */
export async function askRemote(question: string): Promise<RemoteAnswer | null> {
  return (await askRemoteDetailed(question)).answer;
}

import type { Source } from "./types";

export type RemoteAnswer = { text: string; sources: Source[] };

const TIMEOUT_MS = 9000;

/**
 * Asks the hosted AI for a natural-language answer. Returns null on ANY problem (not set up, busy, slow,
 * offline, rate limited, rejected) so the page can use its built-in writer instead.
 */
export async function askRemote(question: string): Promise<RemoteAnswer | null> {
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { fallback?: boolean; text?: unknown; sources?: unknown };
    if (data.fallback || typeof data.text !== "string" || !data.text) return null;
    const sources = Array.isArray(data.sources) ? (data.sources as Source[]).filter((s) => typeof s?.id === "string" && typeof s?.title === "string") : [];
    return { text: data.text, sources };
  } catch {
    return null;
  }
}

import { route } from "../../src/agent/router";
import { retrieve } from "../../src/agent/retriever";
import { buildMessages, validateAi } from "../../src/agent/llm";
import { takeDaily, type CounterStore } from "../../src/agent/usage";

/**
 * POST /api/ask  { question }  ->  { text, sources } or { fallback: true }
 *
 * The page never gets the model, the key or the notes. The model is called only when the question passed the
 * same rules as the page (not a refusal, not private) AND matched the notes. Every other case answers
 * { fallback: true } and the page uses its built-in writer.
 */
export const config = {
  path: "/api/ask",
  // Per visitor IP. The free key's own limit and the daily cap below are the other two layers.
  rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ["ip"] },
};

const MAX_QUESTION = 300;
const MAX_BODY = 2000;
const TIMEOUT_MS = 8000;
const FALLBACK = { fallback: true };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** The page may only call its own function: the request's Origin must be the host it is being sent to. */
function allowedHosts(req: Request): Set<string> {
  const hosts = new Set(["localhost", "127.0.0.1"]);
  for (const v of [req.url, process.env.ALLOWED_ORIGIN]) {
    try {
      if (v) hosts.add(new URL(v).hostname);
    } catch { /* ignore a malformed value */ }
  }
  return hosts;
}

async function blobStore(): Promise<CounterStore | null> {
  try {
    const { getStore } = await import("@netlify/blobs");
    const s = getStore("ask-usage");
    return {
      get: async (k) => Number((await s.get(k)) ?? 0),
      set: async (k, v) => void (await s.set(k, String(v))),
    };
  } catch {
    return null;
  }
}

export type Deps = { store?: CounterStore | null; now?: Date };

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const origin = req.headers.get("origin");
  try {
    if (!origin || !allowedHosts(req).has(new URL(origin).hostname)) return json({ error: "Not allowed" }, 403);
  } catch {
    return json({ error: "Not allowed" }, 403);
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json({ error: "Too large" }, 413);

  let question = "";
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: "Too large" }, 413);
    const body = JSON.parse(raw) as { question?: unknown };
    if (typeof body.question === "string") question = body.question.trim();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  if (!question || question.length > MAX_QUESTION) return json({ error: "Bad question" }, 400);

  // Same gate as the page: refusals, private questions and rule answers never reach the model.
  if (route(question).kind !== "retrieve") return json({ ...FALLBACK, reason: "rule" });
  const hits = retrieve(question);
  if (!hits.length) return json({ ...FALLBACK, reason: "no-match" });

  const key = process.env.LLM_API_KEY || process.env.GROQ_API_KEY;
  if (!key) return json({ ...FALLBACK, reason: "not-configured" });

  const store = deps.store === undefined ? await blobStore() : deps.store;
  const cap = Number(process.env.DAILY_CAP) || 300;
  if (store && !(await takeDaily(store, cap, deps.now))) return json({ ...FALLBACK, reason: "busy" });

  const top = hits.map((h) => h.passage);
  const base = (process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || "llama-3.1-8b-instant",
        messages: buildMessages(question, top),
        temperature: 0.2,
        max_tokens: 220,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error("model service answered", res.status);
      return json({ ...FALLBACK, reason: "model-unavailable" });
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = validateAi(data.choices?.[0]?.message?.content ?? "", question, top);
    if (!text) return json({ ...FALLBACK, reason: "rejected" });
    return json({ text, sources: top.map(({ id, title }) => ({ id, title })) });
  } catch (err) {
    console.error("model call failed", err instanceof Error ? err.name : "error");
    return json({ ...FALLBACK, reason: "model-unavailable" });
  }
}

export default (req: Request) => handle(req);

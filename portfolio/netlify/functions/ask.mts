import { route } from "../../src/agent/router";
import { retrieve, getPassage } from "../../src/agent/retriever";
import { buildMessages, checkAi, CHECK_VERSION } from "../../src/agent/llm";
import { normalizeQuestion } from "../../src/agent/curated";
import { takeDaily, type CounterStore } from "../../src/agent/usage";

/**
 * POST /api/ask  { question }  ->  { text, sources } or { fallback: true }
 *
 * The page never gets the model, the key or the notes. The model is called only when the question passed the
 * same rules as the page (not a refusal, not private) AND matched the notes. Every other case answers
 * { fallback: true } and the page uses its built-in writer.
 *
 * Layers that protect a free key: per-IP rate limit, same-site only, a cache so repeat questions cost nothing,
 * a daily cap, a short cool-down after a provider says "slow down", and a second provider as a backup.
 */
export const config = {
  path: "/api/ask",
  rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ["ip"] },
};

const MAX_QUESTION = 300;
const MAX_BODY = 2000;
const TIMEOUT_MS = 9000;
const COOLDOWN_MS = 60_000;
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

export type TextStore = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void> };

async function blobs(name: string): Promise<{ get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void> } | null> {
  try {
    const { getStore } = await import("@netlify/blobs");
    const s = getStore(name);
    return { get: async (k) => (await s.get(k, { type: "text" })) ?? null, set: async (k, v) => void (await s.set(k, v)) };
  } catch {
    return null;
  }
}

export type Provider = { name: string; base: string; key: string; models: string[] };
const list = (v: string | undefined, fallback: string[]) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : fallback);

/** First the main provider, then an optional backup. Any OpenAI-compatible service works. */
export function providers(env = process.env): Provider[] {
  const out: Provider[] = [];
  const k1 = env.LLM_API_KEY || env.GROQ_API_KEY;
  if (k1) {
    out.push({
      name: "primary",
      base: env.LLM_BASE_URL || "https://api.groq.com/openai/v1",
      key: k1,
      models: list(env.LLM_MODEL, ["llama-3.1-8b-instant", "openai/gpt-oss-20b"]),
    });
  }
  const k2 = env.LLM2_API_KEY || env.GEMINI_API_KEY;
  if (k2) {
    out.push({
      name: "backup",
      base: env.LLM2_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai",
      key: k2,
      models: list(env.LLM2_MODEL, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]),
    });
  }
  return out;
}

// Providers that just said "slow down" are skipped for a minute (per running instance).
const coolUntil = new Map<string, number>();
export const resetCooldowns = () => coolUntil.clear();

type Call = { status: number; text?: string };
async function callModel(p: Provider, model: string, messages: unknown): Promise<Call> {
  // Reasoning models spend tokens "thinking" first. Ask for as little as possible so the answer is quick,
  // and leave room in max_tokens for it.
  const gptOss = model.startsWith("openai/gpt-oss");
  const gemini = model.startsWith("gemini");
  const extra = gptOss ? { reasoning_effort: "low", include_reasoning: false } : gemini ? { reasoning_effort: model.includes("lite") ? "minimal" : "low" } : {};
  const res = await fetch(`${p.base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${p.key}` },
    body: JSON.stringify({ model, messages, temperature: 0.2, max_tokens: gptOss || gemini ? 700 : 220, ...extra }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) return { status: res.status };
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return { status: 200, text: data.choices?.[0]?.message?.content ?? "" };
}

export type Deps = { store?: CounterStore | null; cache?: TextStore | null; now?: Date; log?: (line: string) => void };

/**
 * One structured log line per request (search "evt" in Netlify's function logs), and the same trace id and
 * timing in the response so a page can show it. Quota trouble is logged as its own "evt":"quota" line.
 */
export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const started = Date.now();
  const id = crypto.randomUUID().slice(0, 8);
  const log = deps.log ?? ((line: string) => console.log(line));
  const events: Record<string, unknown>[] = [];
  let question = "";

  const finish = (body: Record<string, unknown>, status: number, outcome: string, extra: Record<string, unknown> = {}) => {
    const ms = Date.now() - started;
    // One line per request holds everything, so nothing is lost between log lines. "alert" is set when a quota
    // or key problem happened: search the logs for  "alert":  to find them.
    const alert = events.find((e) => e.evt === "quota");
    log(JSON.stringify({ evt: "ask", id, outcome, status, ms, q: question.slice(0, 120), ...extra, ...(alert ? { alert: alert.kind } : {}), events }));
    return json({ ...body, trace: { id, ms } }, status);
  };
  const fallback = (reason: string, extra: Record<string, unknown> = {}) => finish({ ...FALLBACK, reason, ...extra }, 200, `fallback:${reason}`, extra);

  if (req.method !== "POST") return finish({ error: "Use POST" }, 405, "bad-method");
  const origin = req.headers.get("origin");
  try {
    if (!origin || !allowedHosts(req).has(new URL(origin).hostname)) return finish({ error: "Not allowed" }, 403, "blocked-origin");
  } catch {
    return finish({ error: "Not allowed" }, 403, "blocked-origin");
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return finish({ error: "Too large" }, 413, "too-large");

  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return finish({ error: "Too large" }, 413, "too-large");
    const body = JSON.parse(raw) as { question?: unknown };
    if (typeof body.question === "string") question = body.question.trim();
  } catch {
    return finish({ error: "Bad request" }, 400, "bad-json");
  }
  if (!question || question.length > MAX_QUESTION) return finish({ error: "Bad question" }, 400, "bad-question");

  // Same gate as the page: refusals, private questions and rule answers never reach the model.
  if (route(question).kind !== "retrieve") return fallback("rule");
  const hits = retrieve(question);
  if (!hits.length) return fallback("no-match");
  const found = hits.map((h) => h.passage);
  // The model always also gets the short intro, so a vague question ("what is he like?") still has something to go on.
  const about = getPassage("about");
  const top = about && !found.some((p) => p.id === about.id) ? [...found, about] : found;
  const sources = found.map(({ id: pid, title }) => ({ id: pid, title }));

  // A question already answered (with these same notes) costs nothing.
  const cache = deps.cache === undefined ? await blobs("ask-cache") : deps.cache;
  const fingerprint = await sha256(`v${CHECK_VERSION}|${normalizeQuestion(question)}|${top.map((p) => p.id + p.text).join("|")}`);
  try {
    const hit = cache ? await cache.get(fingerprint) : null;
    if (hit) return finish({ text: hit, sources, cached: true }, 200, "cache-hit", { cached: true });
  } catch { /* cache down: carry on */ }

  // Fastest first (Groq), the other one when it is out of quota or failing.
  const chain = providers();
  if (!chain.length) return fallback("not-configured");

  const counter = deps.store === undefined ? await blobs("ask-usage").then(asCounter) : deps.store;
  const cap = Number(process.env.DAILY_CAP) || 300;
  if (counter && !(await takeDaily(counter, cap, deps.now))) {
    events.push({ evt: "quota", level: "warn", kind: "daily-cap", cap, note: "the site's own daily limit was reached; answers use the built-in writer until tomorrow" });
    return fallback("busy");
  }

  const messages = buildMessages(question, top);
  const detail: string[] = [];
  let rejected: { reason: string; via: string; draft: string } | null = null;
  for (const p of chain) {
    if ((coolUntil.get(p.name) ?? 0) > Date.now()) {
      detail.push(`${p.name}:cooling`);
      continue;
    }
    for (const model of p.models) {
      const t = Date.now();
      let r: Call;
      try {
        r = await callModel(p, model, messages);
      } catch (err) {
        const why = err instanceof Error ? err.name : "error";
        detail.push(`${p.name}:${model}:${why}`);
        events.push({ evt: "provider", provider: p.name, model, result: why, ms: Date.now() - t });
        break; // timeout or network: try the next provider
      }
      events.push({ evt: "provider", provider: p.name, model, result: r.status, ms: Date.now() - t });
      if (r.status === 200) {
        const verdict = checkAi(r.text ?? "", question, top);
        const via = `${p.name}:${model}`;
        if (!verdict.ok) {
          // Keep the draft in the log (it is built from the public notes) so a too-strict check can be tuned.
          rejected = { reason: verdict.reason, via, draft: (r.text ?? "").slice(0, 400) };
          detail.push(`${via}:rejected-${verdict.reason}`);
          events.push({ evt: "rejected", via, reason: verdict.reason, draft: rejected.draft });
          break; // try the other provider (a different model may write it better), not this one's next model
        }
        try {
          await cache?.set(fingerprint, verdict.text);
        } catch { /* cache down: still answer */ }
        return finish({ text: verdict.text, sources, via }, 200, "model", { via });
      }
      detail.push(`${p.name}:${model}:${r.status}`);
      if (r.status === 429) {
        coolUntil.set(p.name, Date.now() + COOLDOWN_MS);
        events.push({ evt: "quota", level: "warn", kind: "provider-limit", provider: p.name, model, note: "the provider says it is out of free quota; skipped for a minute" });
        break; // out of quota: next provider
      }
      if (r.status === 400 || r.status === 404) continue; // this model is not available: try the next model
      if (r.status === 401 || r.status === 403) events.push({ evt: "quota", level: "error", kind: "key-rejected", provider: p.name, note: "the provider rejected the API key; check it in Netlify" });
      break; // bad key, server error: next provider
    }
  }
  if (rejected) return fallback("rejected", { why: rejected.reason, via: rejected.via });
  return fallback("model-unavailable", { detail });
}

const asCounter = (s: Awaited<ReturnType<typeof blobs>>): CounterStore | null =>
  s ? { get: async (k) => Number((await s.get(k)) ?? 0), set: async (k, v) => s.set(k, String(v)) } : null;

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default (req: Request) => handle(req);

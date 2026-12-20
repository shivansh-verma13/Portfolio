import { getPassage } from "./retriever";

/** Questions a visitor can click next. Each one points at the passage that answers it. */
export const BANK: { q: string; id: string }[] = [
  { q: "Where do you work?", id: "edmo-role" },
  { q: "How much did you reduce latency?", id: "edmo-speed" },
  { q: "How did you improve API response time?", id: "edmo-api" },
  { q: "How much manual work did the Slate CRM automation cut?", id: "edmo-crm" },
  { q: "How did you optimize LCP?", id: "edmo-frontend-perf" },
  { q: "Do you know RAG?", id: "edmo-rag" },
  { q: "Have you worked with LLM agents?", id: "edmo-agents" },
  { q: "How do you evaluate your LLM responses?", id: "edmo-evals" },
  { q: "Do you build voicebots?", id: "edmo-bots" },
  { q: "Which universities use your chatbots?", id: "edmo-customers" },
  { q: "Have you worked with clients?", id: "edmo-clients" },
  { q: "Do you do code reviews or mentor anyone?", id: "edmo-leadership" },
  { q: "Tell me about the Interview Analyzer", id: "edmo-analyzer" },
  { q: "Tell me about SecureBlink", id: "secureblink" },
  { q: "What did you do at PgVala?", id: "pgvala" },
  { q: "Tell me about Hattyhood", id: "hattyhood" },
  { q: "Where have you worked before?", id: "employment-timeline" },
  { q: "How many years of experience do you have?", id: "experience-years" },
  { q: "What projects have you built?", id: "projects-overview" },
  { q: "Tell me about the Notes app", id: "notes-app" },
  { q: "Tell me about the AI Interviewer project", id: "ai-interviewer" },
  { q: "Tell me about the AI Companion", id: "ai-companion" },
  { q: "What is MERN-GPT?", id: "llm-engine" },
  { q: "Tell me about the low-latency chat app", id: "chat-app" },
  { q: "What is Dashboard Builder?", id: "dashboard-builder" },
  { q: "What is VideoMeet?", id: "video-meet" },
  { q: "Did you win a hackathon?", id: "hackathon" },
  { q: "Where did you study?", id: "education" },
  { q: "What AI skills do you have?", id: "skills-ai" },
  { q: "Do you know Python?", id: "skills-python" },
  { q: "Do you know React?", id: "skills-frontend" },
  { q: "Do you know Node.js?", id: "skills-backend" },
  { q: "Which databases do you work with?", id: "skills-data" },
  { q: "Do you know Docker?", id: "skills-cloud" },
  { q: "What vector databases have you used?", id: "skills-vector" },
  { q: "Which languages do you speak?", id: "languages" },
  { q: "When can you join?", id: "availability" },
];

/** Good questions to offer when nothing in the last answer points anywhere. */
export const DEFAULTS = [
  "Why should we hire him?",
  "What projects have you built?",
  "Did you win a hackathon?",
  "How can I contact you?",
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
const head = (id: string) => id.split("-")[0];

function similarity(a: string, b: string): number {
  const pa = getPassage(a);
  const pb = getPassage(b);
  if (!pa || !pb) return 0;
  const ta = new Set(pa.tags);
  const tb = new Set(pb.tags);
  const shared = [...ta].filter((t) => tb.has(t)).length;
  const union = new Set([...ta, ...tb]).size || 1;
  return shared / union + (head(a) === head(b) ? 0.4 : 0);
}

/**
 * Up to `n` next questions that relate to the passages just used, skipping anything already asked.
 * Falls back to general questions so the visitor always has somewhere to go.
 */
export function followUps(sourceIds: string[], asked: string[] = [], n = 3): string[] {
  const seen = new Set(asked.map(norm));
  const used = new Set(sourceIds);
  const fresh = BANK.filter((b) => !seen.has(norm(b.q)) && !used.has(b.id));
  const ranked = fresh
    .map((b, i) => ({ q: b.q, i, score: Math.max(0, ...sourceIds.map((s) => similarity(s, b.id))) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.q);
  const out = ranked.slice(0, n);
  for (const d of DEFAULTS) {
    if (out.length >= n) break;
    if (!seen.has(norm(d)) && !out.includes(d)) out.push(d);
  }
  return out;
}

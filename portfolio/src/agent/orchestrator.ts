import type { Answer, AskHooks, Passage, Stage } from "./types";
import { route } from "./router";
import { getPassage, retrieve } from "./retriever";
import { splitSentences, writeExtractive } from "./writer-extractive";
import { check } from "./checker";
import { askRemoteDetailed } from "./remote";
import { curatedFor } from "./curated";
import { followUps } from "./followups";

export const suggestedQuestions: string[] = [
  "How fast is your assistant?",
  "What did you build at EDMO?",
  "Tell me about the Notes app",
  "Did you win a hackathon?",
];

const REFUSAL =
  "I only answer questions about Shivansh's work, projects and background. Try \"What did you build at EDMO?\" or \"Did you win a hackathon?\"";
const NO_NOTES = "I don't have that in my notes. Email him and he will tell you directly.";

const toSources = (ps: Passage[]) => ps.map(({ id, title }) => ({ id, title }));

/** Answers a question, then adds next-question pills that relate to what was just said. */
export async function ask(question: string, hooks: AskHooks = {}): Promise<Answer> {
  const a = await answer(question, hooks);
  return { ...a, followups: followUps(a.sources.map((s) => s.id), [...(hooks.asked ?? []), question]) };
}

async function answer(question: string, hooks: AskHooks): Promise<Answer> {
  const timings: Record<Stage, number> = { router: 0, retriever: 0, writer: 0, checker: 0 };
  const stage = async <T>(s: Stage, run: () => T | Promise<T>, info?: (r: T) => string): Promise<T> => {
    hooks.onStage?.(s, "start");
    const t0 = performance.now();
    const result = await run();
    timings[s] = Math.round(performance.now() - t0);
    hooks.onStage?.(s, "done", info?.(result));
    return result;
  };
  const skip = (...stages: Stage[]) =>
    stages.forEach((s) => {
      hooks.onStage?.(s, "start");
      hooks.onStage?.(s, "done", "skipped");
    });
  const fixed = (text: string, kind: "rule" | "refusal" | "no-answer", sources: Passage[]): Answer => ({
    text, sources: toSources(sources), route: kind, writer: "rule", checks: { kept: 0, dropped: 0 }, timings, followups: [],
  });

  const r = await stage("router", () => route(question), (x) => x.kind);

  if (r.kind === "refusal") {
    skip("retriever", "writer", "checker");
    return fixed(REFUSAL, "refusal", []);
  }
  const contact = getPassage("contact")!;
  if (r.kind === "no-answer") {
    skip("retriever", "writer", "checker");
    return fixed(NO_NOTES + " " + contact.text, "no-answer", [contact]);
  }
  if (r.kind === "rule") {
    const ps = r.passageIds.map((id) => getPassage(id)).filter((p): p is Passage => !!p);
    skip("retriever", "writer", "checker");
    return fixed(r.reply ?? ps.map((p) => p.text).join(" "), "rule", ps);
  }

  const hits = await stage("retriever", () => retrieve(question), (h) => `${h.length} passages`);
  const noHits = hits.length === 0;
  const top = hits.map((h) => h.passage);

  // Suggested questions have a ready-made, already-checked answer: instant, and no limits to hit.
  const ready = noHits ? undefined : curatedFor(question);
  if (ready) {
    const ps = ready.ids.map((id) => getPassage(id)).filter((p): p is Passage => !!p);
    await stage("writer", () => ready.text, () => "ready-made");
    await stage("checker", () => ready.text, () => "checked ahead of time");
    return { text: ready.text, sources: toSources(ps), route: "retrieval", writer: "curated", checks: { kept: splitSentences(ready.text).length, dropped: 0 }, timings, followups: [] };
  }

  // Natural-language answer from the hosted AI first. If it is off, busy, slow or rejected, use the built-in writer.
  const result = await stage("writer", () => askRemoteDetailed(question, hooks.history), (x) => {
    if (!x.answer) return `built-in writer (AI said: ${x.reason}${x.trace ? `, trace ${x.trace}` : ""})`;
    const a = x.answer;
    return ["AI", a.cached ? "from cache" : a.via, a.ms !== undefined ? `${(a.ms / 1000).toFixed(1)}s` : "", a.trace ? `trace ${a.trace}` : ""].filter(Boolean).join(" · ");
  });
  const remote = result.answer;
  if (!remote && "intent" in result && result.intent) {
    // The model understood the question as something to decline or point to contact.
    if (result.intent === "private") return fixed(NO_NOTES + " " + contact.text, "no-answer", [contact]);
    if (result.intent === "contact") return fixed(contact.text, "rule", [contact]);
    return fixed(REFUSAL, "refusal", []);
  }
  if (!remote && noHits) {
    skip("checker");
    return fixed(NO_NOTES + " " + contact.text, "no-answer", [contact]);
  }
  if (remote) {
    const kept = splitSentences(remote.text).length;
    await stage("checker", () => kept, () => `${kept} kept, checked on the server`);
    return {
      text: remote.text,
      sources: remote.sources.length ? remote.sources : toSources(top),
      route: "retrieval",
      writer: "ai",
      ai: { via: remote.via, ms: remote.ms, trace: remote.trace, cached: remote.cached },
      checks: { kept, dropped: 0 },
      timings,
      followups: [],
    };
  }
  const draft = writeExtractive(question, top);

  const checked = await stage("checker", () => check(draft, top), (c) => `${c.kept} kept, ${c.dropped} dropped`);
  if (!checked.kept) return fixed(NO_NOTES + " " + contact.text, "no-answer", [contact]);

  const sentences = splitSentences(checked.text);
  const cited = top.filter((p) => sentences.some((s) => p.text.includes(s)));
  return {
    text: checked.text,
    sources: toSources(cited.length ? cited : top),
    route: "retrieval",
    writer: "extractive",
    checks: { kept: checked.kept, dropped: checked.dropped },
    timings,
    followups: [],
  };
}

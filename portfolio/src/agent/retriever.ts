import type { Passage } from "./types";
import { expandQuery, tokenize } from "./text";
import knowledge from "../data/knowledge.json";

export const passages: Passage[] = knowledge as Passage[];

const K1 = 1.5;
const B = 0.75;
/** Below this BM25 score the best passage is treated as unrelated. */
export const MIN_SCORE = 1.5;
/** Weight of an alias-phrase match, relative to the summed idf of its words. */
const ALIAS_WEIGHT = 0.6;

type Doc = { p: Passage; tf: Map<string, number>; len: number; title: string[]; aliases: string[][] };

const docs: Doc[] = passages.map((p) => {
  const toks = tokenize(`${p.title} ${p.text} ${p.tags.join(" ")} ${(p.aliases ?? []).join(" ")}`);
  const tf = new Map<string, number>();
  for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { p, tf, len: toks.length, title: tokenize(p.title), aliases: (p.aliases ?? []).map(tokenize).filter((a) => a.length) };
});
const avgLen = docs.reduce((n, d) => n + d.len, 0) / docs.length;
const df = new Map<string, number>();
for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);

function idf(t: string): number {
  const n = df.get(t) ?? 0;
  return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
}

export function getPassage(id: string): Passage | undefined {
  return passages.find((p) => p.id === id);
}

/** Top 3 passages by BM25, or [] when nothing scores above MIN_SCORE. */
export function retrieve(question: string): { passage: Passage; score: number }[] {
  const terms = expandQuery(question);
  const scored = docs.map((d) => {
    let score = 0;
    for (const t of terms) {
      const f = d.tf.get(t);
      if (f) score += idf(t) * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.len) / avgLen)));
    }
    const hit = d.title.length ? d.title.filter((t) => terms.includes(t)).length / d.title.length : 0;
    // An alias whose every word is in the question is a strong match; longer, rarer aliases count more.
    let alias = 0;
    for (const a of d.aliases) if (a.every((t) => terms.includes(t))) alias = Math.max(alias, a.reduce((n, t) => n + idf(t), 0));
    return { passage: d.p, score: score * (1 + hit) + ALIAS_WEIGHT * alias };
  });
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3).filter((s) => s.score > 0);
  return top.length && top[0].score >= MIN_SCORE ? top : [];
}

/**
 * True when the best match is clearly the right one. Anything less sure is a good moment to ask the model what
 * the question means. Tuned on tests/fixtures/vague.json.
 */
export function isConfident(hits: { score: number }[]): boolean {
  if (!hits.length) return false;
  const margin = hits[0].score - (hits[1]?.score ?? 0);
  return hits[0].score >= 12 || (hits[0].score >= 7 && margin >= 3.5);
}

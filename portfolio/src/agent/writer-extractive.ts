import type { Passage } from "./types";
import { expandQuery, tokenize } from "./text";

const MAX_WORDS = 60;

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).map((s) => s.trim()).filter(Boolean);
}

const words = (s: string) => s.split(/\s+/).length;

/** Picks the best 1-3 sentences from the passages, in their original order. */
export function writeExtractive(question: string, top: Passage[]): string {
  const q = new Set(expandQuery(question));
  const sentences = top.flatMap((p, pi) =>
    splitSentences(p.text).map((text, si) => {
      const overlap = tokenize(text).filter((t) => q.has(t)).length;
      return { text, order: pi * 100 + si, score: overlap / (1 + pi * 0.25) };
    }),
  );
  const ranked = [...sentences].sort((a, b) => b.score - a.score || a.order - b.order);
  const picked: typeof sentences = [];
  let total = 0;
  for (const s of ranked) {
    if (picked.length === 3 || (picked.length > 0 && s.score < Math.max(1, ranked[0].score * 0.6))) break;
    if (picked.length > 0 && total + words(s.text) > MAX_WORDS) continue;
    picked.push(s);
    total += words(s.text);
  }
  return picked.sort((a, b) => a.order - b.order).map((s) => s.text).join(" ");
}

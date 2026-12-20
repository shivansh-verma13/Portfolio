import type { Passage } from "./types";
import { expandQuery, tokenize } from "./text";
import { splitSentences } from "./writer-extractive";

/** A kept sentence must share at least this share of its content words with ONE passage. */
export const MIN_OVERLAP = 0.7;
/** The answer never keeps more than this many sentences. */
export const MAX_SENTENCES = 3;

/** Praise and filler that small models add. Only allowed when a passage uses the same word. */
export const FILLER = new Set(
  (
    "showcase showcases showcased showcasing proficiency proficient seamless seamlessly commitment committed " +
    "dedication dedicated essential crucial vital highlight highlights highlighting demonstrate demonstrates " +
    "demonstrating testament passion passionate expertise expert robust innovative impressive excellent " +
    "exceptional valuable remarkable significant significantly enhance enhancing enhances ensure ensuring " +
    "ensures efficiently effectively comprehensive cutting-edge state-of-the-art renowned skilled strong " +
    "tremendous invaluable pivotal paramount"
  )
    .split(" ")
    .flatMap(tokenize),
);

export const numbers = (s: string): string[] =>
  (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.$/, ""));

const COMPLETE = /[.!?]["')\]]*$/;

/**
 * Keeps only sentences that are complete, free of unseen numbers and filler, and made almost
 * entirely of words from a single passage. Keeps at most MAX_SENTENCES.
 */
export function check(text: string, top: Passage[]): { text: string; kept: number; dropped: number } {
  const all = splitSentences(text);
  const complete = all.length && !COMPLETE.test(all[all.length - 1]) ? all.slice(0, -1) : all;
  const seen = new Set(top.flatMap((p) => numbers(`${p.title} ${p.text}`)));
  const vocab = top.map((p) => new Set(tokenize(`${p.title} ${p.text}`)));
  const everything = new Set(vocab.flatMap((v) => [...v]));
  const kept = complete
    .filter((s) => {
      if (!numbers(s).every((n) => seen.has(n))) return false;
      const toks = [...new Set(tokenize(s))];
      if (toks.some((t) => FILLER.has(t) && !everything.has(t))) return false;
      return vocab.some((v) => {
        const hit = toks.filter((t) => v.has(t)).length;
        return hit >= 2 && hit / toks.length >= MIN_OVERLAP;
      });
    })
    .slice(0, MAX_SENTENCES);
  return { text: kept.join(" "), kept: kept.length, dropped: all.length - kept.length };
}


/** Words too common in recruiter questions to prove an answer is about the topic asked. */
const GENERIC = new Set(
  "build built experience year work worked working used use using good great skill project projects role company startup many much long often".split(" ").flatMap(tokenize),
);

/**
 * True when the answer mentions at least one specific word from the question (a name, a tool, a place).
 * Stops a model from answering a different question with a true but unrelated sentence.
 */
export function onTopic(question: string, answer: string): boolean {
  const wanted = expandQuery(question).filter((t) => !GENERIC.has(t));
  if (!wanted.length) return true;
  const have = new Set(tokenize(answer));
  return wanted.some((t) => have.has(t));
}

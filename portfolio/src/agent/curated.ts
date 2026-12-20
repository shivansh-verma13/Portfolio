import answers from "../data/answers.json";

/** Lowercase, letters and digits only, so "Does he know Python?" and "do you know python" match. */
export const normalizeQuestion = (q: string): string => q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type Curated = { q: string; alts?: string[]; ids: string[]; text: string };
const byQuestion = new Map<string, Curated>((answers as Curated[]).flatMap((a) => [a.q, ...(a.alts ?? [])].map((q): [string, Curated] => [normalizeQuestion(q), a])));

/** A ready-made, already-checked answer for the suggested questions. No network, no limits. */
export const curatedFor = (question: string): Curated | undefined => byQuestion.get(normalizeQuestion(question));
export const curatedAnswers = answers as Curated[];

import answers from "../data/answers.json";

/** Lowercase, letters and digits only, so "Do you know Python?" and "do you know python" match. */
export const normalizeQuestion = (q: string): string => q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type Curated = { q: string; ids: string[]; text: string };
const byQuestion = new Map<string, Curated>((answers as Curated[]).map((a) => [normalizeQuestion(a.q), a]));

/** A ready-made, already-checked answer for the suggested questions. No network, no limits. */
export const curatedFor = (question: string): Curated | undefined => byQuestion.get(normalizeQuestion(question));
export const curatedAnswers = answers as Curated[];

export type Stage = "router" | "retriever" | "writer" | "checker";
export type Passage = { id: string; title: string; text: string; tags: string[]; aliases?: string[] };
export type Source = { id: string; title: string };
export type Answer = {
  text: string;                 // final answer, plain text
  sources: Source[];            // passages the answer is based on
  route: "rule" | "retrieval" | "refusal" | "no-answer";
  writer: "rule" | "extractive" | "ai" | "curated";
  checks: { kept: number; dropped: number };
  timings: Record<Stage, number>; // ms per stage, 0 if skipped
  ai?: { via?: string; ms?: number; trace?: string; cached?: boolean }; // which model wrote it, how long it took, the log id
  followups: string[];          // next questions worth clicking, related to this answer
};
export type AskHooks = {
  history?: { q: string; a: string }[];                                // the last exchange, so a follow-up like "and why?" makes sense
  asked?: string[];                                                    // questions already asked this visit, so pills do not repeat
  onStage?: (s: Stage, status: "start" | "done", info?: string) => void; // info e.g. "3 passages"
};

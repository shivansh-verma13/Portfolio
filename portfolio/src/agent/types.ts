export type Stage = "router" | "retriever" | "writer" | "checker";
export type Passage = { id: string; title: string; text: string; tags: string[]; aliases?: string[] };
export type Source = { id: string; title: string };
export type Answer = {
  text: string;                 // final answer, plain text
  sources: Source[];            // passages the answer is based on
  route: "rule" | "retrieval" | "refusal" | "no-answer";
  writer: "rule" | "extractive";
  checks: { kept: number; dropped: number };
  timings: Record<Stage, number>; // ms per stage, 0 if skipped
};
export type AskHooks = {
  onStage?: (s: Stage, status: "start" | "done", info?: string) => void; // info e.g. "3 passages"
};

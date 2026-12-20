export type Stage = "router" | "retriever" | "writer" | "checker";
export type Passage = { id: string; title: string; text: string; tags: string[]; aliases?: string[] };
export type Source = { id: string; title: string };
export type Answer = {
  text: string;                 // final answer, plain text
  sources: Source[];            // passages the answer is based on
  route: "rule" | "retrieval" | "refusal" | "no-answer";
  writer: "rule" | "extractive" | "webllm" | "wasm";
  checks: { kept: number; dropped: number };
  timings: Record<Stage, number>; // ms per stage, 0 if skipped
};
export type AskHooks = {
  onStage?: (s: Stage, status: "start" | "done", info?: string) => void; // info e.g. "3 passages"
  onToken?: (partial: string) => void;                                 // streamed text while writing
};
export type ModelStatus =
  | { state: "unsupported" }          // neither WebGPU nor WebAssembly
  | { state: "off" }                  // supported, user has not enabled
  | { state: "loading"; progress: number; label: string } // progress 0..1
  | { state: "ready"; modelId: string; backend: "webgpu" | "wasm" }
  | { state: "error"; message: string };

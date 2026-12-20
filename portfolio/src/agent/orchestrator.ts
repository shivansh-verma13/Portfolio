import type { Answer, AskHooks, ModelStatus, Passage, Stage } from "./types";
import { route } from "./router";
import { getPassage, retrieve } from "./retriever";
import { splitSentences, writeExtractive } from "./writer-extractive";
import { check, onTopic } from "./checker";
import { hasWebGpu, loadModel, writeWithModel } from "./writer-webllm";
import { hasWasm, loadWasmModel, writeWithWasm } from "./writer-wasm";

export const suggestedQuestions: string[] = [
  "How fast is your assistant?",
  "What did you build at EDMO?",
  "Tell me about the Notes app",
  "Did you win a hackathon?",
];

const REFUSAL =
  "I only answer questions about Shivansh's work, projects and background. Try \"What did you build at EDMO?\" or \"Did you win a hackathon?\"";
const NO_NOTES = "I don't have that in my notes. Email him and he will tell you directly.";

let status: ModelStatus = hasWebGpu() || hasWasm() ? { state: "off" } : { state: "unsupported" };

export function getModelStatus(): ModelStatus {
  return status;
}

export async function enableOnDeviceModel(onStatus: (s: ModelStatus) => void): Promise<void> {
  const set = (s: ModelStatus) => {
    status = s;
    onStatus(s);
  };
  if (status.state === "unsupported" || status.state === "loading" || status.state === "ready") {
    onStatus(status);
    return;
  }
  set({ state: "loading", progress: 0, label: "Starting" });
  const onProgress = (progress: number, label: string) => set({ state: "loading", progress, label });
  if (hasWebGpu()) {
    try {
      set({ state: "ready", modelId: await loadModel(onProgress), backend: "webgpu" });
      return;
    } catch (err) {
      console.warn("[agent] WebGPU model failed, trying the CPU model:", err);
      if (!hasWasm()) {
        set({ state: "error", message: err instanceof Error ? err.message : "Could not load the model" });
        return;
      }
      set({ state: "loading", progress: 0, label: "Starting the CPU model" });
    }
  }
  try {
    set({ state: "ready", modelId: await loadWasmModel(onProgress), backend: "wasm" });
  } catch (err) {
    console.warn("[agent] CPU model failed:", err);
    set({ state: "error", message: err instanceof Error ? err.message : "Could not load the model" });
  }
}

const toSources = (ps: Passage[]) => ps.map(({ id, title }) => ({ id, title }));

export async function ask(question: string, hooks: AskHooks = {}): Promise<Answer> {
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
    text, sources: toSources(sources), route: kind, writer: "rule", checks: { kept: 0, dropped: 0 }, timings,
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
  if (!hits.length) {
    skip("writer", "checker");
    return fixed(NO_NOTES + " " + contact.text, "no-answer", [contact]);
  }
  const top = hits.map((h) => h.passage);

  const used = { writer: "extractive" as Answer["writer"] };
  const draft = await stage("writer", async () => {
    if (status.state === "ready") {
      try {
        const wasm = status.backend === "wasm";
        const text = await (wasm ? writeWithWasm : writeWithModel)(question, top, hooks.onToken);
        used.writer = wasm ? "wasm" : "webllm";
        return text;
      } catch (err) {
        console.warn("[agent] on-device writer failed, using extractive:", err);
        status = { state: "error", message: err instanceof Error ? err.message : "The on-device model failed" };
      }
    }
    return writeExtractive(question, top);
  });

  let checked = await stage("checker", () => check(draft, top), (c) => `${c.kept} kept, ${c.dropped} dropped`);
  if ((!checked.kept || !onTopic(question, checked.text)) && used.writer !== "extractive") {
    used.writer = "extractive";
    const fallback = check(writeExtractive(question, top), top);
    checked = { ...fallback, dropped: checked.dropped };
  }
  if (!checked.kept) return fixed(NO_NOTES + " " + contact.text, "no-answer", [contact]);

  const sentences = splitSentences(checked.text);
  const cited = top.filter((p) => sentences.some((s) => p.text.includes(s)));
  return {
    text: checked.text,
    sources: toSources(cited.length ? cited : top),
    route: "retrieval",
    writer: used.writer,
    checks: { kept: checked.kept, dropped: checked.dropped },
    timings,
  };
}

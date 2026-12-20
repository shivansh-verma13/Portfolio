import type { Passage } from "./types";
import { GENERATION_TIMEOUT_MS, guardWorker } from "./worker-guard";

type Engine = Awaited<ReturnType<typeof import("@mlc-ai/web-llm")["CreateWebWorkerMLCEngine"]>>;
type GpuNavigator = Navigator & {
  gpu?: { requestAdapter(): Promise<{ limits: { maxBufferSize: number } } | null> };
};

const BIG = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
const SMALL = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const MIN_BUFFER = 1024 ** 3; // ~1 GB

const SYSTEM =
  "You answer questions about Shivansh using ONLY the numbered passages the user gives you. " +
  "Answer in at most 2 short sentences. Reuse the wording of the passages. Do not praise or add opinions. Never add facts or numbers that are not in the passages. " +
  "If the passages do not answer the question, say you do not have that in your notes.";

let engine: Engine | null = null;
let worker: Worker | null = null;

function stop(): void {
  worker?.terminate();
  worker = null;
  engine = null;
}

export function hasWebGpu(): boolean {
  return typeof navigator !== "undefined" && !!(navigator as GpuNavigator).gpu;
}

async function pickModel(): Promise<string> {
  try {
    const adapter = await (navigator as GpuNavigator).gpu?.requestAdapter();
    if (adapter && adapter.limits.maxBufferSize < MIN_BUFFER) return SMALL;
  } catch {
    return SMALL;
  }
  return BIG;
}

/** Downloads and starts the model in a Web Worker. Falls back to the 0.5B model if the 1.5B one fails to load. */
export async function loadModel(onProgress: (progress: number, label: string) => void): Promise<string> {
  const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
  const initProgressCallback = (r: { progress: number; text: string }) => onProgress(r.progress, r.text);
  const start = async (model: string): Promise<string> => {
    stop();
    const w = new Worker(new URL("./webllm.worker.ts", import.meta.url), { type: "module" });
    worker = w;
    try {
      engine = await guardWorker(w, CreateWebWorkerMLCEngine(w, model, { initProgressCallback }), null);
    } catch (err) {
      stop();
      throw err;
    }
    return model;
  };
  const first = SMALL; // the 1.5B model froze the tab and lost the GPU on a real laptop; start small
  try {
    return await start(first);
  } catch (err) {
    if (first === SMALL) throw err;
    return start(SMALL);
  }
}

/** Streams an answer grounded in the passages. Rejects if the model is not loaded, the worker fails, or it takes over 90 s. */
export async function writeWithModel(
  question: string,
  top: Passage[],
  onToken?: (partial: string) => void,
): Promise<string> {
  const e = engine;
  const w = worker;
  if (!e || !w) throw new Error("Model not loaded");
  const context = top.map((p, i) => `[${i + 1}] ${p.title}: ${p.text}`).join("\n");
  try {
    return await guardWorker(w, (async () => {
      const stream = await e.chat.completions.create({
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Passages:\n${context}\n\nQuestion: ${question}` },
        ],
        temperature: 0.2,
        max_tokens: 90,
        stream: true,
      });
      let text = "";
      for await (const chunk of stream) {
        text += chunk.choices[0]?.delta?.content ?? "";
        onToken?.(text);
      }
      return text.trim();
    })(), GENERATION_TIMEOUT_MS);
  } catch (err) {
    stop(); // frees the GPU; the orchestrator falls back to the extractive writer
    throw err;
  }
}

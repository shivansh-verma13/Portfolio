import type { Passage } from "./types";
import { GENERATION_TIMEOUT_MS, guardWorker } from "./worker-guard";
import type { FromWorker, ToWorker } from "./wasm.worker";

const MODEL = "onnx-community/Qwen2.5-0.5B-Instruct";
// 8-bit weights: 512 MB and the best-supported format on the CPU backend (q4 is 786 MB, fp16 is not reliable in WASM).
const DTYPE = "q8";
const MAX_NEW_TOKENS = 90;

const SYSTEM =
  "You answer questions about Shivansh using ONLY the numbered passages the user gives you. " +
  "Answer in at most 2 short sentences. Reuse the wording of the passages. Do not praise or add opinions. " +
  "Never add facts or numbers that are not in the passages. " +
  "If the passages do not answer the question, say you do not have that in your notes.";

let worker: Worker | null = null;

export function hasWasm(): boolean {
  return typeof window !== "undefined" && typeof WebAssembly === "object" && typeof Worker === "function";
}

function stop(): void {
  worker?.terminate();
  worker = null;
}

/** Waits for worker messages until `handle` returns a value; rejects on an error message. */
function converse<T>(w: Worker, send: ToWorker, handle: (m: FromWorker) => T | undefined): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const onMessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === "error") {
        w.removeEventListener("message", onMessage);
        reject(new Error(e.data.message));
        return;
      }
      const r = handle(e.data);
      if (r !== undefined) {
        w.removeEventListener("message", onMessage);
        resolve(r);
      }
    };
    w.addEventListener("message", onMessage);
    w.postMessage(send);
  });
}

/** Downloads the model from the Hugging Face hub and starts it on the CPU (WASM), inside a Web Worker. */
export async function loadWasmModel(onProgress: (progress: number, label: string) => void): Promise<string> {
  stop();
  const w = new Worker(new URL("./wasm.worker.ts", import.meta.url), { type: "module" });
  worker = w;
  try {
    await guardWorker(
      w,
      converse(w, { type: "load", model: MODEL, dtype: DTYPE }, (m) => {
        if (m.type === "progress") onProgress(m.progress, m.label);
        return m.type === "loaded" ? true : undefined;
      }),
      null,
    );
  } catch (err) {
    if (worker === w) stop();
    throw err;
  }
  return `${MODEL} (${DTYPE}, CPU)`;
}

/** Streams an answer grounded in the passages. Rejects if the model is not loaded, the worker fails, or it takes over 90 s. */
export async function writeWithWasm(
  question: string,
  top: Passage[],
  onToken?: (partial: string) => void,
): Promise<string> {
  const w = worker;
  if (!w) throw new Error("Model not loaded");
  const context = top.map((p, i) => `[${i + 1}] ${p.title}: ${p.text}`).join("\n");
  try {
    return await guardWorker(
      w,
      converse(
        w,
        {
          type: "generate",
          maxNewTokens: MAX_NEW_TOKENS,
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: `Passages:\n${context}\n\nQuestion: ${question}` },
          ],
        },
        (m) => {
          if (m.type === "token") onToken?.(m.partial);
          return m.type === "done" ? m.text : undefined;
        },
      ),
      GENERATION_TIMEOUT_MS,
    );
  } catch (err) {
    if (worker === w) worker = null; // guardWorker already terminated it
    w.terminate();
    throw err;
  }
}

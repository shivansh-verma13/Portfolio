/// <reference lib="webworker" />
import { env, pipeline, TextStreamer } from "@huggingface/transformers";
// Serve ORT's loader and wasm from our own build instead of transformers.js's default CDN.
import ortMjs from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.mjs?url";
import ortWasm from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url";

(env.backends.onnx.wasm as { wasmPaths?: unknown } | undefined) &&
  ((env.backends.onnx.wasm as { wasmPaths?: unknown }).wasmPaths = { mjs: ortMjs, wasm: ortWasm });

type Message = { role: "system" | "user"; content: string };
type Generator = ((
  messages: Message[],
  options: Record<string, unknown>,
) => Promise<{ generated_text: Message[] | string }[]>) & { tokenizer: unknown };

export type ToWorker =
  | { type: "load"; model: string; dtype: string }
  | { type: "generate"; messages: Message[]; maxNewTokens: number };
export type FromWorker =
  | { type: "progress"; progress: number; label: string }
  | { type: "loaded" }
  | { type: "token"; partial: string }
  | { type: "done"; text: string }
  | { type: "error"; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const post = (m: FromWorker) => ctx.postMessage(m);
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

let generator: Generator | null = null;

async function load(model: string, dtype: string): Promise<void> {
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (e: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (e.status !== "progress" || !e.file || !e.total) return;
    files.set(e.file, { loaded: e.loaded ?? 0, total: e.total });
    let loaded = 0;
    let total = 0;
    for (const f of files.values()) { loaded += f.loaded; total += f.total; }
    post({
      type: "progress",
      progress: total ? loaded / total : 0,
      label: `Downloading model (${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB)`,
    });
  };
  generator = (await pipeline("text-generation", model, {
    device: "wasm",
    dtype: dtype as "q8",
    progress_callback,
  })) as unknown as Generator;
}

async function generate(messages: Message[], maxNewTokens: number): Promise<string> {
  if (!generator) throw new Error("Model not loaded");
  let streamed = "";
  const streamer = new TextStreamer(generator.tokenizer as ConstructorParameters<typeof TextStreamer>[0], {
    skip_prompt: true,
    callback_function: (piece: string) => {
      streamed += piece;
      post({ type: "token", partial: streamed });
    },
  });
  const out = await generator(messages, { max_new_tokens: maxNewTokens, do_sample: false, streamer });
  const last = out[0]?.generated_text;
  return (typeof last === "string" ? last : last?.at(-1)?.content ?? streamed).trim();
}

ctx.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  try {
    if (m.type === "load") {
      await load(m.model, m.dtype);
      post({ type: "loaded" });
    } else if (m.type === "generate") {
      post({ type: "done", text: await generate(m.messages, m.maxNewTokens) });
    }
  } catch (err) {
    post({ type: "error", message: messageOf(err) });
  }
};

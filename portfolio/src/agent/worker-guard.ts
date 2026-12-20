/** Longest time one generation may take before the worker is stopped and the writer gives up. */
export const GENERATION_TIMEOUT_MS = 90_000;

type WorkerLike = {
  addEventListener(type: "error" | "messageerror", fn: (e: Event) => void): void;
  removeEventListener(type: "error" | "messageerror", fn: (e: Event) => void): void;
  terminate(): void;
};

/**
 * Settles with `run`, but rejects (and terminates the worker) if the worker raises an error
 * (failed import, crash, unserialisable message) or `timeoutMs` passes. Pass null for no timeout.
 */
export function guardWorker<T>(worker: WorkerLike, run: Promise<T>, timeoutMs: number | null, what = "The on-device model"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onError = (e: Event) => fail(new Error((e as ErrorEvent).message || `${what} stopped unexpectedly`));
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      worker.removeEventListener("error", onError);
      worker.removeEventListener("messageerror", onError);
    };
    const fail = (err: Error) => {
      cleanup();
      worker.terminate();
      reject(err);
    };
    worker.addEventListener("error", onError);
    worker.addEventListener("messageerror", onError);
    if (timeoutMs !== null) timer = setTimeout(() => fail(new Error(`${what} took too long and was stopped`)), timeoutMs);
    run.then(
      (v) => { cleanup(); resolve(v); },
      (e: unknown) => fail(e instanceof Error ? e : new Error(String(e))),
    );
  });
}

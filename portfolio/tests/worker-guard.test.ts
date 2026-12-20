import { describe, expect, it, vi } from "vitest";
import { GENERATION_TIMEOUT_MS, guardWorker } from "../src/agent/worker-guard";

const fakeWorker = () => {
  const t = new EventTarget();
  return Object.assign(t, { terminate: vi.fn() });
};

describe("guardWorker", () => {
  it("has a 90 s generation timeout", () => expect(GENERATION_TIMEOUT_MS).toBe(90_000));

  it("resolves with the result and does not terminate", async () => {
    const w = fakeWorker();
    await expect(guardWorker(w, Promise.resolve("ok"), 50)).resolves.toBe("ok");
    expect(w.terminate).not.toHaveBeenCalled();
  });

  it("rejects and terminates the worker on timeout", async () => {
    const w = fakeWorker();
    await expect(guardWorker(w, new Promise(() => {}), 20)).rejects.toThrow(/too long/);
    expect(w.terminate).toHaveBeenCalledOnce();
  });

  it("rejects and terminates when the worker raises an error event", async () => {
    const w = fakeWorker();
    const p = guardWorker(w, new Promise(() => {}), null);
    w.dispatchEvent(Object.assign(new Event("error"), { message: "Failed to import module" }));
    await expect(p).rejects.toThrow("Failed to import module");
    expect(w.terminate).toHaveBeenCalledOnce();
  });

  it("rejects and terminates when the work itself fails (device lost, OOM)", async () => {
    const w = fakeWorker();
    await expect(guardWorker(w, Promise.reject(new Error("Device lost")), null)).rejects.toThrow("Device lost");
    expect(w.terminate).toHaveBeenCalledOnce();
  });
});

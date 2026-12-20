import { describe, expect, it, vi } from "vitest";

const bad =
  "Additionally, his work on NestJS modules showcases his proficiency in handling large-scale projects efficiently. " +
  "Furthermore, his involvement in the development of AI assistants for universities highlights his commitment to enhancing the";
const write = vi.fn(async (): Promise<string> => bad);

vi.mock("../src/agent/writer-wasm", () => ({
  hasWasm: () => true,
  loadWasmModel: async () => "mock (CPU)",
  writeWithWasm: write,
}));
vi.mock("../src/agent/writer-webllm", () => ({
  hasWebGpu: () => false,
  loadModel: async () => "mock",
  writeWithModel: async () => "",
}));

const { ask, enableOnDeviceModel, getModelStatus } = await import("../src/agent/orchestrator");

describe("orchestrator fallback when the checker rejects the model's text", () => {
  it("uses the extractive writer when nothing in the model output survives", async () => {
    await enableOnDeviceModel(() => {});
    expect(getModelStatus().state).toBe("ready");
    const a = await ask("Summarise in two sentences what Shivansh built at EDMO and why it matters");
    expect(write).toHaveBeenCalled();
    expect(a.route).toBe("retrieval");
    expect(a.writer).toBe("extractive");
    expect(a.text).not.toMatch(/showcases|highlights|proficiency/);
    expect(a.checks.dropped).toBe(2);
  });

  it("uses the extractive writer when the on-device writer rejects (device lost, timeout)", async () => {
    await enableOnDeviceModel(() => {});
    write.mockRejectedValueOnce(new Error("Device was lost"));
    const a = await ask("What did you build at EDMO?");
    expect(a.writer).toBe("extractive");
    expect(a.text.length).toBeGreaterThan(0);
  });
});

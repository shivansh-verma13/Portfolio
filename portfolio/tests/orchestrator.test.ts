import { describe, expect, it } from "vitest";
import { ask, getModelStatus, suggestedQuestions } from "../src/agent/orchestrator";
import type { Stage } from "../src/agent/types";

describe("orchestrator", () => {
  it("has 4 suggested questions", () => expect(suggestedQuestions).toHaveLength(4));

  it.each(suggestedQuestions)("answers %s", async (q) => {
    const a = await ask(q);
    expect(a.text.length).toBeGreaterThan(0);
    expect(a.sources.length).toBeGreaterThan(0);
    expect(["retrieval", "rule"]).toContain(a.route);
  });

  it("declines salary questions", async () => {
    const a = await ask("what's your salary");
    expect(a.route).toBe("no-answer");
    expect(a.sources.map((s) => s.id)).toEqual(["contact"]);
  });

  it("refuses off-topic asks without sources", async () => {
    const a = await ask("what's the weather");
    expect(a).toMatchObject({ route: "refusal", sources: [] });
  });

  it("fires stage hooks in order for a retrieval question", async () => {
    const events: string[] = [];
    await ask("How fast is your assistant?", { onStage: (s: Stage, st) => events.push(`${s}:${st}`) });
    expect(events).toEqual([
      "router:start", "router:done", "retriever:start", "retriever:done",
      "writer:start", "writer:done", "checker:start", "checker:done",
    ]);
  });

  it("uses the extractive writer without a model and reports no WebGPU in node", async () => {
    const a = await ask("Where did you study?");
    expect(a).toMatchObject({ route: "retrieval", writer: "extractive" });
    expect(getModelStatus().state).toBe("unsupported");
  });
});

import { describe, expect, it } from "vitest";
import { ask } from "../src/agent/orchestrator";
import { BANK, DEFAULTS, followUps } from "../src/agent/followups";
import { getPassage, retrieve } from "../src/agent/retriever";
import { route } from "../src/agent/router";

describe("follow-up question bank", () => {
  it.each(BANK)("'$q' points at a real passage and that passage answers it", ({ q, id }) => {
    expect(getPassage(id), id).toBeDefined();
    const r = route(q);
    expect(r.kind, q).toBe("retrieve");
    expect(retrieve(q)[0]?.passage.id, q).toBe(id);
  });
  it("the default questions all get a real answer", async () => {
    for (const q of DEFAULTS) expect((await ask(q)).route, q).toMatch(/rule|retrieval/);
  });
});

describe("follow-up pills", () => {
  it("are related to the answer just given", () => {
    const speed = followUps(["edmo-speed"]);
    expect(speed).toHaveLength(3);
    const ids = speed.map((q) => BANK.find((b) => b.q === q)?.id ?? "");
    expect(ids.filter((id) => id.startsWith("edmo")).length).toBeGreaterThanOrEqual(2);
    const skills = followUps(["skills-python"]);
    expect(skills.map((q) => BANK.find((b) => b.q === q)?.id ?? "").filter((id) => id.startsWith("skills")).length).toBeGreaterThanOrEqual(2);
  });
  it("never offer the question just asked or one already asked", () => {
    const asked = ["How much did he reduce latency?", "Where does he work?"];
    const pills = followUps(["edmo-speed"], asked);
    for (const a of asked) expect(pills).not.toContain(a);
  });
  it("always give three pills, even after a refusal", async () => {
    for (const q of ["What is the weather?", "Why should we hire him?", "How fast is the EDMO assistant?"]) {
      const a = await ask(q);
      expect(a.followups, q).toHaveLength(3);
      expect(new Set(a.followups).size).toBe(3);
      expect(a.followups).not.toContain(q);
    }
  });
  it("each pill is itself answerable", async () => {
    const a = await ask("Tell me about the Notes app");
    for (const q of a.followups) expect((await ask(q)).route, q).not.toMatch(/refusal|no-answer/);
  });
});

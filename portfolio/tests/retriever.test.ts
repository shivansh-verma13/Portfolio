import { describe, expect, it } from "vitest";
import { retrieve } from "../src/agent/retriever";

const top = (q: string) => retrieve(q)[0]?.passage.id;

describe("retriever", () => {
  it.each([
    ["How fast is the EDMO assistant?", "edmo-speed"],
    ["Do you know AWS?", "skills-cloud"],
    ["Tell me about the Notes app", "notes-app"],
    ["Did he win a hackathon?", "hackathon"],
    ["Where did he study?", "education"],
  ])("%s -> %s", (q, id) => expect(top(q)).toBe(id));

  it("finds an EDMO passage for what he built there", () => {
    expect(top("What did he build at EDMO?")).toMatch(/^edmo-/);
  });
  it("finds the document chat passages", () => {
    expect(["doc-chat", "doc-chat-decisions"]).toContain(top("How does the document chat check answers?"));
  });
  it("returns nothing for unrelated questions", () => {
    expect(retrieve("what is the tallest mountain in the world")).toEqual([]);
  });
  it("returns at most 3 sorted hits", () => {
    const hits = retrieve("EDMO");
    expect(hits.length).toBeLessThanOrEqual(3);
    expect(hits[0].score).toBeGreaterThanOrEqual(hits[hits.length - 1].score);
  });
});

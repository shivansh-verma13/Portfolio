import { afterEach, describe, expect, it, vi } from "vitest";
import { ask, suggestedQuestions } from "../src/agent/orchestrator";
import { curatedAnswers, curatedFor } from "../src/agent/curated";
import { BANK, DEFAULTS } from "../src/agent/followups";
import { getPassage } from "../src/agent/retriever";
import { route } from "../src/agent/router";
import { validateAi } from "../src/agent/llm";

describe("ready-made answers", () => {
  it.each(curatedAnswers)("'$q' is grounded in its notes and passes the same checks as an AI answer", ({ q, ids, text }) => {
    const top = ids.map((id) => getPassage(id)!);
    expect(top.every(Boolean), q).toBe(true);
    expect(validateAi(text, q, top), q).toBe(text);
  });
  it("covers every suggested and follow-up question that is searched for", () => {
    const wanted = [...suggestedQuestions, ...BANK.map((b) => b.q), ...DEFAULTS].filter((q) => route(q).kind === "retrieve");
    const missing = wanted.filter((q) => !curatedFor(q));
    expect(missing).toEqual([]);
  });
  it("matches regardless of case and punctuation", () => {
    expect(curatedFor("DO YOU KNOW PYTHON")).toBeDefined();
    expect(curatedFor("do you know python?!")).toBeDefined();
    expect(curatedFor("do you know cobol")).toBeUndefined();
  });
  afterEach(() => vi.unstubAllGlobals());
  it("serves them instantly without calling any network service", async () => {
    const f = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", f);
    const a = await ask("Does he know Python?");
    expect(a.writer).toBe("curated");
    expect(a.text).toMatch(/Python/);
    expect(a.sources.map((s) => s.id)).toContain("skills-python");
    expect(a.followups).toHaveLength(3);
    expect(f).not.toHaveBeenCalled();
  });
});

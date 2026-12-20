import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { curatedFor, curatedAnswers } from "../src/agent/curated";
import { BANK, DEFAULTS } from "../src/agent/followups";

describe("chat layout", () => {
  for (const [name, file] of [["home page", "index.html"], ["playground", "src/pages/playground.ts"]] as const) {
    it(`${name}: pills come before the box and sources come after it`, () => {
      const s = readFileSync(file, "utf8");
      const chips = s.indexOf('id="askchips"');
      const form = s.indexOf('id="askform"');
      const meta = s.indexOf('id="askmeta"');
      expect(chips).toBeGreaterThan(-1);
      expect(chips).toBeLessThan(form);
      expect(form).toBeLessThan(meta);
    });
  }
});

describe("suggested questions are written about him, not to him", () => {
  const second = /\b(do you|did you|have you|can you|are you|will you|your|you)\b/i;
  it("no suggested or follow-up question addresses the assistant as you", () => {
    for (const q of [...BANK.map((b) => b.q), ...DEFAULTS, ...curatedAnswers.map((a) => a.q)]) expect(q, q).not.toMatch(second);
  });
  it("still gives the ready-made answer when a visitor types the old wording", () => {
    for (const a of curatedAnswers) for (const alt of a.alts ?? []) expect(curatedFor(alt)?.q).toBe(a.q);
    expect(curatedFor("What AI skills do you have?")?.q).toBe("What AI skills does he have?");
  });
});

describe("skills and favicon", () => {
  it("shows agentic AI skills on the home page and the Work page", () => {
    expect(readFileSync("index.html", "utf8")).toMatch(/skillline"><span>Agents<\/span><span>RAG<\/span><span>MCP/);
    const w = readFileSync("src/pages/work.ts", "utf8");
    expect(w).toMatch(/AI_SKILLS[^\n]*MCP[^\n]*LangGraph/);
    expect(w).toMatch(/FULL_SKILLS[^\n]*React/);
  });
  it("links its own favicon so the host's default icon never shows", () => {
    const h = readFileSync("index.html", "utf8");
    expect(h).toMatch(/rel="icon" type="image\/svg\+xml" href="\/favicon\.svg"/);
    expect(readFileSync("public/favicon.svg", "utf8")).toContain("SV");
  });
});

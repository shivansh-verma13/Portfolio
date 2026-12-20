import { describe, expect, it } from "vitest";
import { check } from "../src/agent/checker";
import { getPassage, retrieve } from "../src/agent/retriever";

const top = [getPassage("edmo-speed")!];

describe("checker", () => {
  it("drops a sentence with an invented number", () => {
    const r = check("He cut latency by 90%.", top);
    expect(r).toMatchObject({ kept: 0, dropped: 1, text: "" });
  });
  it("keeps a faithful sentence", () => {
    const r = check("He cut the assistant's reply time from 30 to 45 seconds down to 4 to 10 seconds.", top);
    expect(r).toMatchObject({ kept: 1, dropped: 0 });
  });
  it("drops an unrelated sentence", () => {
    expect(check("The weather in Paris is sunny today.", top).kept).toBe(0);
  });
  it("keeps good sentences and drops bad ones in the same text", () => {
    const r = check("The median reply is about 4 seconds. He cut latency by 90%.", top);
    expect(r).toMatchObject({ kept: 1, dropped: 1, text: "The median reply is about 4 seconds." });
  });

  it("drops a final fragment that does not end in . ! or ?", () => {
    const r = check("The median reply is about 4 seconds. He cut the assistant's reply time from", top);
    expect(r).toMatchObject({ kept: 1, dropped: 1, text: "The median reply is about 4 seconds." });
  });
  it("drops a sentence padded with words that are in no passage", () => {
    const r = check("The median reply is about 4 seconds, which is a crucial seamless improvement for the assistant.", top);
    expect(r.kept).toBe(0);
  });
  it("allows filler words that a passage itself uses", () => {
    const p = { id: "x", title: "Perf", text: "The crucial fix cut page load time in half.", tags: [] };
    expect(check("The crucial fix cut page load time in half.", [p]).kept).toBe(1);
  });
  it("needs most of a sentence's words to come from one passage, not scattered across several", () => {
    const a = { id: "a", title: "Alpha", text: "Alpha builds angular modules.", tags: [] };
    const b = { id: "b", title: "Beta", text: "Beta ships stripe payments.", tags: [] };
    expect(check("Alpha builds stripe payments.", [a, b]).kept).toBe(0);
  });
  it("keeps at most 3 sentences", () => {
    const p = { id: "x", title: "T", text: "One fast build. Two fast build. Three fast build. Four fast build.", tags: [] };
    const r = check(p.text, [p]);
    expect(r.kept).toBe(3);
    expect(r.dropped).toBe(1);
  });

  describe("real Qwen2.5-0.5B output (CPU path)", () => {
    const question = "Summarise in two sentences what Shivansh built at EDMO and why it matters";
    const output =
      "At EDMO, Shivansh is a Software Developer who specializes in building Angular applications. " +
      "Shivansh's contributions to the platform include developing Angular modules, which are essential for managing complex functionalities within an application. " +
      "Additionally, his work on NestJS modules showcases his proficiency in handling large-scale projects efficiently. " +
      "Shivansh also contributes to the platform by building Angular components, which are crucial for providing a seamless user experience across different devices and browsers. " +
      "Furthermore, his involvement in the development of AI assistants for universities highlights his commitment to enhancing the";

    it("drops the padded sentences and the cut-off tail", async () => {
      const passages = (await retrieve(question)).map((h) => h.passage);
      const r = check(output, passages);
      expect(r.kept).toBeLessThanOrEqual(1);
      expect(r.kept + r.dropped).toBe(5);
      for (const bad of ["essential", "showcases", "proficiency", "seamless", "commitment", "crucial", "highlights", "enhancing"]) {
        expect(r.text).not.toContain(bad);
      }
      expect(r.text).toBe("At EDMO, Shivansh is a Software Developer who specializes in building Angular applications.");
    });
  });
});

import { onTopic } from "../src/agent/checker";
describe("onTopic", () => {
  it("rejects a true sentence about another subject", () => {
    expect(onTopic("What did you build at EDMO?", "Shivansh won 1st Prize at the iSchoolConnect Hackathon in July 2025.")).toBe(false);
    expect(onTopic("Tell me about the Interview Analyzer", "He was a Front-End Developer Intern at SecureBlink.")).toBe(false);
  });
  it("accepts an answer that names the topic", () => {
    expect(onTopic("What did you build at EDMO?", "At EDMO he builds Angular modules.")).toBe(true);
    expect(onTopic("Does he know Pinecone?", "He has used pgvector, Pinecone and FAISS.")).toBe(true);
  });
});

import { ask, suggestedQuestions } from "../agent/orchestrator";
import type { Stage, Answer } from "../agent/types";
import { byId, reduce } from "./dom";
import { startDemo } from "./demo";

const STAGES: Stage[] = ["router", "retriever", "writer", "checker"];
const LIVE_CAPTION = "Answers come from my résumé and project notes, written by a free AI model. I do not save your questions.";

export type Trace = {
  start(): void;
  stage(s: Stage, status: "start" | "done", info?: string): void;
  done(a: Answer): void;
};

/** Wires the ask window found inside `root`. Returns a function that stops the sample loop. */
export function initAsk(root: ParentNode = document, trace?: Trace): () => void {
  const q = byId("q", root);
  const a = byId("a", root);
  const agents = [...root.querySelectorAll<HTMLElement>(".agent")];
  const form = byId<HTMLFormElement>("askform", root);
  const input = byId<HTMLInputElement>("askin", root);
  const send = byId<HTMLButtonElement>("asksend", root);
  const chipBox = byId("askchips", root);
  const meta = byId("askmeta", root);
  const caption = byId("askcap", root);

  let stopDemo: (() => void) | null = startDemo({ q, a, agents });
  let busy = false;
  const asked: string[] = [];

  function goLive(): void {
    if (!stopDemo) return;
    stopDemo();
    stopDemo = null;
    caption.textContent = LIVE_CAPTION;
  }

  function setBusy(on: boolean): void {
    busy = on;
    input.disabled = on;
    send.disabled = on;
    chipBox.querySelectorAll("button").forEach((b) => { b.disabled = on; });
    a.setAttribute("aria-busy", String(on));
  }

  function typeOut(text: string): Promise<void> {
    if (reduce.matches) {
      a.textContent = text;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let n = 0;
      a.classList.add("caret");
      const step = () => {
        n++;
        a.textContent = text.slice(0, n);
        if (n < text.length) setTimeout(step, 10);
        else { a.classList.remove("caret"); resolve(); }
      };
      step();
    });
  }

  function showMeta(sources: { title: string }[], kept: number, dropped: number, showChecks: boolean, ai = false, detail?: { via?: string; ms?: number; trace?: string; cached?: boolean }): void {
    if (ai) {
      const tag = document.createElement("span");
      tag.className = "checked";
      tag.textContent = "Written by an AI model from my notes";
      const bits = [detail?.cached ? "saved answer" : detail?.via?.split(":")[1], detail?.ms !== undefined ? `${(detail.ms / 1000).toFixed(1)}s` : "", detail?.trace ? `trace ${detail.trace}` : ""].filter(Boolean);
      if (bits.length) tag.title = bits.join(" · ");
      tag.dataset.trace = bits.join(" · ");
      meta.append(tag);
    }
    for (const s of sources) {
      const chip = document.createElement("span");
      chip.className = "src";
      chip.textContent = `Source: ${s.title}`;
      meta.append(chip);
    }
    if (showChecks) {
      const line = document.createElement("span");
      line.className = "checked";
      line.textContent = `Checked: ${kept} kept, ${dropped} dropped`;
      meta.append(line);
    }
  }

  async function submit(raw: string, refocus: boolean): Promise<void> {
    const question = raw.trim();
    if (!question || busy) return;
    goLive();
    setBusy(true);
    agents.forEach((x) => x.classList.remove("on"));
    trace?.start();
    meta.replaceChildren();
    q.textContent = question;
    a.textContent = "";
    input.value = "";
    try {
      const answer = await ask(question, {
        asked,
        onStage: (stage, status, info) => {
          if (status === "start") agents[STAGES.indexOf(stage)]?.classList.add("on");
          trace?.stage(stage, status, info);
        },
      });
      a.dataset.writer = answer.writer;
      trace?.done(answer);
      await typeOut(answer.text);
      asked.push(question);
      renderChips(answer.followups);
      showMeta(answer.sources, answer.checks.kept, answer.checks.dropped, answer.checks.dropped > 0, answer.writer === "ai", answer.ai);
    } catch {
      a.classList.remove("caret");
      a.textContent = "Something went wrong. Try again.";
    } finally {
      setBusy(false);
      if (refocus) input.focus();
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void submit(input.value, true);
  });
  input.addEventListener("focus", goLive);

  function renderChips(texts: string[]): void {
    chipBox.replaceChildren(
      ...texts.map((text) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "qchip";
        chip.textContent = text;
        chip.addEventListener("click", () => { goLive(); void submit(text, false); });
        return chip;
      }),
    );
  }
  renderChips(suggestedQuestions.slice(0, 3));

  return () => stopDemo?.();
}

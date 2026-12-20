import { ask, suggestedQuestions, enableOnDeviceModel, getModelStatus } from "../agent/orchestrator";
import type { Stage, ModelStatus, Answer } from "../agent/types";
import { byId, reduce } from "./dom";
import { startDemo } from "./demo";

const STAGES: Stage[] = ["router", "retriever", "writer", "checker"];
const LIVE_CAPTION = "Answers come from my résumé and project notes. Nothing you type leaves your browser.";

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

  function showMeta(sources: { title: string }[], kept: number, dropped: number, showChecks: boolean): void {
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
    let streamed = false;
    try {
      const answer = await ask(question, {
        onStage: (stage, status, info) => {
          if (status === "start") agents[STAGES.indexOf(stage)]?.classList.add("on");
          trace?.stage(stage, status, info);
        },
        onToken: (partial) => { streamed = true; a.textContent = partial; },
      });
      a.dataset.writer = answer.writer;
      trace?.done(answer);
      if (streamed) a.textContent = answer.text;
      else await typeOut(answer.text);
      showMeta(answer.sources, answer.checks.kept, answer.checks.dropped, answer.checks.dropped > 0 || answer.writer === "webllm" || answer.writer === "wasm");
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

  for (const text of suggestedQuestions.slice(0, 3)) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "qchip";
    chip.textContent = text;
    chip.addEventListener("click", () => { goLive(); void submit(text, false); });
    chipBox.append(chip);
  }

  initModelRow(root);
  return () => stopDemo?.();
}

function initModelRow(root: ParentNode): void {
  const row = byId("ondevice", root);
  const button = byId<HTMLButtonElement>("enablemodel", root);
  const note = byId("modelnote", root);
  const bar = byId("modelbar", root);
  const fill = byId("modelfill", root);
  const status = byId("modelstatus", root);

  function render(s: ModelStatus): void {
    row.hidden = s.state === "unsupported";
    button.hidden = note.hidden = s.state !== "off";
    bar.hidden = s.state !== "loading";
    fill.style.width = s.state === "loading" ? `${Math.round(s.progress * 100)}%` : "0";
    status.textContent =
      s.state === "loading" ? `${s.label} ${Math.round(s.progress * 100)}%` :
      s.state === "ready" ? (s.backend === "wasm" ? "On-device model ready (running on your CPU)" : "On-device model ready") :
      s.state === "error" ? `${s.message} Using the free built-in writer instead.` : "";
  }

  button.addEventListener("click", () => {
    enableOnDeviceModel(render).catch((err: unknown) => {
      render({ state: "error", message: err instanceof Error ? err.message : "The model could not load." });
    });
  });
  render(getModelStatus());
}

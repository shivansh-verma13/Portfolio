import { initAsk, type Trace } from "../ui/ask";
import { initHood } from "../ui/hood";
import type { Stage } from "../agent/types";
import { render } from "./common";

const STAGES: [Stage, string, string][] = [
  ["router", "Router", "Plain rules first, no model needed to pick a route"],
  ["retriever", "Retriever", "Finds passages in my résumé and project notes"],
  ["writer", "Writer", "Drafts the answer from those passages only"],
  ["checker", "Checker", "Drops any sentence whose numbers are not in the sources"],
];

const WINDOW = `<div class="win" role="group" aria-label="Ask about my work"><div style="display:flex;gap:8px" aria-hidden="true"><span style="width:12px;height:12px;border-radius:50%;background:#1A1A2E;opacity:.22"></span><span style="width:12px;height:12px;border-radius:50%;background:#1A1A2E;opacity:.22"></span><span style="width:12px;height:12px;border-radius:50%;background:#1A1A2E;opacity:.22"></span></div>
<div style="min-height:52px;display:flex;justify-content:flex-end"><div id="q" style="background:#FF9DBA;color:#1A1A2E;border-radius:26px 26px 6px 26px;padding:14px 22px;font-size:20px;font-weight:600;min-height:26px"></div></div>
<div style="display:flex;gap:8px;flex-wrap:wrap" aria-hidden="true"><span class="agent">Router</span><span class="agent">Retriever</span><span class="agent">Writer</span><span class="agent">Checker</span></div>
<div id="a" aria-live="polite" style="background:#E3F3FF;color:#1A1A2E;border-radius:26px 26px 26px 6px;padding:18px 22px;font-size:20px;line-height:1.45;font-weight:500;min-height:96px"></div>
<div id="askmeta" class="askmeta"></div>
<form id="askform" style="border:2px solid #1A1A2E;border-radius:999px;padding:14px 22px;font-size:18px;color:#5A5A70;display:flex;justify-content:space-between;align-items:center;gap:12px"><input id="askin" class="askin" type="text" maxlength="300" placeholder="Ask about my work" aria-label="Ask about my work" autocomplete="off"><button id="asksend" class="asksend" type="submit">Send</button></form>
<div id="askchips" class="askchips"></div>
<span id="askcap" style="font-size:15px;color:#5A5A70">Sample exchanges. Ask your own question above.</span>
<div id="ondevice" class="ondevice" hidden><button id="enablemodel" class="modelbtn" type="button">Use the on-device AI model</button><span id="modelnote" class="modelnote">About 500 MB, downloaded once. Uses your GPU if you have one, otherwise your CPU (slower).</span><div id="modelbar" class="modelbar" hidden><div id="modelfill"></div></div><span id="modelstatus" class="modelnote" aria-live="polite"></span></div></div>`;

const TRACE_IDLE = "Ask a question and each stage lights up as it runs, with the time it took on your device.";

function traceHtml(): string {
  return `<div class="trace k k-s"><h2>What happens to a question</h2><p class="note" id="tnote">${TRACE_IDLE}</p>${STAGES.map(([id, name, what]) => `<div class="tr" data-s="${id}"><strong>${name}</strong><span class="ms" data-ms></span><span class="what" data-what>${what}</span><span class="trbar" aria-hidden="true"><i></i></span></div>`).join("")}</div>`;
}

function makeTrace(main: HTMLElement): Trace {
  const rows = new Map<string, HTMLElement>();
  for (const [id] of STAGES) rows.set(id, main.querySelector<HTMLElement>(`.tr[data-s="${id}"]`) as HTMLElement);
  const note = main.querySelector<HTMLElement>("#tnote") as HTMLElement;
  const reset = () => {
    for (const [id, , what] of STAGES) {
      const r = rows.get(id) as HTMLElement;
      r.classList.remove("on");
      (r.querySelector("[data-ms]") as HTMLElement).textContent = "";
      (r.querySelector("[data-what]") as HTMLElement).textContent = what;
    }
  };
  return {
    start() { reset(); note.textContent = "Working on it."; },
    stage(s, status, info) {
      const r = rows.get(s) as HTMLElement;
      if (status === "start") r.classList.add("on");
      if (info) (r.querySelector("[data-what]") as HTMLElement).textContent = info;
    },
    done(a) {
      for (const [id] of STAGES) {
        const ms = a.timings[id];
        (rows.get(id)?.querySelector("[data-ms]") as HTMLElement).textContent = ms > 0 ? `${Math.max(1, Math.round(ms))} ms` : "skipped";
      }
      note.textContent = `Answered by the ${a.writer} writer. ${a.checks.kept} kept, ${a.checks.dropped} dropped by the checker.`;
    },
  };
}

export function mount(main: HTMLElement): () => void {
  render(main, `<h1 class="ph">Playground</h1>
<p class="lede">An assistant that runs in your browser. Watch the stages work, then check the sources.</p>
<div class="pgrid"><div id="pgask">${WINDOW}</div>${traceHtml()}</div>
<div class="three"><div class="k k-w"><strong>Runs on your device</strong><p>Nothing you type is sent to a server, and no paid API is used.</p></div><div class="k k-w"><strong>Answers cite sources</strong><p>Each answer lists the passages of my résumé and project notes it came from.</p></div><div class="k k-w"><strong>No GPU or model?</strong><p>You still get the matching lines of my notes from the built-in writer.</p></div></div>
<section class="lab" aria-labelledby="lab-h"><div class="wrap"><h2 id="lab-h">How my document chat checks an answer</h2><p>Pick a step. These are sample lines, not real documents.</p>
<div style="margin-top:36px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px"><div data-hood="Search" style="border-top:3px solid #FFD84D;padding-top:18px"><div style="font-size:34px;font-weight:800;letter-spacing:-0.03em;line-height:1">Search</div><div style="font-size:18px;margin-top:10px;line-height:1.45;color:#D9D3FA">Search runs over the notes written from my résumés only.</div></div><div data-hood="Answer" style="border-top:3px solid #FFD84D;padding-top:18px"><div style="font-size:34px;font-weight:800;letter-spacing:-0.03em;line-height:1">Answer</div><div style="font-size:18px;margin-top:10px;line-height:1.45;color:#D9D3FA">The model returns claims, each with a quote from a source.</div></div><div data-hood="Check" style="border-top:3px solid #FFD84D;padding-top:18px"><div style="font-size:34px;font-weight:800;letter-spacing:-0.03em;line-height:1">Check</div><div style="font-size:18px;margin-top:10px;line-height:1.45;color:#D9D3FA">The server keeps a claim only if its quote and numbers appear in the document.</div></div></div><div id="hood" aria-live="polite"></div></div></section>`);
  const stopAsk = initAsk(main.querySelector("#pgask") as HTMLElement, makeTrace(main));
  initHood(main);
  return stopAsk;
}

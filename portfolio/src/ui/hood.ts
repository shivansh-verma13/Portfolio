import { byId, onActivate, reduce } from "./dom";

const HOOD: Record<string, string> = {
  Search: '<div class="row"><b>Question:</b> How fast is the EDMO assistant?</div><div class="row"><span class="q">EDMO reply time</span><span class="q">How this assistant works</span><span class="q">Low-Latency Chat Application</span></div><small>Real output: the three passages this site\'s retriever returns for that question, best match first.</small>',
  Answer: '<div class="row"><b>Draft answer:</b> Shivansh cut the EDMO assistant\'s reply time from 30-45 seconds down to 4-10 seconds. The median reply is about 4 seconds and the slowest about 10 seconds.</div><div class="row"><span class="q">Source: EDMO reply time</span></div><small>Real output: both sentences are taken word for word from the top passage.</small>',
  Check: '<div class="row"><span class="tag ok">Kept</span> The median reply is about 4 seconds and the slowest about 10 seconds.</div><div class="row"><span class="tag no">Dropped</span> Shivansh also built a Rust compiler. Not found in notes.</div><small>The kept sentence is real, from the passage above. The dropped one is an illustration of the check: I made it up to show what gets removed.</small>',
};

export function initHood(root: ParentNode = document): void {
  const hood = byId("hood", root);
  const steps = [...root.querySelectorAll<HTMLElement>("[data-hood]")];
  if (!steps.length) return;
  steps[0].parentElement?.classList.add("steps3");
  const show = (key: string, el: HTMLElement) => {
    steps.forEach((x) => x.setAttribute("aria-pressed", String(x === el)));
    hood.style.opacity = "0";
    setTimeout(() => {
      hood.innerHTML = HOOD[key];
      hood.style.opacity = "1";
    }, reduce.matches ? 0 : 150);
  };
  for (const el of steps) {
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-pressed", "false");
    onActivate(el, () => show(el.dataset.hood ?? "", el));
  }
  steps[2].click();
}

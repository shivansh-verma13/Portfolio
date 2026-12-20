import { reduce } from "./dom";

const SCRIPT: [question: string, answer: string][] = [
  ["How fast is the EDMO assistant?", "After I rebuilt it around an orchestrator, replies went from 30 to 45 seconds down to 4 to 10 seconds."],
  ["What did he build at EDMO?", "Chat, voice and SMS assistants, plus Angular, Next.js and NestJS features."],
  ["Do you build full stack?", "Yes. Notes is mine end to end: a React front end, an Express and MongoDB API, and a release gate that checks CI before deploy."],
];

type Els = { q: HTMLElement; a: HTMLElement; agents: HTMLElement[] };

/** Plays the scripted sample exchanges on a loop. Returns a function that stops and clears it. */
export function startDemo({ q, a, agents }: Els): () => void {
  let i = 0;
  let timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const reset = () => agents.forEach((x) => x.classList.remove("on"));

  function type(el: HTMLElement, text: string, speed: number, done: () => void): void {
    el.textContent = "";
    el.classList.add("caret");
    let n = 0;
    (function step() {
      n++;
      el.textContent = text.slice(0, n);
      if (n < text.length) later(step, speed);
      else { el.classList.remove("caret"); done(); }
    })();
  }

  function run(): void {
    if (reduce.matches) {
      clear();
      q.textContent = SCRIPT[0][0];
      a.textContent = SCRIPT[0][1];
      reset();
      return;
    }
    const [question, answer] = SCRIPT[i++ % SCRIPT.length];
    a.textContent = "";
    reset();
    type(q, question, 32, () => {
      let k = 0;
      (function light() {
        if (k < agents.length) { agents[k++].classList.add("on"); later(light, 420); }
        else later(() => type(a, answer, 16, () => later(run, 3800)), 250);
      })();
    });
  }

  const onChange = () => { clear(); run(); };
  reduce.addEventListener("change", onChange);
  if (reduce.matches) run();
  else {
    // First impression: show a finished exchange at once instead of an empty card, then keep looping.
    q.textContent = SCRIPT[0][0];
    a.textContent = SCRIPT[0][1];
    agents.forEach((x) => x.classList.add("on"));
    i = 1;
    later(run, 5200);
  }

  return () => {
    clear();
    reduce.removeEventListener("change", onChange);
    q.textContent = "";
    a.textContent = "";
    q.classList.remove("caret");
    a.classList.remove("caret");
    reset();
  };
}

import { byId, reduce } from "./dom";

type Row = [label: string, value: string, width: number, kind: "a" | "b"];
type Stat = { bg: string; h: string; p: string; chips: string[]; viz: () => string };

function bars(rows: Row[], note: string): string {
  const html = rows
    .map(([label, value, width, kind]) =>
      `<div class="barrow"><div class="barlab"><span>${label}</span><span>${value}</span></div><div class="bartrack"><div class="barfill ${kind}" data-w="${width}"></div></div></div>`)
    .join("");
  return `${html}<p style="font-size:16px;margin-top:14px">${note}</p>`;
}

const STATS: Stat[] = [
  { bg: "#FFD84D", h: "Replies in 4 to 10 seconds, not 30 to 45",
    p: "I rebuilt the EDMO assistant around an orchestrator. It checks what the student is asking and hands the work to a smaller agent built for it.",
    chips: ["Orchestrator routes the question", "Work split across small agents", "Rules first, model only when needed"],
    viz: () => bars([["Before", "30–45 s", 100, "b"], ["After", "4–10 s", 22, "a"]], "Typical reply about 4 s. Slowest replies about 10 s.") },
  { bg: "#FF9FBF", h: "Page load cut from 7.5 to 3.5 seconds",
    p: "This is the Largest Contentful Paint on an Angular page: the time until the main content is on screen.",
    chips: ["Angular", "Measured as LCP"],
    viz: () => bars([["Before", "7.5 s", 100, "b"], ["After", "3.5 s", 47, "a"]], "Lower is better.") },
  { bg: "#9BD8FF", h: "About 40% less manual CRM work",
    p: "An assistant pulls data out of emails and documents for the Slate CRM. A person checks each record before anything is saved.",
    chips: ["Slate CRM", "Human review before save"],
    viz: () => `<div class="blocks">${'<span class="blk"></span>'.repeat(10)}</div><p style="margin-top:14px;font-size:16px">Each block is a bit of manual work. About four in ten no longer need doing by hand.</p>` },
  { bg: "#FFFFFF", h: "Used by more than 1,000 people",
    p: "Interfaces and features I shipped at EDMO and SecureBlink are used by more than 1,000 people.",
    chips: ["EDMO", "SecureBlink"],
    viz: () => `<div class="bignum" id="cnt">0</div><div class="dots">${'<span class="udot"></span>'.repeat(40)}</div>` },
];

export function initStats(): void {
  const panel = byId("statpanel");
  const buttons = [...document.querySelectorAll<HTMLButtonElement>(".stat")];
  let current = -1;
  let pinned = false;
  let counter = 0;

  function animate(): void {
    for (const f of panel.querySelectorAll<HTMLElement>(".barfill")) f.style.width = `${f.dataset.w}%`;
    const blocks = panel.querySelectorAll(".blk");
    [1, 4, 6, 9].forEach((k, n) => setTimeout(() => blocks[k]?.classList.add("gone"), reduce.matches ? 0 : 350 + n * 220));
    const cnt = panel.querySelector<HTMLElement>("#cnt");
    if (!cnt) return;
    clearInterval(counter);
    const dots = panel.querySelectorAll(".udot");
    const steps = reduce.matches ? 1 : 36;
    let n = 0;
    counter = window.setInterval(() => {
      n++;
      cnt.textContent = n >= steps ? "1,000+" : Math.round(1000 * Math.min(1, n / steps)).toLocaleString("en-US");
      dots.forEach((d, k) => { if (k < Math.round((40 * n) / steps)) d.classList.add("on"); });
      if (n >= steps) clearInterval(counter);
    }, 30);
  }

  function show(i: number): void {
    if (i === current) return;
    current = i;
    const d = STATS[i];
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    panel.style.background = d.bg;
    panel.innerHTML = `<div><h3>${d.h}</h3><p>${d.p}</p><div class="chips">${d.chips.map((c) => `<span class="chip">${c}</span>`).join("")}</div></div><div>${d.viz()}</div>`;
    requestAnimationFrame(() => requestAnimationFrame(animate));
  }

  buttons.forEach((b) => {
    const i = Number(b.dataset.i);
    b.addEventListener("click", () => { pinned = true; show(i); });
    b.addEventListener("mouseenter", () => {
      if (!pinned && window.matchMedia("(hover:hover)").matches) show(i);
    });
  });
  show(0);
}

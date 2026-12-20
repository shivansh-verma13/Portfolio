import { onActivate, reduce } from "./dom";

const FLOWS: Record<string, string[]> = {
  "AI Interviewer": ["Resume uploaded", "Questions written", "Interview booked", "Voice interview", "Transcript saved"],
  "Assistants for universities": ["Chat, voice or SMS", "Orchestrator checks intent", "Rules, then model if needed", "Guardrails and evaluations", "Reply sent"],
  "Chat with your documents": ["PDF uploaded", "Search", "Answer with quotes", "Server checks each quote"],
};

export function initTiles(): void {
  for (const tile of document.querySelectorAll<HTMLElement>(".tile[data-flow]")) {
    const steps = FLOWS[tile.dataset.flow ?? ""];
    if (!steps) continue;
    const flow = document.createElement("div");
    flow.className = "flow";
    steps.forEach((label, i) => {
      if (i) {
        const arrow = document.createElement("span");
        arrow.className = "fa";
        arrow.textContent = "→";
        flow.append(arrow);
      }
      const step = document.createElement("span");
      step.className = "fs";
      step.textContent = label;
      flow.append(step);
    });
    const go = document.createElement("span");
    go.className = "go";
    go.textContent = "See how it works";
    tile.append(flow, go);
    tile.classList.add("pick");
    tile.tabIndex = 0;
    tile.setAttribute("role", "button");
    tile.setAttribute("aria-expanded", "false");
    let timers: number[] = [];
    onActivate(tile, () => {
      const open = !tile.classList.contains("open");
      tile.classList.toggle("open", open);
      tile.setAttribute("aria-expanded", String(open));
      go.textContent = open ? "Hide" : "See how it works";
      timers.forEach(clearTimeout);
      timers = [];
      const items = tile.querySelectorAll(".fs");
      items.forEach((x) => x.classList.remove("on"));
      if (open) items.forEach((x, i) => timers.push(window.setTimeout(() => x.classList.add("on"), reduce.matches ? 0 : i * 380)));
    });
  }
}

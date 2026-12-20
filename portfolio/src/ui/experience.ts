import { onActivate } from "./dom";

export function initExperience(): void {
  for (const card of document.querySelectorAll<HTMLElement>(".co")) {
    if (!card.querySelector(".more2")) continue;
    const tap = document.createElement("span");
    tap.className = "tap";
    tap.textContent = "What I did";
    card.append(tap);
    card.classList.add("pick2");
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-expanded", "false");
    onActivate(card, () => {
      const open = !card.classList.contains("open");
      card.classList.toggle("open", open);
      card.setAttribute("aria-expanded", String(open));
      tap.textContent = open ? "Hide" : "What I did";
    });
  }
}

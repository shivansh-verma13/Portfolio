import { byId } from "./dom";

const KEY = "studio-theme";

export function initTheme(): void {
  const root = byId("root");
  const buttons = [...document.querySelectorAll<HTMLButtonElement>(".tgb")];
  const set = (t: string) => {
    root.classList.toggle("night", t === "night");
    for (const b of buttons) {
      const on = b.dataset.theme === t;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    try { localStorage.setItem(KEY, t); } catch { /* storage unavailable */ }
  };
  for (const b of buttons) b.addEventListener("click", () => set(b.dataset.theme ?? "light"));
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) set(saved);
  } catch { /* storage unavailable */ }
}

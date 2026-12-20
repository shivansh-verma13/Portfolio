export const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

export function onActivate(el: HTMLElement, fn: () => void): void {
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  });
}

export function byId<T extends HTMLElement = HTMLElement>(id: string, root: ParentNode = document): T {
  const el = root.querySelector(`#${id}`);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

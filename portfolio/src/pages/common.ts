import "./pages.css";

export const EMAIL = "shivansh.vrma.10@gmail.com";
export const GITHUB = "https://github.com/shivansh-verma13";
export const LINKEDIN = "https://www.linkedin.com/in/shivansh-verma-650a92222/";

/** Static, trusted markup only. Never pass visitor text to this. */
export function render(main: HTMLElement, html: string): void {
  main.innerHTML = `<div class="wrap pg">${html}</div>`;
}

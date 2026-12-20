import { EMAIL, GITHUB, LINKEDIN, render } from "./common";

export function mount(main: HTMLElement): void {
  render(main, `<h1 class="ph">Say hello</h1>
<p class="lede">The quickest way to reach me is email. I am based in Ghaziabad, India, and speak English and Hindi fluently.</p>
<div class="cgrid"><div class="ct k k-y r1"><span class="small">Email</span><strong><a href="mailto:${EMAIL}">${EMAIL}</a></strong><div class="crow"><a class="cta" href="mailto:${EMAIL}">Write an email</a><button type="button" class="cta o" id="copy">Copy address</button><a class="cta o" href="/Shivansh_Verma_Resume.pdf" download>Download résumé (PDF)</a><span class="cstatus" id="cstatus" role="status"></span></div></div>
<div class="cstack"><a class="ct tile k k-p r2" href="${GITHUB}"><span class="small">Code</span><strong>GitHub</strong><span class="small">github.com/shivansh-verma13</span></a><a class="ct tile k k-s r3" href="${LINKEDIN}"><span class="small">Work history</span><strong>LinkedIn</strong><span class="small">linkedin.com/in/shivansh-verma-650a92222</span></a></div></div>
<div class="more k k-w"><span>Want to know something specific first? The assistant answers questions about my work from my résumé and project notes.</span><a class="cta o" href="#/playground">Ask the assistant</a></div>`);
  const btn = main.querySelector<HTMLButtonElement>("#copy") as HTMLButtonElement;
  const status = main.querySelector<HTMLElement>("#cstatus") as HTMLElement;
  let timer = 0;
  btn.addEventListener("click", async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(EMAIL); ok = true; } catch { ok = false; }
    status.textContent = ok ? "Copied to the clipboard." : `Copy failed. The address is ${EMAIL}.`;
    clearTimeout(timer);
    timer = window.setTimeout(() => { status.textContent = ""; }, 4000);
  });
}

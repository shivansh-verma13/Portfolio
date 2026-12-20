import { GITHUB, render } from "./common";

type Project = {
  title: string; blurb: string; big: string; tags: string[]; kinds: string[];
  color: "y" | "p" | "s" | "w" | "i"; shape: 1 | 2 | 3 | 4; href?: string; demo?: string; steps?: string[];
};

const PROJECTS: Project[] = [
  { title: "Interview Analyzer", blurb: "Built end to end at EDMO. It generates university-specific interview questions with AI and evaluates the interviews.", big: "Built end to end", tags: ["EDMO", "AI"], kinds: ["ai"], color: "i", shape: 1, href: "#/work/interview-analyzer" },
  { title: "AI Interviewer", blurb: "First prize at the iSchoolConnect hackathon. Upload a resume and it writes the questions, books the interview, runs it by voice and saves the transcript.", big: "Hackathon winner", tags: ["Next.js", "Node.js", "Vapi"], kinds: ["ai", "hack"], color: "y", shape: 2,
    steps: ["Resume uploaded", "Questions written", "Interview booked", "Voice interview", "Transcript saved"] },
  { title: "Conversational AI at EDMO", blurb: "Chat, voice and SMS assistants for universities, with retrieval, guardrails and evaluations behind them. Used by CSU Global, PennWest and WGU.", big: "Replies in 4 to 10 seconds", tags: ["RAG", "FAISS", "Langfuse", "Vapi"], kinds: ["ai"], color: "s", shape: 2 },
  { title: "Chat with your documents", blurb: "Upload PDFs and ask questions. The server keeps a claim only if its quote and numbers appear in your document.", big: "Every answer is checked", tags: ["Next.js", "Express", "Postgres", "pgvector"], kinds: ["ai", "full"], color: "p", shape: 3, href: "#/work/doc-chat" },
  { title: "Email and document extractor", blurb: "Pulls data out of emails and documents for Slate CRM, with a person reviewing before anything is saved.", big: "About 40% less manual effort", tags: ["Slate CRM", "Human review"], kinds: ["ai"], color: "y", shape: 1 },
  { title: "Notes", blurb: "Write and format notes, add text from PDFs, and find the passages you saved. The review account includes an AI helper that works only on excerpts you approve first. Drafts survive a refresh, and edits that collide are caught.", big: "Live demo", tags: ["React", "Vite", "Express", "MongoDB", "Cloudflare AI", "Human approval"], kinds: ["full", "ai"], color: "w", shape: 4, href: "#/work/notes", demo: "https://nottepaddapp.netlify.app/" },
  { title: "Real-time chat app", blurb: "A chat app where messages arrive in under a second over WebSockets, with emoji support. React and Tailwind on the front end, Node.js and MongoDB behind it.", big: "Under 1 second", tags: ["React", "Tailwind", "WebSockets", "MongoDB"], kinds: ["full"], color: "s", shape: 3 },
  { title: "VideoMeet", blurb: "A meeting workspace for preparing, joining and following up on client calls, with an AI recap. The recruiter demo needs no account, and its calls and recap are simulated", big: "Recruiter demo", tags: ["React", "Tailwind", "WebRTC", "AI recap (simulated in demo)"], kinds: ["full", "ai"], color: "p", shape: 2, demo: "https://shivansh-verma13.github.io/Video-Meet/" },
  { title: "AI Companion", blurb: "A subscription app for chatting with AI versions of famous personalities, with billing, conversation history and filtering. Engagement rose 25%.", big: "Engagement up 25%", tags: ["Next.js", "Prisma", "MySQL", "Stripe"], kinds: ["ai", "full"], color: "y", shape: 1 },
];

const AI_SKILLS = ["Tool-calling agents", "Multi-agent systems", "MCP", "LangGraph", "CrewAI", "AutoGen", "RAG", "Hybrid search", "pgvector", "FAISS", "Fine-tuning", "Evals", "Langfuse", "Guardrails", "Prompt-injection defences", "Voice agents (Vapi)"];
const FULL_SKILLS = ["React", "Redux Toolkit", "Next.js", "Angular", "Node.js", "NestJS", "Express", "FastAPI", "MongoDB", "Postgres", "GraphQL", "Docker", "Kubernetes", "Jest and Vitest", "Cypress"];

const FILTERS: [key: string, label: string][] = [["all", "All"], ["ai", "AI and agents"], ["full", "Full stack"], ["hack", "Hackathon"]];

function row(p: Project): string {
  const ctas = [p.href ? `<a class="cta" href="${p.href}">Read the case study</a>` : "", p.demo ? `<a class="cta o" href="${p.demo}" target="_blank" rel="noopener noreferrer">Try the live demo</a>` : ""].join("");
  const link = ctas ? `<div class="meta">${ctas}</div>` : "";
  const steps = p.steps ? `<ol class="steps" aria-label="How it works">${p.steps.map((s) => `<li>${s}</li>`).join("")}</ol>` : "";
  return `<article class="row k k-${p.color} r${p.shape}" data-kinds="${p.kinds.join(" ")}"><div><h2>${p.title}</h2><p>${p.blurb}</p>${link}</div><div class="side"><span class="big">${p.big}</span><span class="tags">${p.tags.map((t) => `<span class="tag">${t}</span>`).join("")}</span>${steps}</div></article>`;
}

export function mount(main: HTMLElement): void {
  render(main, `<h1 class="ph">Work</h1>
<p class="lede">Assistants for universities, a hackathon win, and full-stack apps of my own.</p>
<div class="skills k k-w" aria-label="Skills"><div><strong>Agentic AI</strong><span class="tags">${AI_SKILLS.map((t) => `<span class="tag">${t}</span>`).join("")}</span></div><div><strong>Full stack</strong><span class="tags">${FULL_SKILLS.map((t) => `<span class="tag o">${t}</span>`).join("")}</span></div></div>
<div class="pills" role="group" aria-label="Filter projects">${FILTERS.map(([k, l]) => `<button type="button" class="pl" data-f="${k}" aria-pressed="${k === "all"}">${l}</button>`).join("")}</div>
<div class="rows" id="rows">${PROJECTS.map(row).join("")}</div>
<p class="sr" id="count" aria-live="polite"></p>
<div class="more k k-w"><span>Also built: MERN-GPT on OpenAI GPT-3.5 Turbo (query latency down 10%).</span><a class="cta o" href="${GITHUB}">See all on GitHub</a></div>`);
  const buttons = [...main.querySelectorAll<HTMLButtonElement>(".pl")];
  const rows = [...main.querySelectorAll<HTMLElement>(".row")];
  const count = main.querySelector<HTMLElement>("#count");
  for (const b of buttons) {
    b.addEventListener("click", () => {
      const f = b.dataset.f ?? "all";
      buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      let n = 0;
      for (const r of rows) {
        const show = f === "all" || (r.dataset.kinds ?? "").split(" ").includes(f);
        r.hidden = !show;
        if (show) n++;
      }
      if (count) count.textContent = `${n} projects shown`;
    });
  }
}

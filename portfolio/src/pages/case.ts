import { GITHUB, render } from "./common";
import { NOTES_SKETCH } from "./covers";

type Step = [title: string, text: string];
type Study = {
  title: string; lede: string; facts: [string, string][];
  band?: string; stepsTitle: string; steps: Step[];
  decisions?: Step[]; related?: string; next: { title: string; text: string; href: string; cta: string };
};

const AI_INTERVIEWER_STEPS: Step[] = [
  ["Upload a resume", "The candidate's resume goes in."],
  ["Questions are written", "The interview questions are written from it."],
  ["The interview is booked", "A slot is scheduled."],
  ["A voice interview runs", "The interview runs by voice."],
  ["The transcript is saved", "The transcript is stored."],
];

const STUDIES: Record<string, Study> = {
  "interview-analyzer": {
    title: "Interview Analyzer",
    lede: "An interview platform I built end to end at EDMO. AI writes interview questions specific to a university, and the platform evaluates the interviews.",
    facts: [["Where", "EDMO (iSchoolConnect)"], ["Role", "Software Developer"], ["Scope", "Built end to end"], ["Does", "Generates university-specific interview questions and evaluates the interviews"]],
    stepsTitle: "What it does",
    steps: [["Questions are generated", "AI writes interview questions specific to the university."], ["Interviews are evaluated", "The platform evaluates the interviews that are held."]],
    related: "AI Interviewer is a separate project: the prototype that won first prize at the iSchoolConnect hackathon. It runs on Next.js, Node.js and Vapi.",
    next: { title: "Chat with your documents", text: "Answers that cite a quote the server has checked.", href: "#/work/doc-chat", cta: "Read it" },
  },
  "doc-chat": {
    title: "Chat with your documents",
    lede: "Upload PDFs and ask questions. The server keeps a claim only if its quote and numbers appear in your document.",
    facts: [["Stack", "Next.js, Express, Postgres with pgvector"], ["Models", "Groq for answers, Cloudflare Workers AI for embeddings"], ["Cost", "Runs on free tiers"], ["Run it", "One Docker command"]],
    band: "A wrong answer is worse than no answer.",
    stepsTitle: "How an answer is built",
    steps: [["Upload", "You upload a PDF."], ["Ask", "You ask a question about your documents."], ["Check", "The server keeps a claim only if its quote and numbers appear in the document."]],
    decisions: [
      ["Check, do not trust", "The server checks quotes instead of trusting the model."],
      ["Documents are private", "Ownership is filtered in every query, with Postgres row-level security as a second layer."],
      ["New versions replace old", "A new version of a document is fully processed and then swapped in at once."],
      ["Delete means gone", "Deleting a document removes its file, chunks, embeddings and the answers that quoted it."],
    ],
    next: { title: "Notes", text: "A full-stack app to write, format and find notes, with PDF import and edit-conflict handling.", href: "#/work/notes", cta: "Read it" },
  },
  notes: {
    title: "Notes",
    lede: "A full-stack app for writing notes, adding text from PDFs and finding the passages you saved. Drafts survive a refresh, and edits that collide are caught.",
    facts: [["Front end", "React and Vite, on Netlify"], ["API", "Express with MongoDB, on Render"], ["Try it", "<a class=\"ul\" href=\"https://nottepaddapp.netlify.app/\" target=\"_blank\" rel=\"noopener noreferrer\">Live demo with a sample notebook</a>"], ["Cover art", "A drawn sketch, not a screenshot"]],
    band: "sketch",
    stepsTitle: "What it does",
    steps: [["Write and format", "Rich-text formatting is saved with each note."], ["Add from PDFs", "Drop in a PDF and choose the pages to add. Your browser reads the file."], ["Find in notes", "Search selected notes, pin a quote and jump back to its source."], ["Edits that collide", "A revision check catches two edits at once, and drafts survive a refresh."], ["AI you approve", "In the review account, an AI helper answers questions or summarizes PDF text from excerpts you approve first."]],
    next: { title: "Interview Analyzer", text: "The platform I built end to end at EDMO.", href: "#/work/interview-analyzer", cta: "Read it" },
  },
};

const stepCard = ([t, d]: Step, i: number) => `<div class="step"><span class="n" aria-hidden="true">${i + 1}</span><strong>${t}</strong><span class="d">${d}</span></div>`;
const cols = (n: number) => (n >= 5 ? "g5" : n === 4 ? "g4" : n === 3 ? "g3" : "g2");

export function caseStudy(id: string): { mount(main: HTMLElement): void } {
  const s = STUDIES[id];
  return {
    mount(main) {
      const band = s.band === "sketch"
        ? `<div class="band k k-i"><div><span class="q">What it is</span><span class="t">${s.title}: write, find and keep your notes safe in one app.</span></div><div class="sketch"><div class="sk">${NOTES_SKETCH}</div></div></div>`
        : s.band
          ? `<div class="band k k-i" style="grid-template-columns:minmax(0,1fr)"><div><span class="q">The principle behind it</span><span class="t">${s.band}</span></div></div>`
          : "";
      const related = s.related
        ? `<div class="detail k k-s"><h2>Related: AI Interviewer</h2><p>${s.related}</p><div class="flowbox"><ol class="steps" aria-label="AI Interviewer steps">${AI_INTERVIEWER_STEPS.map(([t]) => `<li>${t}</li>`).join("")}</ol></div></div>`
        : "";
      const decisions = s.decisions
        ? `<h2 class="h2">Decisions I made</h2><div class="grid g2">${s.decisions.map(([t, d]) => `<div class="dec k k-w"><strong>${t}</strong><span>${d}</span></div>`).join("")}</div>`
        : "";
      render(main, `<div class="crumb"><a href="#/work">Work</a> / ${s.title}</div>
<div class="hero2"><div><h1 class="ph sm">${s.title}</h1><p class="lede">${s.lede}</p></div><dl class="facts k k-w">${s.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl></div>
${band}
<h2 class="h2">${s.stepsTitle}</h2><div class="grid ${cols(s.steps.length)}">${s.steps.map(stepCard).join("")}</div>
${decisions}
<div class="sec">${related}</div>
<div class="nextp"><div class="k k-y"><strong>Next project</strong><p><b>${s.next.title}.</b> ${s.next.text}</p><a class="cta" href="${s.next.href}">${s.next.cta}</a></div><div class="k k-p"><strong>Want more detail?</strong><p>Ask the assistant about this project, or see my other work on GitHub.</p><span class="crow"><a class="cta" href="#/playground">Ask the assistant</a><a class="cta o" href="${GITHUB}">GitHub</a></span></div></div>
<p style="margin-top:36px"><a class="ul" href="#/work">Back to all work</a></p>`);
    },
  };
}

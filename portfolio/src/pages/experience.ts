import { render } from "./common";

type Job = { name: string; role: string; when: string; color: string; tags: string[]; points: string[] };

const JOBS: Job[] = [
  { name: "EDMO (iSchoolConnect)", role: "Software Developer", when: "May 2025 to Present", color: "y", tags: ["Angular", "Next.js", "NestJS", "RAG"], points: [
    "Built Angular, Next.js and NestJS modules from scratch and shipped 5+ major features for 1,000+ users.",
    "Cut an Angular page's load (LCP) from about 7.5s to 3.5s, and improved API response time by 25% with caching, query optimization and modular architecture.",
    "Automated Slate CRM workflows to cut manual data processing by 40%, and built email and document extraction with a person reviewing the result.",
    "Built chatbots, voicebots, SMS bots and multi-agent systems with RAG and FAISS, cutting reply time from 30 to 45s to 4 to 10s.",
    "Lead code reviews, mentor engineering interns, and use Databricks and Tableau for data-informed decisions.",
  ] },
  { name: "SecureBlink", role: "Front-End Developer Intern", when: "Jul 2024 to Jun 2025", color: "s", tags: ["Vue.js", "Next.js", "TypeScript", "Electron.js"], points: [
    "Shipped interfaces and features for 1,000+ users in Vue.js, Next.js and TypeScript.",
    "Refactored legacy components, cutting technical debt by 20% and improving performance by 15%.",
    "Validated 50+ API integrations and built cross-platform desktop features with Electron.js.",
  ] },
  { name: "PgVala", role: "Front-End Developer Intern", when: "Sep to Nov 2023", color: "p", tags: ["React", "FastAPI", "JWT"], points: [
    "Built a React and FastAPI progressive web app with Cloudflare Tunnels and JWT authentication that improved engagement by 20%.",
    "Built responsive interfaces with Material UI and React Bootstrap.",
  ] },
  { name: "Hattyhood", role: "Software Engineering Intern", when: "Sep to Oct 2023", color: "w", tags: ["React", "Node.js", "MongoDB"], points: [
    "Delivered full-stack features with React, Node.js and MongoDB, completing project milestones 10% ahead of schedule.",
  ] },
];

const li = (t: string) => `<li>${t}</li>`;

export function mount(main: HTMLElement): void {
  render(main, `<div class="hd"><div><h1 class="ph">Where I've worked</h1><p class="lede">Four startups, from front-end intern to building multi-agent systems and talking to clients.</p></div><span class="mono" aria-hidden="true">SV</span></div>
<div class="tl">${JOBS.map((j) => `<section class="job k k-${j.color}" aria-label="${j.name}"><div><h2>${j.name}</h2><div class="role">${j.role}</div><div class="when">${j.when}</div><div class="tags">${j.tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div></div><ul>${j.points.map(li).join("")}</ul></section>`).join("")}</div>
<section class="detail k k-i" aria-labelledby="edmo-detail"><h2 id="edmo-detail">The EDMO assistant, in detail</h2><p>A master orchestrator checks what the student wants and routes the request. Typical replies take about 4 seconds, and the slowest take about 10. It is used by CSU Global, PennWest and WGU.</p>
<div class="flowbox"><div class="fb"><strong>Orchestrator</strong><span>Checks intent with plain rules first, and uses a model only when no rule fits.</span></div>
<div class="pair"><div class="fb"><strong>Student tasks agent</strong><p>Split into sub-agents that fetch from the database, draft the reply, and send email or SMS.</p></div><div class="fb"><strong>Document knowledge agent</strong><p>Answers questions from documents using RAG.</p></div></div>
<div class="fb"><strong>Keeping people engaged</strong><span>Interim conversational responses keep users engaged while the system searches for information. Voicebots use Vapi, LLM observability uses Langfuse, and evaluations and guardrails check response quality.</span></div>
<div class="fb"><strong>Working with clients</strong><span>I join calls and demos with university teams, turn their requirements into features, and fix the issues they report.</span></div></div></section>
<div class="grid g4 sec">
<div class="step"><strong>Front end</strong><span class="d">Next.js, Angular, Vue.js, React, Redux, TypeScript</span></div>
<div class="step"><strong>Back end</strong><span class="d">NestJS, Node.js, Express, FastAPI</span></div>
<div class="step"><strong>AI</strong><span class="d">RAG, FAISS, pgvector, multi-agent orchestration, Vapi, Langfuse</span></div>
<div class="step"><strong>Education</strong><span class="d">B.Tech in AI and Data Science, GGSIPU, 2021 to 2025, CGPA 8.3</span></div></div>
<div class="grid g2 sec"><div class="step"><strong>1st Prize, iSchoolConnect Internal Hackathon</strong><span class="d">July 2025. Led a team of interns to build and deploy an AI-powered technical solution.</span></div><div class="step"><strong>Top 10 of 200, The Great Indian Hackathon</strong><span class="d">April 2023. Competed as a web developer.</span></div></div>`);
}

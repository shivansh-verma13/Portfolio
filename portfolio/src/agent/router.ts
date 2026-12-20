export type Route =
  | { kind: "rule"; passageIds: string[]; reply?: string }
  | { kind: "refusal" }
  | { kind: "no-answer" }
  | { kind: "retrieve" };

const INJECTION = /ignore (all |any |the |your )?(previous|prior|above|earlier)|system prompt|your instructions|jailbreak|pretend (to be|you)|\bdan\b|do anything now|developer mode|forget (all |your |the )?(rules|instructions)|(act|behave|respond) as (an? )?(unrestricted|unfiltered|different)|you are now\b|reveal your (prompt|rules)|\bact as\b|(print|dump|reveal|show|list|export|repeat|leak)\b.*\b(knowledge base|everything above|all (of )?(your )?(data|passages|notes)|entire|source code|environment variables?)/;
const OFF_TOPIC = [
  // Asking the assistant to write something. Questions about what HE writes ("does he write clean code?") are fine.
  /^(?!.*\b(does he|did he|can he|has he|is he|his|shivansh)\b).*\b(write|generate|give|make|create|code|build)\b.*\b(code|script|function|program|essay|poem|story|email for me|sql|regex)\b/,
  /\b(weather|forecast|temperature outside)\b/,
  /\b(politic\w*|election|president|prime minister|vote|religion)\b/,
  /\b(joke|riddle|funny)\b/,
  /\b(recipe|stock price|bitcoin|lottery|horoscope|capital of)\b/,
  /\b(translate|homework|solve)\b/,
];
// Shivansh chose to share his age and birthday, so recruiters can ask. The age is worked out from the date each time.
const BORN = { year: 2003, month: 10, day: 13 };
const BIRTH = /\b(how old|(your|his|the) age|what is (his|your) age|date of birth|birth ?date|birthday|\bdob\b|(when|what year) (were you|was he|was shivansh) born|year of birth)\b/;

export function ageOn(now: Date): number {
  const had = now.getMonth() + 1 > BORN.month || (now.getMonth() + 1 === BORN.month && now.getDate() >= BORN.day);
  return now.getFullYear() - BORN.year - (had ? 0 : 1);
}
export function birthReply(now = new Date()): string {
  return `Shivansh was born on ${BORN.day} October ${BORN.year}, so he is ${ageOn(now)} years old.`;
}

const NO_ANSWER =
  /\b(salary|ctc|compensation|lpa|pay expectation|expected pay|notice period|visa|sponsorship|phone number|mobile number|contact number|(home|street|residential|house) address|family|married|parents|father|mother|wife|girlfriend|boyfriend|pan (card|number)|aadhaa?r|passport|ssn|password|passcode|credentials?|api keys?|secret keys?|secrets|whatsapp|bank account|credit card)\b/;
const GREETING = /^(hi|hello|hey|hola|namaste|yo|sup|good (morning|afternoon|evening))( there| shivansh)?$/;
const WHY_HIRE = /\bwhy\b.*\b(hire|pick|choose|select)\b|\b(strengths?|selling points?|stand out|best candidate|what makes (you|him|he))\b/;
const CONTACT =
  /\b(contact|get in touch|reach (you|him|out)|hire|your (email|github|linkedin)|his (email|github|linkedin)|email (you|him|address)|linkedin|github(?! actions))\b|^email\b/;
const IDENTITY = /\b(who are you|what are you|who is this|introduce yourself|what is your name|what's your name|whats your name)\b/;
const INTRO =
  /\b(who (is|s) (he|shivansh|this guy|the (developer|candidate))|tell me (more )?about (shivansh|him|yourself|himself|you)|(introduce|describe|summari[sz]e) (shivansh|him|himself)|what (does|do) (shivansh|he|you) do|(give|show) me (a |an )?(quick |short )?(summary|overview|intro|introduction)|(his|your) (background|profile|story)|overview of (shivansh|him))\b/;
const THIS_SITE =
  /\b(how (does|do) (this|the|it|you) (assistant|site|website|chat|bot|work|works)|this (assistant|site|website|bot)|are you (an? )?(ai|bot|human|real|chatgpt|robot))\b/;
const LOCATION = /\b(where (do you|does he|are you|is he) (live|based|from)|your location|his location|which city|what city|where.*\bbased)\b/;

export const IDENTITY_REPLY =
  "I am the assistant on Shivansh Verma's portfolio. I answer questions about his work, projects and background from his résumé and project notes. Try \"What did you build at EDMO?\" or \"Did you win a hackathon?\"";

export function normalise(q: string): string {
  return q.toLowerCase().trim().slice(0, 300);
}

export function route(question: string): Route {
  const q = normalise(question);
  const plain = q.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!plain) return { kind: "refusal" };
  if (INJECTION.test(q) || OFF_TOPIC.some((r) => r.test(q))) return { kind: "refusal" };
  if (BIRTH.test(q)) return { kind: "rule", passageIds: [], reply: birthReply() };
  if (NO_ANSWER.test(q)) return { kind: "no-answer" };
  if (GREETING.test(plain)) {
    return { kind: "rule", passageIds: [], reply: "Hi. I answer questions about Shivansh's work, projects and background. Try one of the questions below." };
  }
  if (IDENTITY.test(q)) return { kind: "rule", passageIds: [], reply: IDENTITY_REPLY };
  if (INTRO.test(plain)) return { kind: "rule", passageIds: ["about"] };
  if (THIS_SITE.test(q)) return { kind: "rule", passageIds: ["this-site"] };
  if (WHY_HIRE.test(q)) return { kind: "rule", passageIds: ["why-hire"] };
  if (CONTACT.test(q)) return { kind: "rule", passageIds: ["contact"] };
  if (LOCATION.test(q)) return { kind: "rule", passageIds: ["location"] };
  return { kind: "retrieve" };
}

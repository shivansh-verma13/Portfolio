const STOP = new Set(
  ("a an the and or but if of in on at to for from by with about as is are was were be been am do does did " +
    "you your yours he his him she her it its i me my we our they their them this that these those what which " +
    "who whom how when where why can could would should will has have had tell know please there than then so " +
    "too very just also any some shivansh b").split(" "),
);

const SYNONYMS: Record<string, string[]> = {
  fast: ["reply", "seconds"], quick: ["reply", "seconds"], speed: ["reply", "seconds"],
  latency: ["reply", "seconds"], slow: ["reply", "seconds"],
  build: ["built"], built: ["build"], make: ["built"], made: ["built"], create: ["built"], develop: ["built"],
  job: ["experience"], employer: ["experience"], company: ["experience"],
  evaluate: ["evaluation", "eval"], optimize: ["optimization"], optimise: ["optimization"],
  study: ["education", "degree"], college: ["education"], school: ["education"], graduate: ["education"],
  win: ["hackathon"], won: ["hackathon"], prize: ["hackathon"], award: ["hackathon"],
  stack: ["skills"], tech: ["skills"],
};

export function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 4 && /(s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** Content tokens: lowercase, alphanumeric, stop-words dropped, lightly stemmed. */
export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w))
    .map(stem);
}

/** Query tokens plus synonym expansions. */
export function expandQuery(s: string): string[] {
  const base = tokenize(s);
  const extra = base.flatMap((t) => SYNONYMS[t] ?? []).map(stem);
  return [...new Set([...base, ...extra])];
}

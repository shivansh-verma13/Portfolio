
type Page = { mount(main: HTMLElement): void | (() => void) };
type Route = { title: string; nav: string; load: () => Promise<Page> };

const SITE = "Shivansh Verma";

const ROUTES: Record<string, Route> = {
  "/work": { title: "Work", nav: "work", load: () => import("./pages/work") },
  "/work/interview-analyzer": { title: "Interview Analyzer", nav: "work", load: () => import("./pages/case").then((m) => m.caseStudy("interview-analyzer")) },
  "/work/doc-chat": { title: "Chat with your documents", nav: "work", load: () => import("./pages/case").then((m) => m.caseStudy("doc-chat")) },
  "/work/notes": { title: "Notes", nav: "work", load: () => import("./pages/case").then((m) => m.caseStudy("notes")) },
  "/experience": { title: "Experience", nav: "experience", load: () => import("./pages/experience") },
  "/playground": { title: "Playground", nav: "playground", load: () => import("./pages/playground") },
  "/contact": { title: "Contact", nav: "contact", load: () => import("./pages/contact") },
};

const HOME_TITLE = "Shivansh Verma, agentic AI and full-stack engineer";

/** A small hash router. The home page is the markup already in `main`; it is set aside and put back, so its widgets keep working. */
export function initRouter(main: HTMLElement): void {
  const home = [...main.childNodes];
  const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-nav]")];
  let dispose: (() => void) | void;
  let token = 0;
  let first = true;

  const path = () => {
    const raw = location.hash.replace(/^#/, "");
    return raw.startsWith("/") ? raw.replace(/\/+$/, "") || "/" : "/";
  };

  function setNav(key: string): void {
    for (const a of links) {
      if (a.dataset.nav === key) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  }

  function arrive(title: string): void {
    document.title = title;
    if (first) { first = false; return; }
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    const h1 = main.querySelector<HTMLElement>("h1");
    const target = h1 ?? main;
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  function notFound(): void {
    main.innerHTML = '<div class="wrap pg"><h1 class="ph">Page not found</h1><p class="lede">There is nothing at this address.</p><p><a class="cta" href="#/">Back to the home page</a></p></div>';
  }

  async function show(): Promise<void> {
    const mine = ++token;
    const p = path();
    dispose?.();
    dispose = undefined;
    if (p === "/") {
      setNav("");
      main.replaceChildren(...home);
      arrive(HOME_TITLE);
      return;
    }
    const route = ROUTES[p];
    setNav(route?.nav ?? "");
    if (!route) {
      main.replaceChildren();
      notFound();
      arrive(`Not found | ${SITE}`);
      return;
    }
    try {
      const page = await route.load();
      if (mine !== token) return;
      main.replaceChildren();
      dispose = page.mount(main);
      arrive(`${route.title} | ${SITE}`);
    } catch {
      if (mine !== token) return;
      main.replaceChildren();
      main.innerHTML = '<div class="wrap pg"><h1 class="ph">This page did not load</h1><p class="lede">Check your connection and reload.</p></div>';
      arrive(`Error | ${SITE}`);
    }
  }

  window.addEventListener("hashchange", () => void show());
  void show();
}

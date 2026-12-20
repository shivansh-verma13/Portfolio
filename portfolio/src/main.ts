import { initTheme } from "./ui/theme";
import { initStats } from "./ui/stats";
import { initTiles } from "./ui/tiles";
import { initExperience } from "./ui/experience";
import { initHood } from "./ui/hood";
import { initAsk } from "./ui/ask";
import { initRouter } from "./router";
import { byId } from "./ui/dom";

initTheme();
initAsk();
initStats();
initTiles();
initExperience();
initHood();
initRouter(byId("main"));

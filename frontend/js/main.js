import { applyTranslations, initI18n } from "./i18n.js";
import { initSettings } from "./settings.js";
import { initIntro } from "./intro.js";

// 开场过场页：立即启动，不等页面片段加载
initIntro();

const PAGE_PARTIALS = [
  "auth",
  "quest-map",
  "lesson",
  "admin",
  "student-classes",
  "teacher-classes"
];

async function loadPagePartials() {
  const root = document.querySelector("[data-pages-root]");
  if (!root) {
    throw new Error("Missing page root.");
  }

  const pages = await Promise.all(
    PAGE_PARTIALS.map(async (page) => {
      const response = await fetch(`pages/${page}.html`);
      if (!response.ok) {
        throw new Error(`Failed to load page partial: ${page}`);
      }
      return response.text();
    })
  );

  root.innerHTML = pages.join("\n");
}

await loadPagePartials();
await initI18n("zh-CN");
applyTranslations();

const [
  { initAdmin },
  { initAuth, restoreSession },
  { initQuestMap },
  { initLesson },
  { initStudentClasses },
  { initTeacherClasses }
] = await Promise.all([
  import("./admin.js"),
  import("./auth.js"),
  import("./quest-map.js"),
  import("./lesson.js"),
  import("./student-classes.js"),
  import("./teacher-classes.js")
]);

initAdmin();
initAuth();
initQuestMap();
initLesson();
initStudentClasses();
initTeacherClasses();
initSettings();
restoreSession();

console.log("AI Coding Platform loaded.");

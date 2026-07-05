import { screens, showScreen } from "./screens.js";
import { initStudentGuide } from "./student-guide.js";

export function initQuestMap() {
  document.querySelector("#back-to-editor-button")?.addEventListener("click", () => {
    showScreen(screens.questMap);
  });

  initStudentGuide();
}

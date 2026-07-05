import { apiRequest, sendJsonRequest } from "./api.js";
import { loadLesson } from "./lesson-data.js";
import { createLessonChat } from "./lesson-chat.js";
import { createLessonEditor } from "./lesson-editor.js";
import { createLessonUi } from "./lesson-ui.js";
import { screens, showScreen } from "./screens.js";
import { getLoggedInUser } from "./state.js";

const TOTAL_LEVELS = 16;

const state = {
  activeLesson: null,
  activeTab: "brief",
  activeCodeTab: "html",
  promptDraft: "",
  codeDraft: "",
  splitCodeDraft: {
    html: "",
    css: "",
    js: ""
  },
  codeSaveStatus: "clean",
  codeLastSavedAt: null,
  quizPassed: false,
  lessonProgress: {
    highestCompletedLevel: 0,
    unlockedLevel: 1,
    completedLevels: []
  },
  chatMessages: [
    {
      role: "assistant",
      content: "我是 AI 导师。进入实验后，把你的需求、代码问题或测试想法发给我。"
    }
  ]
};

function fireAndForgetLog(actionType, { classId = null, lessonId = null, details = {} } = {}) {
  sendJsonRequest("/api/logs", {
    class_id: classId,
    lesson_id: lessonId,
    action_type: actionType,
    details
  }).catch(() => {});
}

function isStudentUser() {
  return getLoggedInUser()?.role === "student";
}

function isCodeActivity() {
  return state.activeLesson?.activity?.activity_type === "code_editor";
}

function isSplitWebActivity() {
  return isCodeActivity() && state.activeLesson?.activity?.editor_mode === "split_web";
}

function getDraftEditorMode() {
  return isSplitWebActivity() ? "split_web" : "single_file";
}

function getCodeEditorLanguage() {
  return isSplitWebActivity() ? state.activeCodeTab : "html";
}

function isLevelUnlocked(levelId) {
  return !isStudentUser() || levelId <= state.lessonProgress.unlockedLevel;
}

function renderProgressMap() {
  const student = isStudentUser();
  const completed = new Set(student ? state.lessonProgress.completedLevels || [] : []);

  document.querySelectorAll(".ui-node").forEach((node, index) => {
    const levelId = index + 1;
    const unlocked = isLevelUnlocked(levelId);
    const completedLevel = completed.has(levelId);

    node.dataset.openLevel = String(levelId);
    node.disabled = false;
    node.classList.toggle("locked", !unlocked);
    node.classList.toggle("ui-node--locked", !unlocked);
    node.classList.toggle("completed", completedLevel);
    node.classList.toggle("ui-node--done", completedLevel);
    node.classList.toggle(
      "active",
      unlocked && !completedLevel && levelId === (student ? state.lessonProgress.unlockedLevel : 1)
    );
    node.classList.toggle(
      "ui-node--active",
      unlocked && !completedLevel && levelId === (student ? state.lessonProgress.unlockedLevel : 1)
    );
    node.setAttribute("aria-disabled", "false");
  });

  document.querySelectorAll(".aiw-map__link").forEach((link) => {
    const levelId = Number(link.querySelector("span")?.textContent.replace(".", ""));
    const unlocked = Number.isInteger(levelId) && isLevelUnlocked(levelId);
    const completedLevel = completed.has(levelId);
    link.dataset.openLevel = String(levelId);
    link.classList.toggle("locked", !unlocked);
    link.classList.toggle("is-locked", !unlocked);
    link.classList.toggle("completed", completedLevel);
    link.classList.toggle("is-done", completedLevel);
    link.classList.toggle(
      "is-active",
      unlocked && !completedLevel && levelId === (student ? state.lessonProgress.unlockedLevel : 1)
    );
    link.setAttribute("aria-disabled", "false");
  });
}

async function refreshLessonProgress() {
  if (!isStudentUser()) {
    state.lessonProgress = {
      highestCompletedLevel: TOTAL_LEVELS,
      unlockedLevel: TOTAL_LEVELS,
      completedLevels: []
    };
    renderProgressMap();
    return;
  }

  try {
    const result = await apiRequest("/api/student/lessons/progress");
    state.lessonProgress = result.data.progress;
  } catch {
    state.lessonProgress = {
      highestCompletedLevel: 0,
      unlockedLevel: 1,
      completedLevels: []
    };
  }

  renderProgressMap();
}

const ui = createLessonUi(state, {
  isCodeActivity
});

const chat = createLessonChat(state);

const editor = createLessonEditor(state, {
  fireAndForgetLog,
  renderFeedback: ui.renderFeedback,
  isCodeActivity,
  isSplitWebActivity,
  getDraftEditorMode,
  getCodeEditorLanguage
});

function renderLesson() {
  if (!state.activeLesson) return;

  screens.lesson.classList.toggle("is-code-mode", isCodeActivity());
  document.querySelector("#lesson-zone").textContent = state.activeLesson.zone;
  document.querySelector("#lesson-title").textContent = state.activeLesson.title;
  document.querySelector("#finish-lesson-button").disabled = !state.quizPassed;
  document.querySelectorAll("#lesson-tabs [data-lesson-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.lessonTab === state.activeTab);
  });

  if (isCodeActivity()) {
    editor.renderCodeActivity();
  } else {
    editor.destroyCodeEditor();
    ui.renderPreviewActivity();
  }

  if (state.activeTab === "brief") ui.renderBrief(state.activeLesson);
  if (state.activeTab === "lab") ui.renderLab(state.activeLesson);
  if (state.activeTab === "quiz") ui.renderQuiz(state.activeLesson);
  if (state.activeTab === "reflect") ui.renderReflect(state.activeLesson);
  chat.renderChat();
}

async function openLesson(levelId) {
  state.activeLesson = await loadLesson(levelId);
  state.activeTab = "brief";
  state.activeCodeTab = "html";
  state.promptDraft = state.activeLesson.lab.prompt || state.activeLesson.lab.starter || "";
  state.codeDraft = state.activeLesson.activity?.starter_code || "";
  state.splitCodeDraft = {
    html: state.activeLesson.activity?.starter_html || "",
    css: state.activeLesson.activity?.starter_css || "",
    js: state.activeLesson.activity?.starter_js || ""
  };
  state.codeSaveStatus = "clean";
  state.codeLastSavedAt = null;
  state.quizPassed = false;

  if (isCodeActivity()) {
    await editor.loadCodeLastDraft(state.activeLesson.id);
  }

  showScreen(screens.lesson);
  screens.lesson.setAttribute("aria-hidden", "false");
  renderLesson();

  fireAndForgetLog("lesson_open", {
    lessonId: state.activeLesson?.id || null,
    details: {
      entry_point: "quest_map"
    }
  });
}

export function initLesson() {
  document.querySelectorAll(".ui-node, .aiw-map__link").forEach((node, index) => {
    const levelText = node.querySelector(".ui-node__num, span")?.textContent || "";
    const levelId = Number(levelText.replace(".", "").trim()) || index + 1;
    node.dataset.openLevel = String(levelId);
    node.addEventListener("click", (event) => {
      event.preventDefault();
      openLesson(levelId);
    });
  });
  renderProgressMap();

  document.addEventListener("ai:user-changed", () => {
    refreshLessonProgress();
  });

  document.querySelector("#back-to-editor-from-lesson-button")?.addEventListener("click", () => {
    if (!editor.confirmLeaveWithUnsavedCode()) return;
    screens.lesson.setAttribute("aria-hidden", "true");
    showScreen(screens.questMap);
  });

  document.querySelector("#lesson-outline-button")?.addEventListener("click", () => {
    if (!editor.confirmLeaveWithUnsavedCode()) return;
    screens.lesson.setAttribute("aria-hidden", "true");
    showScreen(screens.questMap);
  });

  window.addEventListener("beforeunload", (event) => {
    if (!editor.hasUnsavedCodeChanges()) return;
    event.preventDefault();
    event.returnValue = "";
  });

  document.querySelector("#finish-lesson-button")?.addEventListener("click", () => {
    if (!state.activeLesson) return;

    if (!isStudentUser()) {
      ui.renderFeedback(["关卡已完成。"]);
      return;
    }

    sendJsonRequest(`/api/student/lessons/${state.activeLesson.id}/complete`, {})
      .then((result) => {
        state.lessonProgress = result.data.progress;
        renderProgressMap();
        ui.renderFeedback(["关卡已完成，下一关已解锁。"]);
      })
      .catch((error) => {
        ui.renderFeedback([error.message]);
      });
  });

  document.querySelector("#lesson-tabs")?.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-lesson-tab]");
    if (!tab) return;
    state.activeTab = tab.dataset.lessonTab;
    renderLesson();
  });

  document.querySelector("#lesson-chat-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = document.querySelector("#lesson-chat-input");
    const text = input.value.trim();
    if (!text) return;

    input.value = "";
    state.chatMessages = [
      ...state.chatMessages,
      { role: "user", content: text },
      { role: "assistant", content: "AI 正在思考..." }
    ].slice(-30);
    chat.renderChat();

    try {
      const reply = await chat.requestAiReply();
      state.chatMessages = [
        ...state.chatMessages.slice(0, -1),
        { role: "assistant", content: reply || "AI 暂时没有返回内容，请再试一次。" }
      ].slice(-30);
    } catch (error) {
      state.chatMessages = [
        ...state.chatMessages.slice(0, -1),
        { role: "assistant", content: error.message }
      ].slice(-30);
    }

    chat.renderChat();
  });
}

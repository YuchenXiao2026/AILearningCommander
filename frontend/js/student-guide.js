import { screens } from "./screens.js";
import { escapeHtml } from "./dom.js";
import { getLoggedInUser } from "./state.js";

const GUIDE_STORAGE_KEY = "aiCommanderStudentGuide";
const GUIDE_STEPS = [
  {
    id: "course",
    label: "\u786e\u8ba4\u73ed\u7ea7",
    text: "\u5148\u7528\u53f3\u4e0a\u89d2\u201c\u73ed\u7ea7\u201d\u67e5\u770b\u5df2\u52a0\u5165\u73ed\u7ea7\uff0c\u4e5f\u53ef\u4ee5\u8f93\u5165\u8001\u5e08\u7684\u9080\u8bf7\u7801\u52a0\u5165\u65b0\u73ed\u7ea7\u3002"
  },
  {
    id: "map",
    label: "\u70b9\u51fb\u5173\u5361",
    text: "\u4e2d\u95f4 S \u578b\u5730\u56fe\u4f1a\u6309\u987a\u5e8f\u89e3\u9501\uff0c\u53d1\u5149\u7684\u8282\u70b9\u5c31\u662f\u5f53\u524d\u53ef\u6311\u6218\u5173\u5361\u3002"
  },
  {
    id: "lab",
    label: "\u8fdb\u5165\u5b9e\u9a8c",
    text: "\u8fdb\u5165\u5173\u5361\u540e\u5148\u770b\u4efb\u52a1\u8bf4\u660e\uff0c\u518d\u5b8c\u6210\u5b9e\u9a8c\u3001\u68c0\u67e5\u7ed3\u679c\u5e76\u63d0\u4ea4\u3002"
  },
  {
    id: "ai",
    label: "\u95ee AI \u5bfc\u5e08",
    text: "\u9047\u5230\u5361\u4f4f\u7684\u5730\u65b9\uff0c\u628a\u4f60\u7684\u60f3\u6cd5\u3001\u8349\u7a3f\u6216\u62a5\u9519\u53d1\u7ed9 AI \u5bfc\u5e08\u3002"
  },
  {
    id: "settings",
    label: "\u8c03\u6574\u8bbe\u7f6e",
    text: "\u53f3\u4e0a\u89d2\u201c\u8bbe\u7f6e\u201d\u53ef\u4ee5\u8c03\u6574\u8272\u5f69\u6df1\u6d45\u3001\u97f3\u4e50\u97f3\u91cf\u548c\u8bed\u8a00\u3002"
  }
];

function loadGuideState() {
  try {
    return {
      guideMastery: {},
      guideCollapsed: true,
      ...JSON.parse(localStorage.getItem(GUIDE_STORAGE_KEY) || "{}")
    };
  } catch {
    return { guideMastery: {}, guideCollapsed: true };
  }
}

function saveGuideState(guideState) {
  localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(guideState));
}

function isEditorVisible() {
  return screens.questMap && !screens.questMap.classList.contains("hidden");
}

export function renderStudentGuide() {
  const guide = document.querySelector("#studentGuide");
  if (!guide) return;

  const user = getLoggedInUser();
  const visible = isEditorVisible() && user?.role === "student";
  guide.classList.toggle("open", visible);
  guide.setAttribute("aria-hidden", visible ? "false" : "true");
  if (!visible) {
    guide.innerHTML = "";
    return;
  }

  const guideState = loadGuideState();
  const mastery = guideState.guideMastery || {};
  const doneCount = GUIDE_STEPS.filter((step) => mastery[step.id]).length;
  const allDone = doneCount === GUIDE_STEPS.length;

  guide.classList.toggle("collapsed", Boolean(guideState.guideCollapsed) || allDone);
  if (guideState.guideCollapsed || allDone) {
    guide.innerHTML = `
      <button class="guide-mini glow-target" data-guide-toggle type="button">
        <span>${allDone ? "\u2713" : "?"}</span>
        <b>${allDone ? "\u64cd\u4f5c\u5df2\u638c\u63e1" : `\u5f15\u5bfc ${doneCount}/${GUIDE_STEPS.length}`}</b>
      </button>
    `;
    return;
  }

  guide.innerHTML = `
    <div class="guide-head">
      <div>
        <strong>\u5b66\u751f\u64cd\u4f5c\u5f15\u5bfc</strong>
        <span>${doneCount}/${GUIDE_STEPS.length} \u5df2\u638c\u63e1</span>
      </div>
      <button class="guide-toggle" data-guide-toggle type="button">\u6536\u8d77</button>
    </div>
    <div class="guide-progress"><i style="width:${Math.round((doneCount / GUIDE_STEPS.length) * 100)}%"></i></div>
    <div class="guide-steps">
      ${GUIDE_STEPS.map((step) => `
        <button class="guide-step ${mastery[step.id] ? "done" : ""}" data-guide-step="${escapeHtml(step.id)}" type="button" aria-pressed="${mastery[step.id] ? "true" : "false"}">
          <span>${mastery[step.id] ? "\u2713" : ""}</span>
          <b>${escapeHtml(step.label)}</b>
          <small>${escapeHtml(step.text)}</small>
        </button>
      `).join("")}
    </div>
  `;
}

function toggleGuideStep(stepId) {
  if (!GUIDE_STEPS.some((step) => step.id === stepId)) return;
  const guideState = loadGuideState();
  guideState.guideMastery = {
    ...(guideState.guideMastery || {}),
    [stepId]: !guideState.guideMastery?.[stepId]
  };
  guideState.guideCollapsed = false;
  saveGuideState(guideState);
  renderStudentGuide();
}

function toggleGuideCollapsed() {
  const guideState = loadGuideState();
  const doneCount = GUIDE_STEPS.filter((step) => guideState.guideMastery?.[step.id]).length;
  const allDone = doneCount === GUIDE_STEPS.length;
  guideState.guideCollapsed = allDone ? false : !guideState.guideCollapsed;
  if (allDone) {
    guideState.guideMastery = {};
  }
  saveGuideState(guideState);
  renderStudentGuide();
}

export function initStudentGuide() {
  document.querySelector("#studentGuide")?.addEventListener("click", (event) => {
    const guideStep = event.target.closest("[data-guide-step]");
    if (guideStep) {
      toggleGuideStep(guideStep.dataset.guideStep);
      return;
    }

    if (event.target.closest("[data-guide-toggle]")) {
      toggleGuideCollapsed();
    }
  });

  if (screens.questMap) {
    new MutationObserver(renderStudentGuide).observe(screens.questMap, {
      attributes: true,
      attributeFilter: ["class"]
    });
  }

  renderStudentGuide();
}

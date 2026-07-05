import { escapeHtml } from "./dom.js";
import { applyTranslations } from "./i18n.js";

function cloneTemplate(templateId) {
  const template = document.querySelector(`#${templateId}`);
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error(`Missing template: ${templateId}`);
  }

  const fragment = template.content.cloneNode(true);
  applyTranslations(fragment);
  return fragment;
}

function renderList(container, items = []) {
  container.innerHTML = "";
  items.forEach((item) => {
    const node = document.createElement("li");
    node.textContent = item;
    container.appendChild(node);
  });
}

export function createLessonUi(state, helpers) {
  const { isCodeActivity } = helpers;

  function renderFeedback(lines = []) {
    const feedback = document.querySelector("#lesson-feedback");
    if (!feedback) return;
    feedback.innerHTML = lines.map((line) => `<div>&gt; ${escapeHtml(line)}</div>`).join("");
  }

  function renderPreviewActivity() {
    const activity = state.activeLesson?.activity || {};
    const panel = document.querySelector(".lesson-effect");
    panel.classList.remove("code-activity");

    const fragment = cloneTemplate("lesson-preview-template");
    fragment.querySelector('[data-lesson-preview="title"]').textContent = activity.title || "实验效果";
    panel.replaceChildren(fragment);
  }

  function renderEffect(cardTitle, cardText) {
    if (isCodeActivity()) {
      renderFeedback([cardText]);
      return;
    }

    document.querySelector("#lesson-effect-badge").textContent = state.quizPassed ? "测验通过" : "实时预览";
    document.querySelector("#lesson-effect-preview").innerHTML = `
      <article class="lesson-preview-card">
        <h4>${escapeHtml(cardTitle)}</h4>
        <p>${escapeHtml(cardText)}</p>
      </article>
    `;
  }

  function renderBrief(lesson) {
    const content = document.querySelector("#lesson-content");
    const fragment = cloneTemplate("lesson-brief-template");

    fragment.querySelector('[data-lesson-brief="story"]').textContent = lesson.story || "";
    fragment.querySelector('[data-lesson-brief="skill-badge"]').textContent =
      `本关技能：${lesson.skill || ""} · 难度 ${lesson.difficulty || ""}`;
    fragment.querySelector('[data-lesson-brief="objective"]').textContent = lesson.objective || "";
    fragment.querySelector('[data-lesson-brief="case-text"]').textContent = lesson.caseText || "";
    fragment.querySelector('[data-lesson-brief="bridge"]').textContent = lesson.bridge || "";

    renderList(fragment.querySelector('[data-lesson-brief="lesson-list"]'), lesson.lesson || []);
    renderList(fragment.querySelector('[data-lesson-brief="hands-on-list"]'), lesson.handsOn || []);

    content.replaceChildren(fragment);

    renderEffect(lesson.lab.title, lesson.lab.prompt);
    renderFeedback([`已进入 ${lesson.title}`, lesson.story, lesson.bridge]);
  }

  function renderLab(lesson) {
    const lab = lesson.lab || {};
    const labPrompt = lab.prompt || lab.starter || `请帮我完成一个关于“${lesson.skill}”的练习。`;
    const labTip = lab.tip || "完成实验目标，并写出可检查的结果。";
    const labKeywords = Array.isArray(lab.keywords)
      ? lab.keywords
      : Array.isArray(lab.expected)
        ? lab.expected
        : ["用户", "目标", "规则", "输入", "输出", "成功"];

    const content = document.querySelector("#lesson-content");
    const fragment = cloneTemplate("lesson-lab-template");

    fragment.querySelector('[data-lesson-lab="tip"]').textContent = labTip;
    const promptInput = fragment.querySelector("#lesson-prompt-input");
    promptInput.value = state.promptDraft || labPrompt;

    content.replaceChildren(fragment);

    const input = document.querySelector("#lesson-prompt-input");
    const result = document.querySelector("#lesson-lab-result");

    input.addEventListener("input", () => {
      state.promptDraft = input.value;
      renderEffect(lab.title, state.promptDraft || labPrompt);
    });

    document.querySelector("#lesson-fill-prompt").addEventListener("click", () => {
      state.promptDraft = "用户：\n目标：\n规则：\n输入：\n输出：\n成功标准：";
      input.value = state.promptDraft;
      renderEffect(lab.title, state.promptDraft);
    });

    document.querySelector("#lesson-check-prompt").addEventListener("click", () => {
      const matched = labKeywords.filter((keyword) => input.value.includes(keyword));
      const passed = matched.length >= 4;
      result.className = `lesson-result-box ${passed ? "good" : "bad"}`;
      result.textContent = passed
        ? `实验通过。已包含：${matched.join("、")}`
        : `还差一点。试着补充：${labKeywords.filter((keyword) => !matched.includes(keyword)).slice(0, 3).join("、")}`;
      renderFeedback([passed ? "实验通过。" : "实验未通过，继续补充需求要素。"]);
    });

    renderEffect(lab.title, state.promptDraft || labPrompt);
    renderFeedback(["实验区已准备。"]);
  }

  function renderQuiz(lesson) {
    const content = document.querySelector("#lesson-content");
    const fragment = cloneTemplate("lesson-quiz-template");

    fragment.querySelector('[data-lesson-quiz="question"]').textContent = lesson.quiz.question || "";

    const grid = fragment.querySelector("#lesson-quiz-grid");
    (lesson.quiz.options || []).forEach((option, index) => {
      const button = document.createElement("button");
      button.className = "lesson-chip";
      button.dataset.quizIndex = String(index);
      button.type = "button";
      button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;
      grid.appendChild(button);
    });

    const result = fragment.querySelector("#lesson-quiz-result");
    result.className = `lesson-result-box ${state.quizPassed ? "good" : ""}`;
    result.textContent = state.quizPassed ? "已通过。" : "选出最像工程思维的答案。";

    content.replaceChildren(fragment);

    document.querySelector("#lesson-quiz-grid").addEventListener("click", (event) => {
      const chip = event.target.closest("[data-quiz-index]");
      if (!chip) return;

      state.quizPassed = Number(chip.dataset.quizIndex) === lesson.quiz.answerIndex;
      const quizResult = document.querySelector("#lesson-quiz-result");
      quizResult.className = `lesson-result-box ${state.quizPassed ? "good" : "bad"}`;
      quizResult.textContent = state.quizPassed ? "答对了！" : "再想想，选择更具体、可执行的做法。";
      document.querySelector("#finish-lesson-button").disabled = !state.quizPassed;
      renderEffect(
        lesson.lab.title,
        state.quizPassed ? "测验通过，可以继续反思或完成关卡。" : "换个思路再试一次。"
      );
      renderFeedback([state.quizPassed ? "测验通过。" : "测验未通过。"]);
    });

    renderEffect(lesson.lab.title, lesson.quiz.question);
    renderFeedback(["测验区已准备。"]);
  }

  function renderReflect(lesson) {
    const content = document.querySelector("#lesson-content");
    const fragment = cloneTemplate("lesson-reflect-template");

    fragment.querySelector('[data-lesson-reflect="prompt"]').textContent = lesson.reflection || "";
    content.replaceChildren(fragment);

    document.querySelector("#lesson-save-reflect").addEventListener("click", () => {
      const result = document.querySelector("#lesson-reflect-result");
      result.className = "lesson-result-box good";
      result.textContent = "已暂存在当前页面。";
    });

    document.querySelector("#lesson-send-reflect").addEventListener("click", () => {
      const text = document.querySelector("#lesson-reflect-input").value || "还没有写完";
      const chatInput = document.querySelector("#lesson-chat-input");
      if (!chatInput) return;
      chatInput.value = `我在学习“${lesson.title}”。我的反思是：${text}。请帮我改进。`;
    });

    renderEffect(lesson.lab.title, lesson.reflection);
    renderFeedback(["反思区已准备。"]);
  }

  return {
    renderBrief,
    renderEffect,
    renderFeedback,
    renderLab,
    renderPreviewActivity,
    renderQuiz,
    renderReflect
  };
}

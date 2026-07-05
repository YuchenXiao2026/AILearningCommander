import { apiRequest, sendJsonRequest } from "./api.js";
import { mountCodeEditor } from "./code-editor.js";
import { escapeHtml } from "./dom.js";
import { applyTranslations } from "./i18n.js";
import { formatLocalTime } from "./time.js";

const CODE_TABS = ["html", "css", "js"];

function cloneTemplate(templateId) {
  const template = document.querySelector(`#${templateId}`);
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error(`Missing template: ${templateId}`);
  }

  const fragment = template.content.cloneNode(true);
  applyTranslations(fragment);
  return fragment;
}

export function createLessonEditor(state, helpers) {
  const {
    fireAndForgetLog,
    renderFeedback,
    isCodeActivity,
    isSplitWebActivity,
    getDraftEditorMode,
    getCodeEditorLanguage
  } = helpers;

  let codeEditor = null;
  let suppressCodeDirty = false;
  let codeSelectionCleanup = null;

  function destroyCodeEditor() {
    if (codeSelectionCleanup) {
      codeSelectionCleanup();
      codeSelectionCleanup = null;
    }
    if (!codeEditor) return;
    codeEditor.destroy();
    codeEditor = null;
  }

  function getCodeEditorValue(textarea) {
    return codeEditor ? codeEditor.getValue() : textarea.value;
  }

  function setCodeEditorValue(textarea, value) {
    if (codeEditor) {
      suppressCodeDirty = true;
      try {
        codeEditor.setValue(value);
      } finally {
        suppressCodeDirty = false;
      }
      return;
    }

    textarea.value = value;
  }

  function updateCodeSaveStatus(status, savedAt = state.codeLastSavedAt) {
    state.codeSaveStatus = status;
    state.codeLastSavedAt = savedAt || null;

    const statusNode = document.querySelector("#lesson-code-save-status");
    if (!statusNode) return;

    const labels = {
      clean: state.codeLastSavedAt ? `已保存 ${formatLocalTime(state.codeLastSavedAt)}` : "未保存",
      dirty: "未保存",
      saving: "保存中...",
      saved: `已保存 ${formatLocalTime(state.codeLastSavedAt)}`,
      error: "保存失败"
    };

    statusNode.textContent = labels[status] || "";
    statusNode.dataset.status = status;
  }

  function markCodeDirty() {
    if (suppressCodeDirty) return;
    if (!isCodeActivity() || state.codeSaveStatus === "dirty") return;
    updateCodeSaveStatus("dirty");
  }

  function applyCodeDraft(draft) {
    if (!draft) {
      updateCodeSaveStatus("clean", null);
      return;
    }

    if (draft.editor_mode === "split_web") {
      state.splitCodeDraft = {
        html: draft.html_code || "",
        css: draft.css_code || "",
        js: draft.js_code || ""
      };
    } else {
      state.codeDraft = draft.integrated_code || "";
    }

    updateCodeSaveStatus("clean", draft.saved_at);
  }

  async function loadCodeLastDraft(levelId) {
    try {
      const result = await apiRequest(`/api/lessons/${levelId}/code-last-draft`);
      applyCodeDraft(result.data.draft);
    } catch {
      updateCodeSaveStatus("clean", null);
    }
  }

  function syncActiveEditorDraft(editor) {
    if (!editor) return;

    if (isSplitWebActivity()) {
      state.splitCodeDraft[state.activeCodeTab] = getCodeEditorValue(editor);
      return;
    }

    state.codeDraft = getCodeEditorValue(editor);
  }

  function buildCodeDraftPayload() {
    return {
      editor_mode: getDraftEditorMode(),
      integrated_code: isSplitWebActivity() ? "" : state.codeDraft,
      html_code: isSplitWebActivity() ? state.splitCodeDraft.html : "",
      css_code: isSplitWebActivity() ? state.splitCodeDraft.css : "",
      js_code: isSplitWebActivity() ? state.splitCodeDraft.js : ""
    };
  }

  async function saveCodeLastDraft(editor) {
    if (!state.activeLesson || !isCodeActivity()) return;

    syncActiveEditorDraft(editor);
    updateCodeSaveStatus("saving");

    try {
      const result = await apiRequest(`/api/lessons/${state.activeLesson.id}/code-last-draft`, {
        method: "PUT",
        body: JSON.stringify(buildCodeDraftPayload())
      });
      updateCodeSaveStatus("saved", result.data.draft?.saved_at);
      renderFeedback(["代码已保存。"]);
    } catch (error) {
      updateCodeSaveStatus("error");
      renderFeedback([error.message]);
    }
  }

  function hasUnsavedCodeChanges() {
    return isCodeActivity() && state.codeSaveStatus === "dirty";
  }

  function confirmLeaveWithUnsavedCode() {
    if (!hasUnsavedCodeChanges()) return true;
    return window.confirm("你有未保存的代码，确定离开吗？");
  }

  function buildSplitWebDocument() {
    return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(state.activeLesson?.title || "AI Learning Commander")}</title>
    <style>
${state.splitCodeDraft.css}
    </style>
  </head>
  <body>
${state.splitCodeDraft.html}
    <script>
${state.splitCodeDraft.js}
    <\/script>
  </body>
</html>`;
  }

  function updateCodeInspector(htmlCode = "") {
    const inspector = document.querySelector("#lesson-code-ai-summary");
    if (!inspector) return;

    const htmlLines = isSplitWebActivity()
      ? state.splitCodeDraft.html.split("\n").filter(Boolean).length
      : htmlCode.split("\n").filter(Boolean).length;
    const cssLines = isSplitWebActivity() ? state.splitCodeDraft.css.split("\n").filter(Boolean).length : 0;
    const jsLines = isSplitWebActivity() ? state.splitCodeDraft.js.split("\n").filter(Boolean).length : 0;
    const hasTitle = /<title[\s>]/i.test(htmlCode);
    const hasButton = /<button[\s>]/i.test(htmlCode);
    const hasScript = /<script[\s>]/i.test(htmlCode) || jsLines > 0;

    inspector.innerHTML = `
      <span><b>HTML</b>${htmlLines} 行结构</span>
      <span><b>CSS</b>${cssLines || "内联"} 行样式</span>
      <span><b>JS</b>${jsLines || (hasScript ? "已包含" : "未添加")} 行交互</span>
      <small>${hasTitle ? "已设置页面标题" : "建议补充 title 标题"} · ${hasButton ? "检测到按钮元素" : "可添加按钮验证交互"} · ${hasScript ? "包含脚本逻辑" : "当前更偏静态页面"}</small>
    `;
  }

  function getSelectedCode(editor) {
    if (codeEditor?.getSelectedText) {
      return codeEditor.getSelectedText().trim();
    }

    const start = editor.selectionStart ?? 0;
    const end = editor.selectionEnd ?? 0;
    return editor.value.slice(start, end).trim();
  }

  function renderCodeAiContent(message) {
    const content = String(message.content ?? "");
    const blocks = [];
    let tableRows = [];
    let listItems = [];
    let codeLines = [];
    let inCodeBlock = false;

    function renderInline(value) {
      return escapeHtml(value)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^_]+)__/g, "<strong>$1</strong>");
    }

    function flushTable() {
      if (!tableRows.length) return;
      const rows = tableRows
        .filter((row) => !/^[-\s|:]+$/.test(row))
        .map((row) => row.split("|").map((cell) => cell.trim()).filter(Boolean));
      if (rows.length) {
        const [head, ...body] = rows;
        blocks.push(`
          <div class="lesson-code-ai__table">
            <div class="lesson-code-ai__table-head">${head.map((cell) => `<span>${renderInline(cell)}</span>`).join("")}</div>
            ${body.map((row) => `<div class="lesson-code-ai__table-row">${row.map((cell) => `<span>${renderInline(cell)}</span>`).join("")}</div>`).join("")}
          </div>
        `);
      }
      tableRows = [];
    }

    function flushList() {
      if (!listItems.length) return;
      blocks.push(`<ul>${listItems.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`);
      listItems = [];
    }

    function flushCode() {
      if (!inCodeBlock) return;
      blocks.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      inCodeBlock = false;
      codeLines = [];
    }

    content.split(/\r?\n/).forEach((line) => {
      if (line.trim().startsWith("```")) {
        if (inCodeBlock) {
          flushCode();
        } else {
          flushTable();
          flushList();
          inCodeBlock = true;
          codeLines = [];
        }
        return;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        return;
      }

      if (/^\s*\|.+\|\s*$/.test(line)) {
        flushList();
        tableRows.push(line);
        return;
      }

      const listMatch = line.match(/^\s*[-*]\s+(.+)$/);
      if (listMatch) {
        flushTable();
        listItems.push(listMatch[1]);
        return;
      }

      flushTable();
      flushList();
      const cleanLine = line.trim();
      if (cleanLine) {
        blocks.push(`<p>${renderInline(cleanLine.replace(/^#{1,4}\s+/, ""))}</p>`);
      }
    });

    flushCode();
    flushTable();
    flushList();

    return blocks.join("");
  }

  function renderCodeAiMessages() {
    const messagesNode = document.querySelector("#lesson-code-ai-messages");
    if (!messagesNode) return;

    messagesNode.innerHTML = state.chatMessages
      .map((message) => `
        <div class="lesson-code-ai__message lesson-code-ai__message--${escapeHtml(message.role)}">
          ${renderCodeAiContent(message)}
        </div>
      `)
      .join("");
    messagesNode.scrollTop = messagesNode.scrollHeight;
  }

  async function sendCodeAiMessage(content) {
    const message = content.trim();
    if (!message) return;

    state.chatMessages = [
      ...state.chatMessages,
      { role: "user", content: message },
      { role: "assistant", content: "AI 正在查看你的代码..." }
    ].slice(-30);
    renderCodeAiMessages();

    try {
      const result = await sendJsonRequest("/api/ai/chat", {
        lesson: {
          id: state.activeLesson?.id,
          title: state.activeLesson?.title,
          zone: state.activeLesson?.zone,
          skill: state.activeLesson?.skill,
          difficulty: state.activeLesson?.difficulty,
          objective: state.activeLesson?.objective,
          activeTab: "code"
        },
        messages: state.chatMessages.slice(-20)
      });

      state.chatMessages = [
        ...state.chatMessages.slice(0, -1),
        { role: "assistant", content: result.data.reply || "AI 暂时没有返回内容，请再试一次。" }
      ].slice(-30);
    } catch (error) {
      state.chatMessages = [
        ...state.chatMessages.slice(0, -1),
        { role: "assistant", content: error.message }
      ].slice(-30);
    }

    renderCodeAiMessages();
  }

  function renderHtmlCode(htmlCode) {
    const gamePreview = document.querySelector("#lesson-game-preview");
    const gameStatus = document.querySelector("#lesson-game-status");
    if (gamePreview) {
      gamePreview.srcdoc = htmlCode;
    }
    if (gameStatus) {
      gameStatus.textContent = "已更新";
    }
    updateCodeInspector(htmlCode);
  }

  function handleCodeRunError(editorMode, error) {
    fireAndForgetLog("execution_error", {
      lessonId: state.activeLesson?.id || null,
      details: {
        editor_mode: editorMode,
        error_type: "run_html_error",
        message: String(error.message || "Unknown execution error.").slice(0, 300)
      }
    });
    renderFeedback([error.message || "运行失败。"]);
  }

  function renderCodeTabs() {
    return `
      <div class="code-editor-tabs" role="tablist" aria-label="代码区域">
        ${CODE_TABS.map((tab) => `
          <button
            class="${tab === state.activeCodeTab ? "active" : ""}"
            data-code-tab="${tab}"
            role="tab"
            type="button"
            aria-selected="${tab === state.activeCodeTab}"
          >${tab.toUpperCase()}</button>
        `).join("")}
      </div>
      <textarea id="lesson-code-editor" class="lesson-code-editor" spellcheck="false"></textarea>
    `;
  }

  function renderCodeActivity() {
    const activity = state.activeLesson?.activity || {};
    const panel = document.querySelector(".lesson-effect");
    destroyCodeEditor();
    panel.classList.add("code-activity");

    const fragment = cloneTemplate("lesson-code-activity-template");
    fragment.querySelector('[data-lesson-code="title"]').textContent = activity.title || "网页代码实验";
    fragment.querySelector('[data-lesson-code="instructions"]').textContent =
      activity.instructions?.replace("点击运行后在新窗口查看结果", "选中片段后在右侧向 AI 导师提问")
      || "编辑代码，选中片段后在右侧向 AI 导师提问。";

    const editorSlot = fragment.querySelector('[data-lesson-code="editor-slot"]');
    if (editorSlot) {
      editorSlot.innerHTML = isSplitWebActivity()
        ? renderCodeTabs()
        : '<textarea id="lesson-code-editor" class="lesson-code-editor" spellcheck="false"></textarea>';
    }

    panel.replaceChildren(fragment);

    const editor = document.querySelector("#lesson-code-editor");
    const selectionTools = document.querySelector("#lesson-code-selection-tools");
    const selectionLabel = document.querySelector("#lesson-code-selection-label");
    const aiInput = document.querySelector("#lesson-code-ai-input");

    function refreshSelectionTools() {
      const selectedCode = getSelectedCode(editor);
      selectionTools?.classList.toggle("hidden", !selectedCode);
      if (selectionLabel && selectedCode) {
        selectionLabel.textContent = `已选中 ${selectedCode.length} 个字符`;
      }
    }

    function syncEditorValue() {
      setCodeEditorValue(
        editor,
        isSplitWebActivity() ? state.splitCodeDraft[state.activeCodeTab] : state.codeDraft
      );
    }

    syncEditorValue();
    updateCodeSaveStatus(state.codeSaveStatus, state.codeLastSavedAt);

    editor.addEventListener("input", () => {
      if (isSplitWebActivity()) {
        state.splitCodeDraft[state.activeCodeTab] = editor.value;
        markCodeDirty();
        updateCodeInspector(buildSplitWebDocument());
        return;
      }

      state.codeDraft = editor.value;
      markCodeDirty();
      updateCodeInspector(state.codeDraft);
    });

    const refreshSelectionFromDocument = () => {
      if (!document.querySelector(".aiw-lesson.is-code-mode")) return;
      refreshSelectionTools();
    };
    editor.addEventListener("mouseup", refreshSelectionTools);
    editor.addEventListener("keyup", refreshSelectionTools);
    document.addEventListener("selectionchange", refreshSelectionFromDocument);
    codeSelectionCleanup = () => {
      editor.removeEventListener("mouseup", refreshSelectionTools);
      editor.removeEventListener("keyup", refreshSelectionTools);
      document.removeEventListener("selectionchange", refreshSelectionFromDocument);
    };

    document.querySelector("#lesson-insert-selection-button")?.addEventListener("click", () => {
      const selectedCode = getSelectedCode(editor);
      if (!selectedCode || !aiInput) return;

      const language = getCodeEditorLanguage();
      const block = `\n\`\`\`${language}\n${selectedCode}\n\`\`\`\n`;
      const separator = aiInput.value.trim() ? "\n" : "";
      aiInput.value = `${aiInput.value}${separator}${block}`.trimStart();
      aiInput.focus();
    });

    document.querySelector("#lesson-ask-selection-button")?.addEventListener("click", () => {
      const selectedCode = getSelectedCode(editor);
      if (!selectedCode) return;

      sendCodeAiMessage(`请解释这段 ${getCodeEditorLanguage().toUpperCase()} 代码，并指出可以改进的地方：\n\n\`\`\`${getCodeEditorLanguage()}\n${selectedCode}\n\`\`\``);
    });

    document.querySelector("#lesson-code-ai-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!aiInput) return;

      const text = aiInput.value.trim();
      if (!text) return;

      aiInput.value = "";
      sendCodeAiMessage(text);
    });

    document.querySelector(".code-editor-tabs")?.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-code-tab]");
      if (!tab) return;

      state.splitCodeDraft[state.activeCodeTab] = getCodeEditorValue(editor);
      state.activeCodeTab = tab.dataset.codeTab;

      document.querySelectorAll("[data-code-tab]").forEach((button) => {
        const active = button.dataset.codeTab === state.activeCodeTab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });

      codeEditor?.setLanguage(getCodeEditorLanguage());
      syncEditorValue();
      refreshSelectionTools();
      codeEditor ? codeEditor.focus() : editor.focus();
    });

    document.querySelector("#lesson-run-code-button").addEventListener("click", () => {
      const editorMode = getDraftEditorMode();
      let codeRunDetails = {
        editor_mode: editorMode,
        run_target: "ai_panel"
      };

      if (isSplitWebActivity()) {
        state.splitCodeDraft[state.activeCodeTab] = getCodeEditorValue(editor);
        codeRunDetails = {
          ...codeRunDetails,
          integrated_code: "",
          html_code: state.splitCodeDraft.html,
          css_code: state.splitCodeDraft.css,
          js_code: state.splitCodeDraft.js
        };
      } else {
        state.codeDraft = getCodeEditorValue(editor);
        codeRunDetails = {
          ...codeRunDetails,
          integrated_code: state.codeDraft,
          html_code: "",
          css_code: "",
          js_code: ""
        };
      }

      try {
        const htmlCode = isSplitWebActivity() ? buildSplitWebDocument() : state.codeDraft;
        renderHtmlCode(htmlCode);
      } catch (error) {
        handleCodeRunError(editorMode, error);
        return;
      }

      fireAndForgetLog("code_run", {
        lessonId: state.activeLesson?.id || null,
        details: codeRunDetails
      });

      sendJsonRequest("/api/logs/code", {
        lesson_id: state.activeLesson?.id || null,
        editor_mode: editorMode,
        integrated_code: codeRunDetails.integrated_code,
        html_code: codeRunDetails.html_code,
        css_code: codeRunDetails.css_code,
        js_code: codeRunDetails.js_code
      }).catch(() => {});

      renderFeedback(["小游戏界面已更新。选中代码片段后，可以在右侧向 AI 导师提问。"]);
    });

    document.querySelector("#lesson-save-code-button").addEventListener("click", () => {
      saveCodeLastDraft(editor);
    });

    document.querySelector("#lesson-reset-code-button").addEventListener("click", () => {
      state.codeDraft = activity.starter_code || "";
      state.splitCodeDraft = {
        html: activity.starter_html || "",
        css: activity.starter_css || "",
        js: activity.starter_js || ""
      };
      syncEditorValue();
      markCodeDirty();
      renderHtmlCode(isSplitWebActivity() ? buildSplitWebDocument() : state.codeDraft);
      renderFeedback(["代码已重置，小游戏界面已同步。"]);
    });

    mountCodeEditor(editor, {
      value: isSplitWebActivity() ? state.splitCodeDraft[state.activeCodeTab] : state.codeDraft,
      language: getCodeEditorLanguage(),
      onChange(value) {
        if (isSplitWebActivity()) {
          state.splitCodeDraft[state.activeCodeTab] = value;
          markCodeDirty();
          updateCodeInspector(buildSplitWebDocument());
          return;
        }

        state.codeDraft = value;
        markCodeDirty();
        updateCodeInspector(state.codeDraft);
      }
    })
      .then((mountedEditor) => {
        if (!mountedEditor) return;
        if (!document.body.contains(editor)) {
          mountedEditor.destroy();
          return;
        }

        codeEditor = mountedEditor;
        refreshSelectionTools();
      })
      .catch((error) => {
        console.warn("CodeMirror failed to initialize; using textarea fallback.", error);
        editor.classList.remove("code-editor-fallback");
        editor.removeAttribute("aria-hidden");
        editor.removeAttribute("tabindex");
      });

    renderHtmlCode(isSplitWebActivity() ? buildSplitWebDocument() : state.codeDraft);
    renderCodeAiMessages();
  }

  return {
    confirmLeaveWithUnsavedCode,
    destroyCodeEditor,
    hasUnsavedCodeChanges,
    loadCodeLastDraft,
    renderCodeActivity
  };
}

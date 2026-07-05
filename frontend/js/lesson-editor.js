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

  function destroyCodeEditor() {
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

  function runHtmlCode(htmlCode) {
    const blob = new Blob([htmlCode], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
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
      activity.instructions || "编辑代码，点击运行后在新窗口查看结果。";

    const editorSlot = fragment.querySelector('[data-lesson-code="editor-slot"]');
    if (editorSlot) {
      editorSlot.innerHTML = isSplitWebActivity()
        ? renderCodeTabs()
        : '<textarea id="lesson-code-editor" class="lesson-code-editor" spellcheck="false"></textarea>';
    }

    panel.replaceChildren(fragment);

    const editor = document.querySelector("#lesson-code-editor");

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
        return;
      }

      state.codeDraft = editor.value;
      markCodeDirty();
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
      codeEditor ? codeEditor.focus() : editor.focus();
    });

    document.querySelector("#lesson-run-code-button").addEventListener("click", () => {
      const editorMode = getDraftEditorMode();
      let codeRunDetails = {
        editor_mode: editorMode,
        run_target: "new_window"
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
        runHtmlCode(htmlCode);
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

      renderFeedback(["代码已在新窗口运行。"]);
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
      renderFeedback(["代码已重置为本关初始版本。"]);
    });

    mountCodeEditor(editor, {
      value: isSplitWebActivity() ? state.splitCodeDraft[state.activeCodeTab] : state.codeDraft,
      language: getCodeEditorLanguage(),
      onChange(value) {
        if (isSplitWebActivity()) {
          state.splitCodeDraft[state.activeCodeTab] = value;
          markCodeDirty();
          return;
        }

        state.codeDraft = value;
        markCodeDirty();
      }
    })
      .then((mountedEditor) => {
        if (!mountedEditor) return;
        if (!document.body.contains(editor)) {
          mountedEditor.destroy();
          return;
        }

        codeEditor = mountedEditor;
      })
      .catch((error) => {
        console.warn("CodeMirror failed to initialize; using textarea fallback.", error);
        editor.classList.remove("code-editor-fallback");
        editor.removeAttribute("aria-hidden");
        editor.removeAttribute("tabindex");
      });
  }

  return {
    confirmLeaveWithUnsavedCode,
    destroyCodeEditor,
    hasUnsavedCodeChanges,
    loadCodeLastDraft,
    renderCodeActivity
  };
}

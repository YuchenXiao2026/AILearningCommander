let codeMirrorModules = null;

async function loadCodeMirrorModules() {
  if (codeMirrorModules) return codeMirrorModules;

  codeMirrorModules = await import("../third-party/codemirror/codemirror.bundle.js");
  return codeMirrorModules;
}

function getLanguageExtension(modules, language) {
  if (language === "css") return modules.css();
  if (language === "js" || language === "javascript") return modules.javascript();
  return modules.html();
}

export async function mountCodeEditor(textarea, options = {}) {
  if (!textarea) return null;

  const modules = await loadCodeMirrorModules();
  const language = new modules.Compartment();
  const host = document.createElement("div");
  host.className = "lesson-codemirror";
  textarea.classList.add("code-editor-fallback");
  textarea.setAttribute("aria-hidden", "true");
  textarea.tabIndex = -1;
  textarea.after(host);

  const view = new modules.EditorView({
    parent: host,
    state: modules.EditorState.create({
      doc: options.value || "",
      extensions: [
        modules.lineNumbers(),
        modules.foldGutter(),
        modules.highlightActiveLineGutter(),
        modules.history(),
        modules.rectangularSelection(),
        modules.crosshairCursor(),
        modules.highlightActiveLine(),
        modules.indentOnInput(),
        modules.bracketMatching(),
        modules.closeBrackets(),
        modules.autocompletion(),
        modules.syntaxHighlighting(modules.defaultHighlightStyle, { fallback: true }),
        modules.keymap.of([
          modules.indentWithTab,
          ...modules.defaultKeymap,
          ...modules.historyKeymap
        ]),
        language.of(getLanguageExtension(modules, options.language)),
        modules.EditorView.lineWrapping,
        modules.EditorView.updateListener.of((update) => {
          if (!update.docChanged) return;
          const value = update.state.doc.toString();
          textarea.value = value;
          options.onChange?.(value);
        })
      ]
    })
  });

  textarea.value = options.value || "";

  return {
    destroy() {
      view.destroy();
      host.remove();
      textarea.classList.remove("code-editor-fallback");
      textarea.removeAttribute("aria-hidden");
      textarea.removeAttribute("tabindex");
    },
    focus() {
      view.focus();
    },
    getValue() {
      return view.state.doc.toString();
    },
    getSelectedText() {
      const range = view.state.selection.main;
      if (range.empty) return "";
      return view.state.doc.sliceString(range.from, range.to);
    },
    insertText(text) {
      const range = view.state.selection.main;
      view.dispatch({
        changes: {
          from: range.from,
          to: range.to,
          insert: text || ""
        },
        selection: {
          anchor: range.from + String(text || "").length
        }
      });
      textarea.value = view.state.doc.toString();
      options.onChange?.(textarea.value);
      view.focus();
    },
    setLanguage(nextLanguage) {
      view.dispatch({
        effects: language.reconfigure(getLanguageExtension(modules, nextLanguage))
      });
    },
    setValue(value) {
      const nextValue = value || "";
      view.dispatch({
        changes: {
          from: 0,
          to: view.state.doc.length,
          insert: nextValue
        }
      });
      textarea.value = nextValue;
    }
  };
}

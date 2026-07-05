import { sendJsonRequest } from "./api.js";
import { escapeHtml } from "./dom.js";

export function createLessonChat(state) {
  function renderInlineMarkdown(value) {
    return escapeHtml(value)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/__([^_]+)__/g, "<strong>$1</strong>");
  }

  function renderMarkdownBlocks(value) {
    const lines = String(value ?? "").split(/\r?\n/);
    const html = [];
    let listItems = [];
    let inCodeBlock = false;
    let codeLines = [];

    function flushList() {
      if (!listItems.length) return;
      html.push(`<ul>${listItems.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join("")}</ul>`);
      listItems = [];
    }

    function flushCodeBlock() {
      if (!inCodeBlock) return;
      html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      inCodeBlock = false;
      codeLines = [];
    }

    lines.forEach((line) => {
      if (line.trim().startsWith("```")) {
        if (inCodeBlock) {
          flushCodeBlock();
        } else {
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

      const listMatch = line.match(/^\s*[-*]\s+(.+)$/);
      if (listMatch) {
        listItems.push(listMatch[1]);
        return;
      }

      flushList();

      if (!line.trim()) return;

      const headingMatch = line.match(/^\s*(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        html.push(`<h${level}>${renderInlineMarkdown(headingMatch[2])}</h${level}>`);
        return;
      }

      html.push(`<p>${renderInlineMarkdown(line)}</p>`);
    });

    flushCodeBlock();
    flushList();

    return html.join("");
  }

  function renderChatMessageContent(message) {
    if (message.role === "assistant" || message.role === "system") {
      return renderMarkdownBlocks(message.content);
    }

    return escapeHtml(message.content).replace(/\r?\n/g, "<br>");
  }

  function renderChat() {
    const chat = document.querySelector("#lesson-chat-messages");
    if (!chat) return;

    chat.innerHTML = state.chatMessages
      .map((message) => `
        <div class="lesson-chat-message ${message.role}">
          ${renderChatMessageContent(message)}
        </div>
      `)
      .join("");
    chat.scrollTop = chat.scrollHeight;
  }

  function getLessonChatContext() {
    if (!state.activeLesson) return null;

    return {
      id: state.activeLesson.id,
      title: state.activeLesson.title,
      zone: state.activeLesson.zone,
      skill: state.activeLesson.skill,
      difficulty: state.activeLesson.difficulty,
      objective: state.activeLesson.objective,
      activeTab: state.activeTab
    };
  }

  async function requestAiReply() {
    const result = await sendJsonRequest("/api/ai/chat", {
      lesson: getLessonChatContext(),
      messages: state.chatMessages.slice(-20)
    });

    return result.data.reply;
  }

  return {
    renderChat,
    requestAiReply
  };
}

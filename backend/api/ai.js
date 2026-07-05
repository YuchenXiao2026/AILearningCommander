const express = require("express");
const { appendAiInteraction, appendLearningLog } = require("../database");
const { requirePermission } = require("./auth-middleware");

const router = express.Router();

const DEFAULT_DEEPSEEK_API_BASE = "https://api.deepseek.com";
const DEFAULT_DEEPSEEK_MODEL = "deepseek-chat";
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 8000;

function getDeepSeekConfig() {
  return {
    apiBase: (process.env.DEEPSEEK_API_BASE || DEFAULT_DEEPSEEK_API_BASE).replace(/\/+$/, ""),
    apiKey: process.env.DEEPSEEK_API_KEY,
    model: process.env.DEEPSEEK_MODEL || DEFAULT_DEEPSEEK_MODEL
  };
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages)) {
    return [];
  }

  return messages
    .filter((message) => ["user", "assistant", "system"].includes(message?.role))
    .map((message) => ({
      role: message.role,
      content: String(message.content || "").slice(0, MAX_MESSAGE_LENGTH)
    }))
    .filter((message) => message.content.trim())
    .slice(-MAX_MESSAGES);
}

function buildSystemPrompt(user, lesson) {
  const role = user?.role || "user";
  const lessonTitle = lesson?.title ? ` Current lesson: ${lesson.title}.` : "";
  const lessonSkill = lesson?.skill ? ` Skill: ${lesson.skill}.` : "";

  return [
    "You are the AI assistant inside AI Learning Commander.",
    "Help students, teachers, and admins with HTML, CSS, JavaScript, debugging, lesson planning, and platform operation.",
    "For students, guide with hints and small next steps instead of immediately giving a full final answer.",
    "Use Chinese by default unless the user asks for another language.",
    `Current user role: ${role}.${lessonTitle}${lessonSkill}`
  ].join(" ");
}

async function callDeepSeek({ apiBase, apiKey, model, messages }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(`${apiBase}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.4,
        stream: false
      })
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        result?.error?.message ||
        result?.message ||
        `DeepSeek request failed with status ${response.status}.`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }

    return result?.choices?.[0]?.message?.content?.trim() || "";
  } finally {
    clearTimeout(timeout);
  }
}

router.post("/ai/chat", requirePermission("ai.chat"), async (req, res, next) => {
  const config = getDeepSeekConfig();

  if (!config.apiKey) {
    res.status(503).json({
      success: false,
      message: "AI service is not configured. Please set DEEPSEEK_API_KEY.",
      data: null
    });
    return;
  }

  const messages = normalizeMessages(req.body.messages);

  if (!messages.some((message) => message.role === "user")) {
    res.status(400).json({
      success: false,
      message: "Please send a question for the AI assistant.",
      data: null
    });
    return;
  }

  try {
    const latestUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === "user");
    const requestLogId = await appendLearningLog({
      user_id: req.user.id,
      lesson_id: req.body?.lesson?.id || null,
      action_type: "ai_message_sent",
      details: {
        message_length: latestUserMessage?.content?.length || 0,
        lesson_context: req.body?.lesson?.title || null
      }
    });

    const reply = await callDeepSeek({
      ...config,
      messages: [
        {
          role: "system",
          content: buildSystemPrompt(req.user, req.body.lesson)
        },
        ...messages
      ]
    });

    const responseLogId = await appendLearningLog({
      user_id: req.user.id,
      lesson_id: req.body?.lesson?.id || null,
      action_type: "ai_message_received",
      details: {
        response_length: reply.length,
        model: config.model
      }
    });

    await appendAiInteraction({
      user_id: req.user.id,
      lesson_id: req.body?.lesson?.id || null,
      request_log_id: requestLogId,
      response_log_id: responseLogId,
      provider: "deepseek",
      model: config.model,
      request_text: latestUserMessage?.content || "",
      response_text: reply,
      request_tokens: latestUserMessage?.content?.length || null,
      response_tokens: reply.length || null
    });

    res.json({
      success: true,
      message: "AI reply generated.",
      data: {
        reply,
        model: config.model
      }
    });
  } catch (error) {
    if (error.name === "AbortError") {
      res.status(504).json({
        success: false,
        message: "AI request timed out. Please try again.",
        data: null
      });
      return;
    }

    if (error.status) {
      res.status(502).json({
        success: false,
        message: error.message,
        data: null
      });
      return;
    }

    next(error);
  }
});

module.exports = router;

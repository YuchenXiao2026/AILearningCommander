const { all, get, run } = require("./connection");

function parseJson(value, fallback = {}) {
  if (!value) return fallback;

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function rowsByType(rows) {
  return rows.reduce((groups, row) => {
    if (!groups[row.content_type]) {
      groups[row.content_type] = [];
    }
    groups[row.content_type].push(row);
    return groups;
  }, {});
}

function getBody(groups, type, fallback = "") {
  return groups[type]?.[0]?.content_body || fallback;
}

function getList(groups, type) {
  return (groups[type] || [])
    .sort((left, right) => left.sort_order - right.sort_order)
    .map((row) => row.content_body)
    .filter(Boolean);
}

function normalizeLab(rawLab, lesson) {
  const defaultKeywords = ["用户", "目标", "规则", "输入", "输出", "成功"];
  const keywords = Array.isArray(rawLab.keywords)
    ? rawLab.keywords
    : Array.isArray(rawLab.expected)
      ? rawLab.expected
      : defaultKeywords;

  return {
    ...rawLab,
    type: rawLab.type || "prompt",
    title: rawLab.title || `${lesson.skill} 行动卡`,
    prompt: rawLab.prompt || rawLab.starter || `请帮我完成一个关于“${lesson.skill}”的练习：`,
    tip: rawLab.tip || "完成实验目标，并写出可检查的结果。",
    keywords
  };
}

function normalizeQuiz(rawQuiz) {
  return {
    question: rawQuiz.question || rawQuiz.q || "请选择最合适的答案。",
    options: Array.isArray(rawQuiz.options) ? rawQuiz.options : [],
    answerIndex: Number.isInteger(rawQuiz.answerIndex) ? rawQuiz.answerIndex : rawQuiz.answer || 0
  };
}

function starterHtmlDocument(lesson) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
    <title>${lesson.title}</title>
  </head>
  <body>
    <h1>${lesson.title}</h1>
    <p>从这里开始创作。</p>
  </body>
</html>`;
}

function normalizeActivity(rawActivity, lesson) {
  const activityType = rawActivity.activity_type || rawActivity.type || "preview_card";

  if (activityType === "code_editor") {
    const editorMode = rawActivity.editor_mode || (rawActivity.starter_code ? "single_file" : "split_web");

    return {
      activity_type: "code_editor",
      editor_mode: editorMode,
      language: rawActivity.language || (editorMode === "split_web" ? "web" : "html"),
      run_mode: rawActivity.run_mode || "new_window",
      title: rawActivity.title || (editorMode === "split_web" ? "网页代码实验" : "HTML 代码实验"),
      instructions: rawActivity.instructions || (
        editorMode === "split_web"
          ? "分别编辑 HTML、CSS 和 JS，点击运行后在新窗口查看结果。"
          : "编辑完整 HTML 文件，点击运行后在新窗口查看结果。"
      ),
      starter_code: rawActivity.starter_code || starterHtmlDocument(lesson),
      starter_html: rawActivity.starter_html || `<main>
  <h1>${lesson.title}</h1>
  <p>从这里开始创作。</p>
</main>`,
      starter_css: rawActivity.starter_css || `body {
  font-family: "Microsoft YaHei", Arial, sans-serif;
}`,
      starter_js: rawActivity.starter_js || ""
    };
  }

  return {
    activity_type: "preview_card",
    run_mode: "none",
    title: rawActivity.title || "实验效果",
    instructions: rawActivity.instructions || "当前关卡使用预览卡片展示实验效果。"
  };
}

async function getLessonByLevel(levelId) {
  const lessonRow = await get(
    `
      SELECT *
      FROM lessons
      WHERE lesson_order = ? AND is_active = 1
    `,
    [levelId]
  );

  if (!lessonRow) {
    return null;
  }

  const contentRows = await all(
    `
      SELECT *
      FROM lesson_content
      WHERE lesson_id = ?
      ORDER BY sort_order ASC, lesson_content_id ASC
    `,
    [lessonRow.lesson_id]
  );

  const groups = rowsByType(contentRows);
  const metadata = parseJson(groups.metadata?.[0]?.config_json, {});
  const lesson = {
    id: lessonRow.lesson_order,
    databaseId: lessonRow.lesson_id,
    zone: metadata.zone || "",
    title: lessonRow.lesson_title,
    skill: metadata.skill || lessonRow.lesson_title,
    difficulty: metadata.difficulty || Number(lessonRow.difficulty_level) || lessonRow.difficulty_level || 1,
    xp: metadata.xp || 0,
    story: getBody(groups, "story", lessonRow.lesson_description || ""),
    objective: getBody(groups, "objective", lessonRow.learning_objectives || ""),
    lesson: getList(groups, "lesson_point"),
    caseText: getBody(groups, "case_text"),
    handsOn: getList(groups, "hands_on_step"),
    bridge: getBody(groups, "bridge"),
    lab: parseJson(groups.lab?.[0]?.config_json, {}),
    quiz: parseJson(groups.quiz?.[0]?.config_json, {}),
    reflection: getBody(groups, "reflection"),
    activity: parseJson(groups.activity?.[0]?.config_json, {})
  };

  lesson.lab = normalizeLab(lesson.lab, lesson);
  lesson.quiz = normalizeQuiz(lesson.quiz);
  lesson.activity = normalizeActivity(lesson.activity, lesson);

  return lesson;
}

async function getStudentLessonProgress(studentUserId) {
  const rows = await all(
    `
      SELECT
        l.lesson_order,
        slp.status,
        slp.progress_percent,
        slp.completed_at,
        slp.last_opened_at
      FROM student_lesson_progress slp
      JOIN lessons l ON l.lesson_id = slp.lesson_id
      WHERE slp.user_id = ?
      ORDER BY l.lesson_order
    `,
    [studentUserId]
  );

  const completedLevels = rows
    .filter((row) => row.status === "completed")
    .map((row) => row.lesson_order);
  const completedSet = new Set(completedLevels);
  let highestCompletedLevel = 0;

  while (highestCompletedLevel < 24 && completedSet.has(highestCompletedLevel + 1)) {
    highestCompletedLevel += 1;
  }

  return {
    highestCompletedLevel,
    unlockedLevel: Math.min(24, highestCompletedLevel + 1),
    completedLevels,
    lessons: rows
  };
}

async function completeStudentLesson(studentUserId, levelId) {
  const progress = await getStudentLessonProgress(studentUserId);

  if (levelId > progress.unlockedLevel) {
    throw new Error("This lesson is still locked.");
  }

  const lessonRow = await get(
    "SELECT lesson_id FROM lessons WHERE lesson_order = ? AND is_active = 1",
    [levelId]
  );

  if (!lessonRow) {
    throw new Error("Lesson not found.");
  }

  await run(
    `
      INSERT INTO student_lesson_progress (
        user_id,
        lesson_id,
        status,
        progress_percent,
        started_at,
        completed_at,
        last_opened_at
      )
      VALUES (?, ?, 'completed', 100, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, lesson_id) DO UPDATE SET
        status = 'completed',
        progress_percent = 100,
        completed_at = COALESCE(student_lesson_progress.completed_at, CURRENT_TIMESTAMP),
        last_opened_at = CURRENT_TIMESTAMP
    `,
    [studentUserId, lessonRow.lesson_id]
  );

  return getStudentLessonProgress(studentUserId);
}

module.exports = {
  completeStudentLesson,
  getLessonByLevel,
  getStudentLessonProgress
};

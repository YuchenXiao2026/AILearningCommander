const levelNames = [
  "需求表达",
  "任务分解",
  "模式识别",
  "抽象建模",
  "算法步骤",
  "变量命名",
  "如果就打开",
  "循环节奏",
  "函数职责",
  "数据组织",
  "事件信号",
  "状态流转",
  "页面结构",
  "样式系统",
  "交互反馈",
  "先画再造",
  "HTML 骨架",
  "CSS 皮肤",
  "JS 机关",
  "调试修复",
  "任务看板",
  "AI 协作",
  "发布检查",
  "学习助手"
];

function starterParts(title) {
  return {
    starter_html: `<main class="app">
  <h1>${title}</h1>
  <p>从这里开始创作。</p>
  <button id="actionButton">点我</button>
  <p id="result"></p>
</main>`,
    starter_css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: "Microsoft YaHei", Arial, sans-serif;
  background: #102f32;
  color: #fff3bd;
}

.app {
  padding: 24px;
  border: 4px solid #071212;
  background: #16484b;
  box-shadow: 8px 8px 0 #071212;
}`,
    starter_js: `const button = document.querySelector("#actionButton");
const result = document.querySelector("#result");

button.addEventListener("click", () => {
  result.textContent = "JavaScript 已经让页面动起来了。";
});`
  };
}

const fallbackLessons = levelNames.map((skill, index) => {
  const id = index + 1;
  const difficulty = Math.min(5, Math.floor(index / 5) + 1);
  const title = `${id}. ${id === 1 ? "星火召集：把想法说清" : skill}`;

  return {
    id,
    zone: id <= 6 ? "指挥官入营" : id <= 12 ? "逻辑机关基地" : id <= 18 ? "工程修复站" : "作品远征线",
    title,
    skill,
    difficulty,
    xp: 90 + difficulty * 25,
    story: `这一关会训练“${skill}”。当前页面会优先从后端读取正式课程内容。`,
    objective: `完成一个围绕“${skill}”的小练习，并整理出可检查的结果。`,
    lesson: [
      "阅读任务目标，确认要解决的问题。",
      "把目标拆成可以检查的小步骤。",
      "完成后记录结果和下一步改进。"
    ],
    caseText: `案例：围绕“${skill}”写一张行动卡，包含目标、输入、检查方式和完成标准。`,
    handsOn: ["阅读任务目标", "完成一个小实验", "通过测验并写下反思"],
    bridge: "通关后，下一张训练地图会继续解锁。",
    lab: {
      type: "prompt",
      title: `${skill} 行动卡`,
      prompt: `请帮我完成一个关于“${skill}”的练习：`,
      tip: "写出用户、目标、规则、输入、输出、成功标准中的至少 4 项。",
      keywords: ["用户", "目标", "规则", "输入", "输出", "成功"]
    },
    quiz: {
      question: `学习“${skill}”时，最重要的是：`,
      options: [
        "目标清楚，并且结果可以检查",
        "界面颜色越多越好",
        "一次完成所有功能，不需要拆分"
      ],
      answerIndex: 0
    },
    reflection: `写下你如何把“${skill}”用到自己的作品里。`,
    activity: id <= 6
      ? {
          activity_type: "preview_card",
          run_mode: "none",
          title: "实验效果",
          instructions: "当前关卡使用预览卡片展示实验效果。"
        }
      : {
          activity_type: "code_editor",
          editor_mode: "split_web",
          language: "web",
          run_mode: "new_window",
          title: "网页代码实验",
          instructions: "分别编辑 HTML、CSS 和 JS，点击运行后在右侧实时预览结果。",
          ...starterParts(title)
        }
  };
});

export async function loadLesson(levelId) {
  try {
    const response = await fetch(`/api/lessons/${Number(levelId)}`, {
      credentials: "same-origin"
    });

    if (response.ok) {
      const result = await response.json();
      if (result?.success && result.data?.lesson) {
        return result.data.lesson;
      }
    }
  } catch {
    // Keep the lesson page usable when the API is unavailable during local work.
  }

  return fallbackLessons.find((lesson) => lesson.id === Number(levelId)) || fallbackLessons[0];
}

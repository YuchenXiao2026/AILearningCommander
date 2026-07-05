# UI 设计规范 · 古卷学院（Codex Arcanum）

> 版本：v0.2（视觉方向已锁定 · P1 实现中）
> 参考基准：用户提供的「AI 魔法师 / Academy of AI Wizards」关键艺术图（暗色魔法图书馆 + 鎏金圣光）
> 维护方式：活文档。每定一件事更新一节；实现阶段以本文档为唯一事实来源。
> 页面级美术资产补充：`docs/art-production/ai-wizard-ui-pages.md`（入口、探索、任务工作区、角色故事、奖励弹窗、16 关叙事与生图 prompt）。

---

## 0. 文档说明

本文档规划 AI Learning Commander 前端的整套游戏化 UI：视觉世界观、设计令牌、组件库、**图片资产清单与生成提示词**、页面级设计、技术落地、里程碑。

约定：
- **矢量/几何图形**（功能图标、边框、进度条、装饰）由代码（SVG/CSS）直接实现。
- **栅格插画**（角色、场景、精细道具）由外部 AI 出图（DALL·E / Gemini Nano Banana），本文档给出**位置、尺寸、文件名、英文提示词**。
- 出图前一律用**代码占位**（占位槽标注文件名与尺寸），开发不被阻塞，后期直接替换文件即可。

---

## 1. 设计目标与受众

- **受众**：K-12（以中学生为主）学生 + 教师 + 管理员。
- **核心体验**：把"学 AI / 编程"包装成**在一座鎏金魔法学院里研习新魔法**的旅程。
- **情绪关键词**：庄严又温暖、神秘、向往、"我被选中进入学院"、成就感。
- **约束**：纯 HTML/CSS/JS，无框架无构建；不改后端契约；逐页迁移、可回滚。

---

## 2. 视觉世界观：鎏金学院（基于参考图重定）

**一句话设定**：一座沐浴在金色圣光中的古老魔法图书馆——高耸书墙、玻璃穹罩中的发光法器、漂浮的金色尘埃——学生在这里研习一种叫「AI」的新魔法。

**与 v0.1 的关键差异**：从"羊皮纸暖调平涂"升级为**"暗色殿堂 + 鎏金圣光"**（dark academia + radiant gold）。底色是深咖近黑的古木殿堂，光是从高窗洒下的金色神迹光柱，一切强调都用**鎏金渐变**表达。

**世界观支柱**
- **底**：深咖/乌木色殿堂（近黑的暖褐），营造沉浸和高级感。
- **光**：金色圣光光柱、烛光、漂浮金尘（sparkles）、轻微棱镜彩虹光斑（lens flare，克制使用）。
- **金**：鎏金渐变（白金→香槟金→古铜金）用于标题、主按钮、重要边框——参考图中标题字的质感。
- **器**：玻璃穹罩中的发光法器/全息卷轴 = "AI 能量"的视觉载体（AI 面板、智灵的家）。
- **纸**：羊皮纸保留，但**只用于内容承载面**（课程正文、地图、表格），在暗殿堂中像一卷被灯光照亮的摊开古卷——保证 K-12 长文阅读的可读性。

**要做 / 不要做**

| 要做 | 不要做 |
|---|---|
| 深色殿堂底 + 鎏金渐变点睛 | 大面积纯黑冷灰（要暖黑） |
| 金色光柱、漂浮金尘、柔和辉光 | 霓虹、赛博蓝紫、硬边光效 |
| 玻璃穹罩/发光法器承载"AI 感" | 电路板、机器人等直白科技符号 |
| 内容区用羊皮纸保证可读性 | 在深底上排长篇正文 |
| 衬线字体、雕刻感标题 | 圆体/卡通体、现代无衬线为主 |

---

## 3. 叙事重塑（✅ 已确认：整套采用）

纯文案层（i18n 词条），不改数据库字段。

| 现有概念 | 学院术语 | 界面呈现 |
|---|---|---|
| 平台名 | **AI 魔法师学院**（Academy of AI Wizards） | 登录页主标题（鎏金字） |
| 课程 lesson | **古卷 / 卷轴**（Scroll） | 每关是一卷待研习的卷轴 |
| 16 关地图 | **学院大地图**（The Great Map） | 羊皮纸手绘地图 |
| XP 经验 | **学识**（Lore）——**界面不出现任何文字标签**，只用「墨滴图标 + 数字 + 进度条」表达 | ✅ 已确认去掉 XP 字样 |
| 连击 streak | **灯火** | 烛火图标 + 数字 |
| AI 导师 | **智灵**（The Oracle） | 玻璃穹罩中的发光精灵 |
| 代码编辑器 | **符文台**（Rune Bench） | 书写"符文"（代码） |
| 运行代码 | **施法**（Cast） | 运行 = 施放法术看效果 |
| 徽章 badge | **蜡封徽记**（Wax Seal） | 完成关卡盖蜡封 |
| 班级 class | **学堂**（Hall） | 教师主持的学堂 |
| 模块总结关 | **试炼**（Trial） | 每卷第 4 关，特殊节点样式 |

---

## 4. 课程结构：16 关 · 四卷四阶（✅ 已确认）

> 原 24 关调整为 **16 关 = 4 个板块（卷）× 4 关**。
> 每卷内部：**第 1~3 关循序渐进，第 4 关为总结关（试炼）**。

```
卷一 ██■   卷二 ██■   卷三 ██■   卷四 ██■
1 2 3 [4]  5 6 7 [8]  9 10 11 [12]  13 14 15 [16]
              [n] = 试炼关（总结关，特殊节点）
```

- **地图布局**：羊皮纸大地图分 4 个区域（每卷一个地貌区域），路径 S 形蜿蜒穿过 4×4 共 16 个地标节点；每卷末尾的试炼关是**更大的门型节点**（试炼之门），带鎏金双环 + 强辉光。
- **解锁规则**：沿用现有顺序解锁逻辑（前一关完成解锁下一关）；试炼关通过后点亮整卷的"卷徽"。
- **各卷主题命名**（占位，课程内容由你最终定）：卷一·思维基石 / 卷二·符文入门 / 卷三·机关运转 / 卷四·AI 协作。
- ⚠️ **后端协调事项**：数据库 `lessons` 表现有 24 条课程数据，需要一次内容重排/迁移到 16 关（脚本迁移，另行规划，不在 UI 范围内）。前端渲染将做成**关卡数量无关**（由 API 返回的关卡列表驱动），这样内容迁移不阻塞 UI。

---

## 5. 设计令牌（✅ v0.2 · 基于参考图重定）

文件：`frontend/css/tokens.css`（已实现）。

### 5.1 颜色

```css
/* 殿堂暗底（页面/面板的深色基调，暖黑） */
--hall-950: #0b0704;  --hall-900: #150e08;  --hall-800: #1f150c;
--hall-700: #2a1d11;  --hall-600: #382818;

/* 鎏金（标题/主按钮/重要边框） */
--gold-100: #fdf6dd;  --gold-200: #f8e7b4;  --gold-300: #f0d489;
--gold-400: #e3ba5e;  --gold-500: #c99a3f;  --gold-600: #a87a2a;  --gold-700: #7d5a1e;
--grad-gilded: linear-gradient(180deg,#fff7dd 0%,#f4dd9b 42%,#caa04d 72%,#96712c 100%);

/* 暗底文字 */
--text-hi: #f7ecd2;  --text-mid: #d9c092;  --text-low: #a58a5f;  --text-faint: #7a6547;

/* 羊皮纸（内容承载面：课程正文/地图/表格） */
--paper-100: #f2e7c9;  --paper-200: #e8d7ae;  --paper-300: #d9c28f;  --paper-400: #c3a76f;

/* 纸上墨色 */
--ink-900: #2a1c0f;  --ink-700: #46311d;  --ink-500: #6a4f30;  --ink-300: #8d7350;

/* 蜡封红（危险操作/蜡封徽记底） */
--seal-600: #6d1a17;  --seal-500: #8f2320;  --seal-400: #b03a30;

/* 语义 */
--herb-500: #9dbb62;（成功·暗底）  --herb-700: #66823a;（成功·纸面）  --amber-500: #e0a13a;（警示）

/* 以太辉光（AI/魔法能量——参考图中玻璃穹罩的暖白金光） */
--aether-core: #ffefc4;  --aether-glow: rgba(255,226,156,.55);  --candle-soft: rgba(255,206,118,.32);
```

**用色规则**
- 主 CTA（登录、施法、完成）= **鎏金按钮**（gilded 渐变 + 深墨字）。
- 次要操作 = 暗木底 + 金描边。危险操作 = 蜡封红。
- "AI 在场"（智灵、能量条、可交互高亮）= 以太暖白金辉光，**不用冷色**（与参考图一致）。
- 棱镜彩虹光斑仅用于"魔法时刻"（升级/通关庆祝），平时不出现。

### 5.2 主题（body[data-theme]，沿用现有机制）

| 主题 | 叙事 | 变化 |
|---|---|---|
| `day` | 日光大殿 | 殿堂底提亮一档、光柱更白 |
| `dusk`（默认） | 鎏金黄昏 | 参考图基准 |
| `night` | 星夜档案馆 | 底更深、金尘与辉光更亮 |

### 5.3 字体

```css
--font-display: "Cinzel","Noto Serif SC",serif;      /* 标题：罗马雕刻感（配参考图鎏金字） */
--font-body:    "Noto Serif SC","Songti SC",serif;   /* 正文：思源宋体 */
--font-script:  "Ma Shan Zheng",cursive;             /* 手写批注/漂浮文本 */
--font-mono:    "JetBrains Mono",ui-monospace,monospace; /* 符文台代码 */
```
均为可自托管的开源字体（Google Fonts / 思源）。

### 5.4 间距 / 圆角 / 阴影 / 动效

```css
--space-1~8: 4/8/12/16/24/32/48px
--radius-sm: 4px; --radius-md: 8px; --radius-lg: 14px;
--elev-1: 0 2px 6px rgba(0,0,0,.45);  --elev-2: 0 8px 24px rgba(0,0,0,.55);
--glow-candle: 0 0 24px var(--candle-soft);  --glow-aether: 0 0 18px var(--aether-glow);
--line-gold: 1px solid rgba(201,154,63,.45);
--motion-fast/base/slow: 120/220/420ms;  --ease-soft: cubic-bezier(.22,.61,.36,1);
```

**招牌动效**：金尘漂浮（全局粒子）、鎏金字微光扫过（shimmer）、卷轴展开（弹窗）、蜡封压印（完成）、以太呼吸辉光（AI 在场）、路径墨线生长（解锁）。

---

## 6. 图片资产清单与生成提示词 ★（v0.2 更新）

### 6.0 风格圣经（所有提示词统一前缀）

```
STYLE (paste before every asset prompt):
"Opulent dark-academia magical library concept art. Deep espresso-brown and
near-black warm woods, radiant golden god-rays streaming from tall arched windows,
floating golden dust sparkles, gilded ornaments and champagne-gold accents,
glass display domes containing softly glowing arcane devices, warm candlelight,
subtle prismatic lens flare used sparingly. Painterly, cinematic, storybook-luxury
quality. No modern elements, no neon, no cyberpunk, no photorealistic people,
no visible text or letters."
```

**输出规范**
- 角色/图标/徽记：**透明背景 PNG**，提示词尾加 `transparent background, centered, generous padding`。
- 场景大图：按目标比例出图（16:9 为主）。
- **一致性技巧**（Nano Banana 强项）：先生成角色定妆图，之后每次上传作参考图并说 `same character, same style, new pose/expression`。

### 6.1 目录结构

```
frontend/assets/
├── images/
│   ├── characters/   # 立绘（透明 PNG）
│   ├── backgrounds/  # 场景大图
│   ├── icons/        # 关卡地标/道具/徽记（栅格）
│   └── frames/       # 需栅格质感的边框（可选兜底）
├── icons/            # 功能性 SVG 图标（代码实现，不出图）
└── textures/         # 平铺纹理
```

### 6.2 必跑清单（按优先级排序）

> **P = 优先级**（P1 最先跑）。每张图注明放在哪、多大、叫什么。

| # | P | 资产 | 位置 | 尺寸/格式 | 文件名 |
|---|---|---|---|---|---|
| B1 | P1 | **登录页背景·鎏金大殿**（即参考图同款场景，不带文字） | `#auth-screen` 全屏底图 | 2560×1440 JPG（16:9） | `backgrounds/auth-hall.jpg` |
| B2 | P1 | **大地图羊皮纸**（4 区域 + S 形路径底图） | 地图屏 `.hero-board` 底 | 2560×1600 JPG | `backgrounds/great-map.jpg` |
| A1 | P1 | **智灵**（AI 导师）×3 表情 | AI 对话头像/奖励弹窗 | 1024×1024 PNG 透明 ×3 | `characters/oracle-{idle,happy,think}.png` |
| C1 | P2 | **4 种卷区地标节点**（每卷一种地貌图标） | 地图 16 节点中的普通关 | 512×512 PNG 透明 ×4 | `icons/node-{vol1,vol2,vol3,vol4}.png` |
| C4 | P2 | **试炼之门**（总结关专属节点） | 每卷第 4 关节点 | 640×640 PNG 透明 | `icons/node-trial-gate.png` |
| C2 | P2 | **蜡封徽记** 铜/银/金三阶 | 完成徽章/成就 | 512×512 PNG 透明 ×3 | `icons/seal-{bronze,silver,gold}.png` |
| A2 | P3 | **学徒魔法师**（玩家形象） | 登录页/地图起点 | 1024×1536 PNG 透明 | `characters/apprentice.png` |
| C3 | P3 | **道具图标包**（卷轴/羽笔/墨瓶/钥匙/符文石/油灯/书） | 奖励/HUD | 256×256 PNG 透明 ×7 | `icons/item-*.png` |
| D0 | P3 | **玻璃穹罩法器**（AI 面板顶饰，参考图同款） | 智灵面板头部 | 800×800 PNG 透明 | `icons/dome-orb.png` |
| B3 | P4 | 课程页背景·书房案头（低对比） | 课程屏底纹 | 2560×1440 JPG | `backgrounds/lesson-desk.jpg` |
| T1 | P4 | 羊皮纸平铺纹理 | 全局纸面叠加 | 1024×1024 可平铺 | `textures/paper-grain.png` |

### 6.3 各资产提示词（接在 6.0 STYLE 前缀之后）

**B1 · 登录页背景（对标参考图）**
```
A grand magical academy library hall: towering bookshelves, a huge arched window
pouring golden god-rays, floating dust sparkles, glass display domes with glowing
arcane devices on desks at both sides, a wide staircase in the far center;
empty central foreground kept clear for a UI login panel; wide 16:9 establishing shot.
```

**B2 · 大地图羊皮纸**
```
An antique hand-drawn map on aged parchment lit by warm candlelight, divided into
four distinct regions (a scholars' valley, a rune forest, a clockwork citadel,
a floating arcane spire), a winding dotted path crossing all four regions in an
S shape with sixteen small landmark spots, compass rose, gold-leaf border flourishes;
top-down cartography style, warm sepia with soft golden glows, no text labels.
```

**A1 · 智灵（三张，同一角色）**
```
A small friendly floating spirit-owl familiar made of glowing golden light and old
paper, tiny scholar's robe, holding a quill; body wrapped in soft champagne-gold
aura like a creature living inside a glass display dome; wise, warm, approachable;
three-quarter view floating pose. Transparent background, centered, generous padding.
```
表情变体：`…, warm happy smile, eyes bright` / `…, curious thinking pose, wing tip to chin`。

**C1 · 卷区地标 ×4**（模板，替换 [LANDMARK]）
```
A hand-drawn map landmark icon: [LANDMARK], warm gold-and-sepia palette with a
softly glowing window light; storybook cartography icon. Transparent background, centered.
[卷一] a small stone scholar's tower with books
[卷二] an ancient rune-carved tree with hanging lanterns
[卷三] a brass clockwork gate-tower with gears
[卷四] a floating crystal spire with golden light rings
```

**C4 · 试炼之门**
```
An ornate golden trial gate on a map: a grand arched doorway with two pillars,
carved runes glowing warm gold, small flames on both sides; slightly larger and
more majestic than a regular landmark. Transparent background, centered.
```

**C2 · 蜡封徽记 ×3**
```
A round wax seal medallion embossed with an arcane rune, on a short ribbon;
[bronze wax with copper rim / silver wax with pale rim / crimson wax with gold rim],
slightly glossy, hand-drawn illustration. Transparent background, centered.
```

**A2 · 学徒魔法师**
```
A young apprentice wizard-scholar (gender-neutral, K-12 friendly) in a deep-brown
academy cloak with gold trim, leather satchel, holding a rolled parchment map and
a small glowing golden rune-stone; curious brave expression; full-body standing
three-quarter pose, storybook illustration. Transparent background, centered.
```

**C3 · 道具图标**（模板）：`A single hand-drawn [scroll / quill / ink bottle / ornate key / rune-stone / oil lamp / leather tome] icon, warm gold-and-sepia, subtle golden glow. Transparent background, centered.`

**D0 · 玻璃穹罩法器**
```
A glass display dome (bell jar) on a dark wooden base with brass fittings,
containing a floating glowing golden arcane orb with delicate light rings and
tiny sparkles; front view. Transparent background, centered.
```

**T1 · 纸纹**：`A seamless tileable aged parchment paper texture, warm beige, subtle fibers and faint stains, flat scan, no objects; must tile seamlessly.`

### 6.4 代码占位规则（已在组件库实现）

- 每个图片槽在代码中是带 `data-img-slot="文件名"` 的容器：金色虚线框 + 槽内标注文件名和尺寸。
- 真图放入 `frontend/assets/` 对应路径后，改一处 CSS 变量（`tokens.css` 中的 `--img-*` 映射）即可全局生效。

---

## 7. 组件库清单（游戏化 UI 库）

目录：`frontend/css/ui/`（类名前缀 `ui-`，kebab-case）。JS 助手放 `frontend/js/ui/`。

| 组件 | 类名 | 状态 | 实现 | 图片槽 |
|---|---|---|---|---|
| 鎏金主按钮 | `ui-btn--gilded` | hover/active/disabled/loading | ✅ CSS | — |
| 暗木次按钮 | `ui-btn--wood` | 同上 | ✅ CSS | — |
| 蜡封危险按钮 | `ui-btn--seal` | 同上 | ✅ CSS | — |
| 殿堂面板 | `ui-panel` | 默认/带标题 | ✅ CSS | — |
| 羊皮纸卡片 | `ui-card--parchment` | 默认/稀有辉光 | ✅ CSS | D1 兜底 |
| 蜡封徽记 | `ui-seal` | locked + 铜/银/金 | ✅ CSS（真图 C2 可替换） | C2 |
| 学识进度条 | `ui-meter` | 鎏金填充 + 流光 | ✅ CSS | — |
| 灯火连击条 | `ui-meter--candle` | 暖焰填充 | ✅ CSS | — |
| HUD 状态组 | `ui-hud` | 墨滴+数字 / 烛火+数字（**无文字标签**） | ✅ CSS+SVG | 可嵌 C3 |
| 关卡节点 | `ui-node` | locked/active/done + **trial 试炼** | ✅ CSS（地标 C1 可替换） | C1/C4 |
| 输入框 | `ui-input--dark` / `--paper` | focus/error/disabled | ✅ CSS | — |
| 等级/身份片 | `ui-chip` | 角色/等级 | ✅ CSS | — |
| 弹窗（展卷） | `ui-modal` | open/close | P2 | — |
| Toast/奖励飘字 | `ui-toast` `ui-reward` | +学识飘字 | P4 | — |
| 智灵挂件 | `ui-mascot` | idle/happy/think | P2（图片槽） | A1 |
| 加载（余烬环） | `ui-loader` | — | ✅ CSS | — |

**招牌交互**
- 鎏金按钮 hover：微亮 + 烛光辉光；按下：下压 1px + 光脉冲。
- 关卡解锁：路径墨线生长至下一地标 + 金尘扬起。
- 通关：升起「墨滴 +10」鎏金飘字，盖下一枚蜡封（压印动画）。
- 试炼通过：整卷卷徽点亮 + 一次克制的棱镜光斑。
- 智灵：以太呼吸辉光，回复消息时轻浮动。

**交付形态**：`frontend/ui-gallery.html` 组件画廊页（零依赖 Storybook），访问 `http://localhost:3000/ui-gallery.html`。

---

## 8. 页面级设计（逐屏）

- **登录/注册**：B1 鎏金大殿全屏底图 + 暗殿堂登录面板（金描边、居中偏下，正对参考图的"空白处"），主标题用鎏金渐变字（display 字体），下方一行 script 字体引导语；智灵 A1 悬浮面板一角。
- **大地图（quest-map）**：B2 羊皮纸地图为底，**4×4 = 16 节点**沿 S 路径分布，每卷一个地貌区域；试炼关用试炼之门大节点；顶部 `ui-hud`（墨滴+数字、烛火+数字、进度条，无文字标签）；左侧卷章导航（卷一~卷四折叠组）。
- **课程页（lesson）**：三栏——左"古卷"（羊皮纸卡片承载简报/实验/测验/反思）、中"符文台"（暗底代码编辑器 + 施法按钮 + 预览）、右"智灵"（玻璃穹罩顶饰 D0 + 对话气泡，以太辉光）。
- **学生班级**：学堂卡片（殿堂面板），蜡封码输入加入学堂。
- **教师班级 / 管理端**：同套令牌，信息密度高的表格区用羊皮纸面保证可读性，弱化插画。

---

## 9. 技术落地方案

**CSS 分层与加载顺序**（实际落地）
```
tokens.css → base.css → ui/index.css → pages/*.css
```
清晰的独立文件夹分类：
```
frontend/css/
├── tokens.css          # 设计令牌（唯一真源）
├── base.css            # 基座：reset + 排版 + 通用工具类
├── ui/                 # 组件库（button/panel/seal/meter/node/input/mascot + index）
└── pages/              # 页面样式（intro/auth/quest-map/lesson/
                        #   student-classes/teacher-classes/admin）
```
旧的 10 个散乱 CSS 已全部删除；美术源材料归档在项目根 `art-source/`。

**图片接入**：路径集中在 `tokens.css` 的 `--img-*` 变量；真图放入 `frontend/assets/generated-aiw/` 同名文件即可全局升级。

**开场过场页**：`js/intro.js` + `css/pages/intro.css`，全屏纯图（`intro_splash.jpg`），自动停留 3.2s + 点击提前进入，淡出后显示登录页。

**不改动**：后端 API、数据库字段、i18n 机制、所有 JS 逻辑与钩子。

---

## 10. 分阶段里程碑

| 阶段 | 内容 | 状态 |
|---|---|---|
| P0 令牌与基座 | `tokens.css` 全局令牌 | ✅ 完成 |
| P1 组件库骨架 + 画廊 | `ui/` 核心组件 + `ui-gallery.html` | ✅ 完成 |
| P2 试点迁移 | quest-map（16 关新地图） | ✅ 完成 |
| P3 逐页迁移 | auth / lesson / student-classes / teacher-classes / admin | ✅ 完成 |
| 开场过场页 | 全屏图片过场 → 登录页 | ✅ 完成 |
| 收尾清理 | 删旧 CSS、新 base.css、文件夹分类、素材归档 art-source/ | ✅ 完成 |
| P4 游戏化增强 | Toast 奖励、解锁动效、智灵互动、音效钩子 | 待做（可选） |
| 并行·美术 | 按 §6.2 优先级替换 generated-aiw 占位素材 | 你来跑图 |
| 并行·后端 | 24→16 关课程数据迁移方案 | 另行规划 |

> 更新记录
> - v0.2：基于参考图重定"鎏金学院"令牌；叙事整套采用（去 XP 文字标签）；24 关 → 16 关（四卷×四阶，末关为试炼）；更新出图清单与提示词；P0/P1 落地。
> - v0.1：初版"古卷学院"方向。

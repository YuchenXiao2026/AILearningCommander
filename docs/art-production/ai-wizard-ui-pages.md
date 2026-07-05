# AI 魔法师 UI 页面资产生产方案

> 本文补充 `docs/ui-design-spec.md`：把参考图的暗金魔法博物馆风格扩展成页面级 UI 美术资产、16 关叙事、跳转关系和 UX 设计。当前已生成的是“布局预览图 / artboard composite”，正式上线资产仍建议用生图模型按本文 prompt 重新出分层 PNG。

## 1. 已产出预览资产

| 类型 | 文件 | 用途 |
|---|---|---|
| 入口页预览 | `frontend/assets/artboards/aiw_screen_01_entry.png` | 图 1 风格的《AI 魔法师》进入页 |
| 探索选关预览 | `frontend/assets/artboards/aiw_screen_02_explore_map.png` | 图 2 风格，左侧 16 关列表 + 主 CTA |
| 任务工作区预览 | `frontend/assets/artboards/aiw_screen_03_lesson_workspace.png` | 点击“开始探索”后的四区任务界面 |
| 角色故事预览 | `frontend/assets/artboards/aiw_screen_04_role_story.png` | 图 5 风格的角色/故事页 |
| 礼包弹窗预览 | `frontend/assets/artboards/aiw_screen_05_reward_modal.png` | 图 3 风格的邀请/奖励弹窗 |
| 预览总览 | `frontend/assets/artboards/aiw_artboards_contact_sheet.jpg` | 五张图的快速检查拼图 |
| 角色抠图预览 | `frontend/assets/characters/aiw_wizard_girl_cutout_preview.png` | 从参考图抠出的魔法师女孩，预览级透明 PNG |
| 参考图归档 | `frontend/assets/reference/` | 本次 6 张参考图与已有入口图的项目内归档 |

说明：本次尝试了 Codex CLI 的 `image_generation` 通道，但当前环境没有返回图片 payload，因此页面图先用本地合成方式交付。抠图使用 `rembg`，可作为版式预览；正式角色立绘建议通过生图直接生成透明底。

## 2. 页面跳转关系

1. **进入页**
   - 用户点击空白处或主标题下方提示。
   - 进入“探索选关页”。
   - 首次进入时可短暂播放金尘聚拢、标题流光和大门开启音效。

2. **探索选关页**
   - 左侧为 16 关列表，中央显示当前关卡叙事、进度、难度、奖励。
   - 点击左侧关卡：刷新中央关卡详情；未解锁关卡只显示“封印提示”。
   - 点击右下角“开始探索”：进入当前关卡任务工作区。
   - 若是首次进入卷一，可先弹出“智灵的入学礼”，点“立即领取”后进入任务工作区。

3. **任务工作区**
   - 顶部：返回、关卡标题、资源状态。
   - 左侧：魔法猫头鹰发布任务、目标、提示；猫头鹰和气泡可点击，支持重听语音。
   - 中间左：符文台代码编辑器，按钮为“施法 / 保存 / 重置”。
   - 中间右：符文释义区，逐行解释代码含义。
   - 最右：AI 魔法师角色对话框，支持语音输入、文本输入和提示推荐。
   - 点击“完成关卡”后进入结算/奖励，再返回探索页并解锁下一关。

4. **角色故事页**
   - 从底部导航“角色 / 故事”进入。
   - 作为 AI 魔法师角色成长、语音剧情和学习成就的承载页。
   - 可把每卷试炼后的剧情奖励放在这里，降低任务页信息负担。

5. **礼包/奖励弹窗**
   - 可在首次进入、卷章完成、试炼通过时出现。
   - “稍后领取”关闭弹窗并停留当前页面；“立即领取”触发奖励入账动画。

## 3. 16 关故事设定

| 关卡 | 名称 | AI 魔法师叙事 | 编程 / vibecoding 目标 |
|---|---|---|---|
| 01 | 星辉回廊 | 智灵点亮第一条学院回廊 | 理解页面结构与运行反馈 |
| 02 | 数组背包 | 把同类卷轴装进一个背包 | 数组、列表、同类数据 |
| 03 | 条件之门 | 用选择咒语打开不同门 | if/else、条件判断 |
| 04 | 白金试炼 | 第一卷试炼，修复学院清单 | 综合：结构 + 数组 + 条件 |
| 05 | HTML 符文 | 学会写第一张古卷骨架 | HTML 标签与语义结构 |
| 06 | CSS 法阵 | 给古卷注入颜色与布局 | CSS 选择器、盒模型 |
| 07 | JS 微光 | 让按钮产生第一束反馈光 | DOM、事件、状态变化 |
| 08 | 卷轴试炼 | 做出可交互的学习卡片 | 综合：HTML/CSS/JS |
| 09 | 循环钟楼 | 让钟楼自动敲响十次 | for/while、重复逻辑 |
| 10 | 函数法杖 | 把常用咒语封装成法杖 | function、参数、返回值 |
| 11 | 数据水晶 | 读取和更新水晶档案 | 对象、JSON、数据展示 |
| 12 | 机关试炼 | 让多个机关协同运转 | 综合：循环 + 函数 + 对象 |
| 13 | 提示咒语 | 学会向 AI 描述目标 | prompt 结构、约束、示例 |
| 14 | 智灵对话 | 和 AI 一起拆解 bug | 对话式调试与解释 |
| 15 | 自动工坊 | 让 AI 辅助生成小工具 | 需求拆解、迭代、验证 |
| 16 | AI 大法师试炼 | 完成属于自己的魔法作品 | 端到端项目：想法到可运行 |

## 4. 任务工作区 UX

- **魔法猫头鹰任务区**：默认展示任务摘要；点击猫头鹰播放语音；点击气泡展开“再解释一遍 / 给我例子 / 我卡住了”三个快捷选项。
- **符文台代码区**：运行按钮叫“施法”；运行成功时底部日志出现绿色辉光，失败时出现蜡封红错误卷轴；保存后在左侧任务目标上盖小蜡封。
- **符文释义区**：选中代码行时右侧对应卡片高亮；AI 生成解释时用逐字浮现，避免一次性塞满屏幕。
- **AI 魔法师对话区**：麦克风长按录音，松开发送；短按切换语音/文字；角色表情随状态切换为 idle / think / happy / warning。
- **完成关卡**：需要同时满足“代码运行成功 + 目标勾选 + 学生点击完成”；完成时走金尘上升、蜡封压印、奖励弹窗。

## 5. 正式生图统一风格前缀

```text
Opulent dark-academia magical museum library game UI, fantasy baroque and Victorian academy style, deep espresso-brown carved wood, near-black warm shadows, radiant champagne-gold god-rays from tall arched windows, floating golden dust sparkles, ornate brass frames, glass display domes with softly glowing arcane AI devices, warm candlelight, subtle prismatic lens flare, premium storybook mobile/PC game art, practical readable interface hierarchy. Avoid modern flat UI, cyberpunk neon, plastic cartoon, low-detail icons, random letters, unreadable text, watermark, oversaturated purple.
```

## 6. 页面级生图 Prompt

### 6.1 入口页

```text
Use case: ui-mockup
Asset type: 16:9 game entry screen
Primary request: title screen for a K-12 vibecoding game named "AI 魔法师"
Scene/backdrop: grand magical academy museum library, huge arched window, staircase, glass dome AI artifact, old framed magical blueprint
Style/medium: cinematic fantasy baroque game UI concept art
Composition/framing: centered title, clear empty click area near bottom, foreground museum props at both sides
Text (verbatim): "AI 魔法师", "ACADEMY OF AI WIZARDS", "点击空白处进入学院"
Constraints: title must be readable, luminous gold serif typography, no extra random letters, no watermark
```

### 6.2 探索选关页

```text
Use case: ui-mockup
Asset type: 16:9 game level selection screen
Primary request: "开始探索" screen for AI 魔法师, 16 levels shown as a left-side vertical list and a central selected level detail
Scene/backdrop: stellar corridor inside a magical academy observatory, dark wood balcony, golden star chart, distant floating academy city
Subject: original white-haired AI wizard mentor standing on the right, elegant white-black robe with gold ornaments
Composition/framing: left vertical chapter list with 16 selectable stages, center title "卷一 · 星辉回廊", progress bar, difficulty rings, rewards row, large bottom-right gilded CTA
Text (verbatim): "开始探索", "卷一 · 星辉回廊", "探索进度", "开始探索"
Constraints: match reference style and navigation placement, readable UI, no random text, no watermark
```

### 6.3 关卡任务工作区

```text
Use case: ui-mockup
Asset type: 16:9 game lesson workspace screen
Primary request: after clicking "开始探索", create a four-area mission interface for AI 魔法师
Scene/backdrop: dim magical academy library, blurred gold-lit hall, practical high-contrast panels
Layout: top bar with back button and resources; left mission area with magical owl familiar and clickable speech bubble; middle-left rune code editor with line numbers and buttons "施法", "保存", "重置"; middle-right code explanation area titled "符文释义"; far-right AI wizard mentor voice chat panel with microphone and chat bubbles
Subject: friendly magical owl familiar; original white-haired AI wizard mentor, elegant academy robe, warm expression
Text (verbatim): "卷一 01 · 星辉回廊", "任务", "目标", "提示", "符文台", "符文释义", "AI 魔法师 · 语音对话", "施法", "保存", "重置"
Constraints: four work areas must be visually distinct and usable, no pixel-art style, no cyberpunk, no random letters, no watermark
```

### 6.4 角色故事页

```text
Use case: ui-mockup
Asset type: 16:9 character story screen
Primary request: role/story screen for the AI wizard mentor in AI 魔法师
Scene/backdrop: dark magical archive room with ruins and white roses, gold constellation lines
Layout: left vertical character navigation, center story list, right large character illustration with story text and voice playback panel
Text (verbatim): "角色", "故事列表", "01 夜莺与白玫瑰", "进入故事"
Constraints: preserve dark-gold museum UI style, readable Chinese text, no random text, no watermark
```

### 6.5 礼包/奖励弹窗

```text
Use case: ui-mockup
Asset type: 16:9 reward modal screen
Primary request: special invitation reward modal for a new AI wizard apprentice
Scene/backdrop: darkened academy home screen behind a large ornate modal
Layout: large centered carved dark-wood and brass modal, magical owl on the left, reward cards in a row, two buttons at bottom
Text (verbatim): "智灵的入学礼", "SPECIAL INVITATION", "礼包内容", "稍后领取", "立即领取"
Constraints: modal must feel like a premium fantasy game reward, no random letters, no watermark
```

## 7. 分层资产清单

| 分层 | 建议文件名 | 说明 |
|---|---|---|
| 首页背景 | `backgrounds/aiw_entry_hall_bg.png` | 不含文字，16:9 |
| 首页标题字 | `titles/aiw_title_gold.png` | 透明 PNG，单独叠加 |
| 探索页背景 | `backgrounds/aiw_stellar_corridor_bg.png` | 不含角色与 UI |
| 16 关地标 | `landmarks/aiw_level_01_*.png` 到 `aiw_level_16_*.png` | 每关 locked / active / done 三态 |
| AI 魔法师立绘 | `characters/aiw_wizard_idle.png` 等 | idle / think / happy / speaking |
| 魔法猫头鹰 | `characters/aiw_owl_idle.png` 等 | idle / speaking / hint |
| 任务面板 | `ui/aiw_panel_mission.png` | 透明 PNG，暗木 + 金边 |
| 代码编辑器面板 | `ui/aiw_panel_code_editor.png` | 不含代码文字 |
| 符文释义卡 | `ui/aiw_card_code_explain.png` | 透明 PNG |
| 对话面板 | `ui/aiw_panel_voice_chat.png` | 包含麦克风槽，不含动态文本 |
| 主按钮 | `ui/aiw_button_primary_{normal,hover,pressed}.png` | 空中心，文字由前端渲染 |
| 弹窗框 | `ui/aiw_modal_reward.png` | 不含奖励图标与文字 |

## 8. 生产建议

- 页面整图先出 5 张，用来定整体气质；确认后再拆分为背景、角色、面板、按钮、图标。
- 中文长文不要依赖生图模型渲染，正式产品里文字由前端渲染；生图只负责底图和贴图。
- 角色不要长期从截图抠图使用，正式版应生成同一角色的透明底定妆图，并固定三视图与表情。
- 任务工作区的 UI 密度高，正式生图 prompt 要强调 "practical readable interface hierarchy"，否则容易变成纯概念海报。

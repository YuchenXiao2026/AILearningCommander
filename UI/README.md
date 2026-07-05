# UI 设计稿 · 暗金魔法博物馆（Dark Gothic Magic Museum）

本目录是基于 `assets/` 现有美术资产拼装出的**可在浏览器直接预览**的 UI 设计稿，
覆盖首页（Home）与探索星盘（Explore）两个核心场景。用于评审整体视觉、组件用法与
排版关系，作为客户端开发的高保真参照。

> 说明：设计工具原计划使用 Pencil（`.pen` 文件 + MCP），但本环境下 Pencil 需要
> 桌面编辑器里手动打开一个文件才能工作（`get_editor_state` / `batch_design` 等
> 调用均报 "A file needs to be open in the editor"），命令行环境无法触发。
> 因此改用 HTML/CSS 直接拼装真实资产，效果所见即所得，且不依赖额外工具即可
> 打开查看。

## 怎么看

用浏览器直接打开：

- `UI/index.html` — 首页（大殿 / 主界面）
- `UI/explore.html` — 探索星盘（选关）页

两页左上角都有一个小导航条，可互相跳转。页面按 1600×900 基准画布设计，
会随窗口大小整体等比缩放（见 `js/fit-stage.js`），可以放心调整浏览器窗口。

若通过 `file://` 直接打开在你的浏览器里跳转/加载正常，可以不用起服务；
如遇本地安全策略限制图片加载，可在 `UI/` 的上一级目录起一个静态服务器再访问，例如：

```bash
python3 -m http.server 8731
# 然后访问 http://127.0.0.1:8731/UI/index.html
```

## 目录结构

```
UI/
├── index.html        # 首页
├── explore.html       # 探索星盘页
├── css/
│   ├── tokens.css     # 设计令牌（颜色/字体/间距/圆角/阴影，来自参考规范）
│   ├── base.css       # 重置 + 舞台缩放机制 + 通用工具类
│   └── screen.css     # 页面级组件样式（HUD/按钮/节点等）
└── js/
    └── fit-stage.js   # 让 1600x900 基准画布随窗口整体缩放
```

## 设计来源 / 世界观

视觉方向锁定 `docs/art_asset_task_list.md`：暗色哥特魔法博物馆，暖烛光，古董金色
UI 描边，玫瑰/星盘纹样，优雅奇幻插画渲染；文字一律不烘焙进图，由前端渲染。
配色、字体、间距令牌参考了 `reference/AILearningCommander/docs/ui-design-spec.md`
中已经定好的暗殿堂 + 鎏金令牌体系（`UI/css/tokens.css` 里的 `--hall-*`
`--gold-*` `--text-*` 等变量）。

## 资产用法对照表

两屏都严格只使用 `docs/duplicate_asset_audit.md` 认定的**正式组件产出**：
`assets/components/frames/`（可复用底框）+ `assets/components/icons/`
（独立图标层），按底框叠图标的方式在 CSS 里组合，不使用 `assets/ui/` 下已经
被标记为草稿/待归档的混合按钮图。

| 界面区域 | 底框资产 | 叠加图标 | 对应资产 ID |
|---|---|---|---|
| 玩家信息板 | `frame_player_hud.png` | 头像占位（见下方"已知缺口"） | R-HUD-01 |
| 资源胶囊 ×2 | `frame_resource_capsule.png` | `icon_currency_gold_coin` / `icon_currency_blue_diamond` | R-HUD-02 |
| 顶部方钮 ×3 | `frame_top_square_button.png` | `icon_top_close` / `icon_top_mail` / `icon_top_settings` | R-TOP-01~03 |
| 左侧导轨 | `frame_left_menu_rail.png` | — | R-MENU-01 |
| 左侧按钮座 ×5 | `frame_left_menu_socket.png` | `icon_left_task/bag/character/shop/social` | R-MENU-02~07 |
| 右侧大按钮（开始探索/进入关卡） | `frame_right_button_large.png` | `icon_right_compass` | R-RIGHT-01 |
| 右侧中按钮 ×3（轶闻/招募/故事） | `frame_right_button_medium.png` | `icon_right_anecdote/recruitment/story` | R-RIGHT-02~04 |
| 聊天输入面板 | `frame_chat_input_panel.png` | `icon_chat_bubble` / `icon_chat_mic`（面板旁独立圆钮） | R-CHAT-01~03 |
| 底部菱形导航 ×4 | `frame_bottom_diamond_button.png` | `icon_bottom_guild/clue/archive/collection` | R-BOTTOM-01~04 |
| 关卡节点 | — （成品图，无需叠层） | `node_level_cleared/current/locked.png` | R-NODE-01~03 |
| 路线连线 | `fx_map_route_curve.png`（按节点间距旋转/缩放拼接） | — | R-LINE-01 |
| 背景 / 角色 / 星盘 | `bg_home_cathedral_sample.png` / `ch_hero_fullbody_sample.png` / `map_astrolabe_main_sample.png` | — | BG-01 / CH-01 / MAP-01（均为 sample 状态） |

## 已知缺口与占位说明（诚实标注，别当成 bug）

- **角色/头像还没有透明底成品**：`docs/art_asset_task_list.md` 里 CH-01/CH-02/CH-03
  目前都是"Sample generated / Planned"，白底、未抠图。首页没有强行用滤镜抠图
  （不同浏览器渲染差异大，容易出色块），而是顺着"魔法博物馆"的世界观把立绘
  放进一个玻璃展柜画框里（`hero-slot` 组件），柜子下沿有一行小字标注
  "占位，待替换透明底成品"。CH-02 头像资产到位前，玩家 HUD 头像也是同一张
  sample 裁切的占位。
- **返回按钮（UI-14）还没有出图**：探索页顶部右起第二个方钮目前是用 CSS 画的
  一个金色 chevron 箭头（`.css-chevron`），没有借用语义不符的 `icon_top_close`
  （那个是"关闭"不是"返回"）。等 UI-14 出图后，把 `.back-btn` 里的
  `<span class="css-chevron">` 换成 `<img>` 即可。
- **探索页背景（BG-02）还没有出图**：暂时借用首页大殿 sample 压暗
  （`brightness(0.5)`）+ 叠一层星夜径向渐变，让它跟星盘的深空气质更接近。
  正式资产到位后直接替换 `explore.html` 里 `stage__bg` 的 `src`，可以把
  `.stage__bg--dim` 和 `.stage__nightgrad` 一起去掉。
- **地图节点/路线连线的精确坐标（MAP-02/MAP-03）也是 Planned**：探索页里 5 个
  节点和 4 段连线是按"沿星盘下沿走一条 S 形路径"手工估的坐标，不是精算值；
  真正上线时应该由策划/关卡数据驱动节点位置，而不是写死在 CSS 里。
- **顶部红点通知**（UI-07，`ui_notification_dots` 尚未出图）：首页邮件按钮上的
  小红点是纯 CSS 画的（`.notify-dot`），到时候有资产了直接换图或保留 CSS 版都行。

以上占位都在代码里留了中文注释，方便直接搜索替换。

## 交互状态

按钮统一用 `.btn-hit` 承载可点击区域：`hover` 轻微提亭 + 饱和度提升，
`active` 下压 1px + 轻微变暗，对应 `reference/.../ui-design-spec.md` 里
"鎏金按钮 hover 微亮 + 烛光辉光；按下下压 1px" 的交互令牌。探索页的返回按钮
是真的 `<a href="index.html">`，两页之间可以直接点击跳转体验。

## 后续建议

1. 待 CH-02（头像）、CH-03（立绘透明底）资产就绪后，替换 `hero-slot` /
   `hud-avatar` 里的图片并去掉画框式的占位处理。
2. 待 UI-14（返回按钮）、BG-02（探索背景）、MAP-02/03（节点/标签）出图后
   按上面"已知缺口"逐条替换。
3. 目前只做了 Home / Explore 两屏；如果要继续覆盖 `docs/art_asset_task_list.md`
   里的其他计划页面（关卡详情、奖励弹窗等），建议复用 `css/tokens.css` +
   `css/base.css` 的舞台缩放机制，新页面只需要新增一个 HTML + 对应的
   `screen.css` 追加样式。

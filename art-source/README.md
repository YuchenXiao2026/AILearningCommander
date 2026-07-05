# art-source · 美术源文件与生图实验归档

本目录归档**不参与前端运行**的美术源材料与生图实验产物，仅作素材来源留存。
前端运行时真正使用的素材在 `frontend/assets/generated-aiw/`。

## 内容

| 目录 / 文件 | 说明 |
|---|---|
| `pictures/` | 原始参考图、AI 出图原图（含开场图 `0.png` 等）|
| `outputs/` | 生图模型的中间输出 |
| `components/` | 拆分导出的组件贴图实验 |
| `assets/` | 早期地图/节点贴图实验 |
| `scripts/` | 生图/拼版 Python 脚本（`generate_ai_wizard_*.py`）|
| `firstPage.zip` | 首页素材打包 |

## 约定

- **不要**从这里直接被 HTML/CSS/JS 引用。要用的素材先处理好放入 `frontend/assets/generated-aiw/` 对应目录。
- 替换 `frontend/assets/generated-aiw/` 下同名文件即可全局升级美术，无需改组件代码（路径集中在 `frontend/css/tokens.css` 的 `--img-*` 变量）。

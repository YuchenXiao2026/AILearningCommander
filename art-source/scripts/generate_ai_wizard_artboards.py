from __future__ import annotations

from pathlib import Path
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "frontend" / "assets" / "reference"
OUT = ROOT / "frontend" / "assets" / "artboards"
CHAR = ROOT / "frontend" / "assets" / "characters" / "aiw_wizard_girl_cutout_preview.png"

W, H = 1672, 941

GOLD = (236, 206, 137, 255)
GOLD_HI = (255, 244, 205, 255)
GOLD_DARK = (137, 97, 39, 255)
PAPER = (239, 220, 174, 238)
INK = (43, 28, 14, 255)
WOOD = (31, 18, 11, 222)
WOOD_2 = (12, 8, 5, 205)
AETHER = (255, 229, 169, 255)


def font(path: str, size: int, index: int = 0) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size=size, index=index)


FONT_CN = "/System/Library/Fonts/Supplemental/Songti.ttc"
FONT_HEI = "/System/Library/Fonts/STHeiti Medium.ttc"
FONT_DISPLAY = "/System/Library/Fonts/NewYork.ttf"
FONT_MONO = "/System/Library/Fonts/Menlo.ttc"


def f_cn(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_CN, size)


def f_hei(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_HEI, size)


def f_display(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_DISPLAY, size)


def f_mono(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_MONO, size)


def cover(path: Path, size: tuple[int, int] = (W, H), blur: float = 0, dim: int = 0) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    im = ImageOps.fit(im, size, method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    if dim:
        shade = Image.new("RGBA", size, (0, 0, 0, dim))
        im = Image.alpha_composite(im, shade)
    return im


def vignetting(im: Image.Image, strength: int = 180) -> Image.Image:
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    pix = overlay.load()
    cx, cy = im.size[0] / 2, im.size[1] / 2
    max_d = (cx**2 + cy**2) ** 0.5
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 / max_d
            a = int(max(0, (d - 0.35) / 0.65) * strength)
            pix[x, y] = (0, 0, 0, min(a, strength))
    return Image.alpha_composite(im, overlay)


def text(draw: ImageDraw.ImageDraw, xy: tuple[int, int], value: str, ft, fill=GOLD_HI, shadow=True):
    x, y = xy
    if shadow:
        draw.text((x + 2, y + 2), value, font=ft, fill=(0, 0, 0, 180))
    draw.text((x, y), value, font=ft, fill=fill)


def box(draw: ImageDraw.ImageDraw, rect, fill=WOOD, outline=GOLD_DARK, width=2, radius=8):
    draw.rounded_rectangle(rect, radius=radius, fill=fill, outline=outline, width=width)
    x1, y1, x2, y2 = rect
    for sx in (x1 + 12, x2 - 12):
        draw.line((sx - 14, y1 + 14, sx, y1 + 2, sx + 14, y1 + 14), fill=GOLD, width=1)
        draw.line((sx - 14, y2 - 14, sx, y2 - 2, sx + 14, y2 - 14), fill=GOLD, width=1)


def button(draw: ImageDraw.ImageDraw, rect, label: str, active=True):
    fill = (223, 199, 153, 242) if active else (35, 22, 14, 230)
    outline = GOLD_HI if active else GOLD_DARK
    txt = INK if active else GOLD_HI
    box(draw, rect, fill=fill, outline=outline, width=2, radius=6)
    w = rect[2] - rect[0]
    ft = f_cn(30 if w >= 120 else 22)
    tw = draw.textbbox((0, 0), label, font=ft)[2]
    tb = draw.textbbox((0, 0), label, font=ft)
    th = tb[3] - tb[1]
    text(draw, ((rect[0] + rect[2] - tw) // 2, (rect[1] + rect[3] - th) // 2 - 2), label, ft, fill=txt, shadow=False)


def wrap_cn(draw: ImageDraw.ImageDraw, value: str, x: int, y: int, ft, fill, width_chars=18, line=34):
    for part in wrap(value, width_chars):
        draw.text((x, y), part, font=ft, fill=fill)
        y += line
    return y


def resource_bar(draw: ImageDraw.ImageDraw):
    items = [("学识", "328.6万"), ("星晶", "97240"), ("卷页", "156/156")]
    x = 1040
    for label, num in items:
        box(draw, (x, 24, x + 170, 64), fill=(20, 12, 7, 210), outline=(146, 110, 64, 255), radius=14)
        draw.ellipse((x + 10, 31, x + 38, 59), fill=(217, 174, 89, 255), outline=GOLD_HI)
        draw.text((x + 48, 33), num, font=f_display(24), fill=GOLD_HI)
        x += 188


def draw_owl(draw: ImageDraw.ImageDraw, cx: int, cy: int, s: int = 1):
    r = 46 * s
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(66, 42, 20, 255), outline=GOLD_HI, width=3)
    draw.polygon([(cx - 34, cy - 24), (cx - 12, cy - 57), (cx + 3, cy - 22)], fill=(92, 60, 27, 255))
    draw.polygon([(cx + 34, cy - 24), (cx + 12, cy - 57), (cx - 3, cy - 22)], fill=(92, 60, 27, 255))
    draw.ellipse((cx - 31, cy - 15, cx - 3, cy + 14), fill=(250, 229, 183, 255))
    draw.ellipse((cx + 3, cy - 15, cx + 31, cy + 14), fill=(250, 229, 183, 255))
    draw.ellipse((cx - 20, cy - 4, cx - 12, cy + 4), fill=(15, 10, 6, 255))
    draw.ellipse((cx + 12, cy - 4, cx + 20, cy + 4), fill=(15, 10, 6, 255))
    draw.polygon([(cx - 7, cy + 14), (cx + 7, cy + 14), (cx, cy + 25)], fill=(219, 164, 75, 255))


LEVELS = [
    "01 星辉回廊", "02 数组背包", "03 条件之门", "04 白金试炼",
    "05 HTML符文", "06 CSS法阵", "07 JS微光", "08 卷轴试炼",
    "09 循环钟楼", "10 函数法杖", "11 数据水晶", "12 机关试炼",
    "13 提示咒语", "14 智灵对话", "15 自动工坊", "16 大法师试炼",
]


def screen_01_entry():
    im = cover(REF / "aiw_existing_entry.png", dim=0)
    im.save(OUT / "aiw_screen_01_entry.png")


def screen_02_explore():
    im = vignetting(cover(REF / "ref_02_explore_style.png", dim=40), 120)
    draw = ImageDraw.Draw(im)
    text(draw, (38, 28), "开始探索", f_cn(38))
    draw.text((88, 72), "START EXPLORING", font=f_display(18), fill=(217, 185, 120, 255))
    resource_bar(draw)

    box(draw, (36, 112, 438, 856), fill=(10, 7, 5, 205), outline=GOLD, width=2, radius=4)
    draw.text((66, 136), "16 关古卷", font=f_cn(28), fill=GOLD_HI)
    y = 184
    for idx, label in enumerate(LEVELS):
        active = idx == 0
        fill = (70, 48, 27, 230) if active else (19, 14, 10, 210)
        outline = GOLD_HI if active else (114, 82, 43, 255)
        box(draw, (64, y, 410, y + 34), fill=fill, outline=outline, width=1, radius=3)
        draw.text((82, y + 5), label, font=f_cn(19), fill=GOLD_HI if active else (190, 166, 121, 255))
        y += 40

    text(draw, (500, 156), "卷一 · 星辉回廊", f_cn(58))
    draw.text((506, 224), "STELLAR CORRIDOR", font=f_display(24), fill=(213, 180, 110, 255))
    wrap_cn(
        draw,
        "这里是 AI 魔法师学院的第一卷。学徒将把生活里的清单、规则和计划写成第一组符文。",
        506,
        270,
        f_cn(25),
        (240, 222, 181, 255),
        21,
        40,
    )
    draw.text((506, 408), "探索进度", font=f_cn(24), fill=GOLD)
    draw.rounded_rectangle((506, 452, 842, 469), 5, fill=(33, 25, 18, 245), outline=GOLD_DARK)
    draw.rounded_rectangle((506, 452, 625, 469), 5, fill=(244, 212, 137, 255))
    draw.text((506, 486), "35%", font=f_display(44), fill=GOLD_HI)

    y = 584
    for i, label in enumerate(["I 简单", "II 普通", "III 困难", "IV 试炼"]):
        x = 510 + i * 148
        draw.ellipse((x, y, x + 104, y + 104), fill=(20, 15, 12, 225), outline=GOLD_HI if i == 1 else GOLD_DARK, width=3)
        draw.text((x + 26, y + 20), label.split()[0], font=f_display(38), fill=GOLD_HI)
        draw.text((x + 20, y + 65), label.split()[1], font=f_cn(20), fill=GOLD)

    button(draw, (1138, 810, 1604, 890), "开始探索")
    im.save(OUT / "aiw_screen_02_explore_map.png")


def screen_03_workspace():
    im = vignetting(cover(REF / "ref_01_entry_style.png", blur=2.5, dim=120), 150)
    draw = ImageDraw.Draw(im)
    box(draw, (18, 16, 1654, 92), fill=(45, 25, 13, 230), outline=GOLD, width=2, radius=4)
    button(draw, (38, 32, 162, 76), "返回", active=False)
    text(draw, (198, 25), "卷一 01 · 星辉回廊：让清单自己发光", f_cn(34))
    resource_bar(draw)

    # Left mission area.
    box(draw, (24, 122, 346, 890), fill=(16, 39, 31, 230), outline=GOLD_DARK, width=2)
    draw_owl(draw, 91, 188)
    box(draw, (132, 142, 326, 232), fill=(239, 220, 174, 238), outline=GOLD_HI, width=2, radius=8)
    wrap_cn(draw, "小法师，今天把同类任务装进数组背包。点击我可以重听目标。", 150, 158, f_cn(18), INK, 12, 26)
    text(draw, (48, 268), "任务", f_cn(28), fill=(255, 219, 112, 255))
    wrap_cn(draw, "整理三张课程卡：名称、难度、完成状态。", 48, 314, f_cn(22), GOLD_HI, 13, 34)
    text(draw, (48, 430), "目标", f_cn(28), fill=(255, 219, 112, 255))
    wrap_cn(draw, "用数组保存同类数据，并让页面显示清单。", 48, 476, f_cn(22), GOLD_HI, 13, 34)
    text(draw, (48, 620), "提示", f_cn(28), fill=(255, 219, 112, 255))
    wrap_cn(draw, "每一项都是一个小卷轴；数组就是把它们放进同一个背包。", 48, 666, f_cn(22), GOLD_HI, 13, 34)

    # Code editor.
    box(draw, (366, 122, 930, 890), fill=(4, 18, 18, 235), outline=GOLD, width=2)
    text(draw, (392, 144), "符文台 · Code Editor", f_cn(28), fill=(255, 219, 112, 255))
    for i, label in enumerate(["施法", "保存", "重置"]):
        button(draw, (682 + i * 76, 140, 748 + i * 76, 182), label, active=i == 0)
    code = [
        "const quests = [",
        "  { name: 'Stellar Hall', done: true },",
        "  { name: 'Array Pack', done: false },",
        "  { name: 'Logic Gate', done: false },",
        "];",
        "",
        "const list = quests.map((quest) => {",
        "  return `<li>${quest.name}</li>`;",
        "});",
        "",
        "document.body.innerHTML =",
        "  `<ul>${list.join('')}</ul>`;",
    ]
    y = 214
    for n, line in enumerate(code, 1):
        draw.text((392, y), f"{n:>2}", font=f_mono(18), fill=(105, 119, 99, 255))
        color = (190, 245, 181, 255) if line.strip().startswith(("const", "return", "document")) else (236, 213, 165, 255)
        draw.text((438, y), line, font=f_mono(18), fill=color)
        y += 34
    box(draw, (390, 792, 906, 866), fill=(8, 42, 33, 235), outline=(79, 134, 83, 255), width=1)
    draw.text((412, 812), "> 施法成功：清单已经在预览卷轴里展开。", font=f_cn(20), fill=(162, 236, 132, 255))

    # Explanation area.
    box(draw, (952, 122, 1284, 890), fill=(28, 20, 14, 230), outline=GOLD_DARK, width=2)
    text(draw, (980, 144), "符文释义", f_cn(30), fill=(255, 219, 112, 255))
    explain = [
        ("第 1 行", "创建数组背包，准备存放同类任务。"),
        ("第 2-4 行", "每个对象都是一张任务卡。"),
        ("第 7 行", "map 会逐个读取任务并生成列表。"),
        ("第 12 行", "join 把碎片合成完整页面。"),
        ("完成条件", "点击施法后，预览里出现三项任务。"),
    ]
    y = 204
    for title, body in explain:
        box(draw, (980, y, 1256, y + 94), fill=(238, 221, 181, 232), outline=GOLD, width=1, radius=5)
        draw.text((1000, y + 12), title, font=f_cn(22), fill=INK)
        wrap_cn(draw, body, 1000, y + 45, f_cn(17), (78, 54, 31, 255), 15, 24)
        y += 112

    # AI wizard chat.
    box(draw, (1306, 122, 1648, 890), fill=(9, 19, 20, 230), outline=GOLD, width=2)
    wizard = Image.open(CHAR).convert("RGBA")
    wizard.thumbnail((326, 430), Image.Resampling.LANCZOS)
    im.alpha_composite(wizard, (1320, 146))
    text(draw, (1334, 558), "AI 魔法师 · 语音对话", f_cn(26), fill=(255, 219, 112, 255))
    box(draw, (1330, 610, 1626, 708), fill=(238, 221, 181, 236), outline=GOLD_HI, width=2, radius=7)
    wrap_cn(draw, "我可以解释每一行代码，也可以听你说出思路。", 1350, 628, f_cn(19), INK, 15, 28)
    box(draw, (1330, 732, 1626, 808), fill=(25, 37, 35, 238), outline=(116, 96, 57, 255), width=1, radius=7)
    wrap_cn(draw, "按住麦克风：我想让按钮点击后改变颜色。", 1350, 750, f_cn(18), GOLD_HI, 16, 26)
    draw.ellipse((1448, 825, 1518, 895), fill=(232, 202, 137, 255), outline=GOLD_HI, width=3)
    draw.text((1470, 838), "🎙", font=f_hei(30), fill=INK)
    im.save(OUT / "aiw_screen_03_lesson_workspace.png")


def screen_04_story():
    im = vignetting(cover(REF / "ref_05_story_style.png", dim=65), 130)
    draw = ImageDraw.Draw(im)
    text(draw, (46, 30), "角色", f_cn(42))
    draw.text((166, 50), "STORY", font=f_display(22), fill=GOLD)
    resource_bar(draw)
    box(draw, (210, 126, 560, 846), fill=(8, 8, 7, 215), outline=GOLD_DARK, width=2)
    draw.text((250, 152), "故事列表", font=f_cn(28), fill=GOLD_HI)
    y = 206
    for i, label in enumerate(["夜莺与白玫瑰", "无形的注视", "清单背包", "条件之门", "循环钟楼", "智灵契约"]):
        box(draw, (232, y, 538, y + 70), fill=(61, 42, 24, 230) if i == 0 else (18, 14, 10, 218), outline=GOLD if i == 0 else GOLD_DARK, width=1)
        draw.text((254, y + 17), f"{i+1:02d}  {label}", font=f_cn(22), fill=GOLD_HI if i == 0 else (168, 145, 105, 255))
        y += 84
    text(draw, (650, 158), "01 夜莺与白玫瑰", f_cn(44))
    wrap_cn(draw, "她是学院里第一位 AI 魔法师。她教会学徒把灵感说清楚，把模糊愿望变成可以运行的符文。", 652, 252, f_cn(25), (241, 224, 184, 255), 23, 42)
    box(draw, (652, 552, 912, 638), fill=(238, 221, 181, 238), outline=GOLD, width=2)
    draw.text((684, 576), "进入故事", font=f_cn(28), fill=INK)
    im.save(OUT / "aiw_screen_04_role_story.png")


def screen_05_reward():
    im = vignetting(cover(REF / "ref_03_modal_style.png", dim=80), 160)
    draw = ImageDraw.Draw(im)
    box(draw, (284, 110, 1392, 840), fill=(18, 12, 8, 235), outline=GOLD_HI, width=3, radius=8)
    text(draw, (690, 150), "智灵的入学礼", f_cn(50))
    draw.text((748, 210), "SPECIAL INVITATION", font=f_display(22), fill=GOLD)
    draw_owl(draw, 478, 328, 2)
    wrap_cn(draw, "亲爱的 AI 魔法师学徒：第一卷已经开启。收下这些工具，它们会在你的 vibecoding 旅程里发光。", 660, 298, f_cn(26), (242, 224, 183, 255), 26, 46)
    draw.text((744, 458), "礼包内容", font=f_cn(28), fill=GOLD_HI)
    rewards = ["星晶 x680", "提示券 x5", "金币 x88888", "白玫瑰 x1", "角色碎片 x10"]
    for i, label in enumerate(rewards):
        x = 614 + i * 142
        box(draw, (x, 510, x + 118, 648), fill=(34, 24, 17, 236), outline=GOLD, width=2, radius=4)
        draw.ellipse((x + 36, 530, x + 82, 576), fill=(142, 101, 220, 255), outline=GOLD_HI)
        draw.text((x + 14, 594), label, font=f_cn(18), fill=GOLD_HI)
    button(draw, (612, 724, 884, 782), "稍后领取", active=False)
    button(draw, (980, 724, 1252, 782), "立即领取", active=True)
    im.save(OUT / "aiw_screen_05_reward_modal.png")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    screen_01_entry()
    screen_02_explore()
    screen_03_workspace()
    screen_04_story()
    screen_05_reward()
    print(f"generated artboards in {OUT}")


if __name__ == "__main__":
    main()

from __future__ import annotations

import csv
import json
import math
import random
from pathlib import Path
from typing import Callable

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "frontend" / "assets"
REF = SOURCE / "reference"
WIZARD_CUTOUT = SOURCE / "characters" / "aiw_wizard_girl_cutout_preview.png"
OUT = SOURCE / "generated-aiw"

GOLD = (230, 195, 119, 255)
GOLD_HI = (255, 241, 196, 255)
GOLD_DARK = (128, 84, 35, 255)
BRONZE = (128, 78, 42, 255)
WOOD = (38, 22, 12, 235)
WOOD_DARK = (13, 8, 5, 230)
PAPER = (236, 216, 172, 245)
INK = (42, 27, 13, 255)
GREEN_DARK = (5, 36, 31, 235)
AETHER = (255, 225, 150, 255)
CRIMSON = (119, 28, 24, 255)
PURPLE = (125, 87, 220, 255)
TEAL = (72, 165, 150, 255)

FONT_CN = "/System/Library/Fonts/Supplemental/Songti.ttc"
FONT_HEI = "/System/Library/Fonts/STHeiti Medium.ttc"
FONT_DISPLAY = "/System/Library/Fonts/NewYork.ttf"
FONT_MONO = "/System/Library/Fonts/Menlo.ttc"

random.seed(20260705)


manifest: list[dict[str, str]] = []


def font(path: str, size: int, index: int = 0) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size=size, index=index)


def cn(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_CN, size)


def hei(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_HEI, size)


def disp(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_DISPLAY, size)


def mono(size: int) -> ImageFont.FreeTypeFont:
    return font(FONT_MONO, size)


def save_asset(
    im: Image.Image,
    rel: str,
    asset_id: str,
    category: str,
    prompt: str,
    notes: str = "",
) -> None:
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path)
    manifest.append(
        {
            "id": asset_id,
            "category": category,
            "path": str(path.relative_to(ROOT)),
            "size": f"{im.size[0]}x{im.size[1]}",
            "prompt": prompt,
            "notes": notes,
        }
    )


def transparent(size: tuple[int, int]) -> Image.Image:
    return Image.new("RGBA", size, (0, 0, 0, 0))


def cover(path: Path, size: tuple[int, int], dim: int = 0, blur: float = 0) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    im = ImageOps.fit(im, size, method=Image.Resampling.LANCZOS)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    if dim:
        im = Image.alpha_composite(im, Image.new("RGBA", size, (0, 0, 0, dim)))
    return im


def glow_layer(size: tuple[int, int], boxes: list[tuple[int, int, int, int]], color=AETHER, blur=28):
    layer = transparent(size)
    d = ImageDraw.Draw(layer)
    for box in boxes:
        d.ellipse(box, fill=color)
    return layer.filter(ImageFilter.GaussianBlur(blur))


def add_vignette(im: Image.Image, strength: int = 160) -> Image.Image:
    w, h = im.size
    mask = Image.new("L", im.size, 0)
    px = mask.load()
    cx, cy = w / 2, h / 2
    max_d = math.sqrt(cx * cx + cy * cy)
    for y in range(h):
        for x in range(w):
            d = math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / max_d
            px[x, y] = int(max(0, (d - 0.36) / 0.64) * strength)
    shade = Image.new("RGBA", im.size, (0, 0, 0, 0))
    shade.putalpha(mask)
    return Image.alpha_composite(im, shade)


def draw_sparkles(d: ImageDraw.ImageDraw, w: int, h: int, count: int = 90) -> None:
    for _ in range(count):
        x = random.randint(0, w)
        y = random.randint(0, h)
        r = random.choice([1, 1, 2, 3])
        a = random.randint(70, 210)
        col = (255, random.randint(205, 240), random.randint(135, 190), a)
        d.ellipse((x - r, y - r, x + r, y + r), fill=col)
        if r >= 2:
            d.line((x - 7, y, x + 7, y), fill=col, width=1)
            d.line((x, y - 7, x, y + 7), fill=col, width=1)


def ornate_rect(
    d: ImageDraw.ImageDraw,
    rect: tuple[int, int, int, int],
    fill=WOOD,
    outline=GOLD,
    width: int = 3,
    radius: int = 12,
) -> None:
    x1, y1, x2, y2 = rect
    d.rounded_rectangle(rect, radius=radius, fill=fill, outline=outline, width=width)
    c = outline
    s = max(18, min(x2 - x1, y2 - y1) // 9)
    for sx, sy, mx, my in [
        (x1, y1, 1, 1),
        (x2, y1, -1, 1),
        (x1, y2, 1, -1),
        (x2, y2, -1, -1),
    ]:
        d.line((sx, sy + my * s, sx + mx * s, sy, sx + mx * s * 2, sy + my * s), fill=c, width=max(1, width - 1))
        d.line((sx + mx * 7, sy + my * s * 2, sx + mx * s * 2, sy + my * 7), fill=c, width=1)


def label_center(d: ImageDraw.ImageDraw, rect, text: str, ft, fill=GOLD_HI) -> None:
    box = d.textbbox((0, 0), text, font=ft)
    tw = box[2] - box[0]
    th = box[3] - box[1]
    x = (rect[0] + rect[2] - tw) // 2
    y = (rect[1] + rect[3] - th) // 2 - 2
    d.text((x + 2, y + 2), text, font=ft, fill=(0, 0, 0, 160))
    d.text((x, y), text, font=ft, fill=fill)


def frame_glow(im: Image.Image, color=(255, 218, 137, 170), blur=18) -> Image.Image:
    alpha = im.getchannel("A")
    glow = Image.new("RGBA", im.size, color)
    glow.putalpha(alpha.filter(ImageFilter.GaussianBlur(blur)))
    return Image.alpha_composite(glow, im)


def make_background(
    ref_name: str,
    title: str,
    tone: tuple[int, int, int],
    size=(1920, 1080),
    show_title: bool = False,
) -> Image.Image:
    im = cover(REF / ref_name, size, dim=50, blur=1.2)
    tint = Image.new("RGBA", size, (*tone, 36))
    im = Image.alpha_composite(im, tint)
    im = add_vignette(im, 150)
    d = ImageDraw.Draw(im)
    draw_sparkles(d, *size, count=180)
    # UI-safe dark gradient at edges.
    grad = Image.new("RGBA", size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for i in range(size[1]):
        a = int(80 * (i / size[1]) ** 2)
        gd.line((0, i, size[0], i), fill=(0, 0, 0, a))
    im = Image.alpha_composite(im, grad)
    if show_title:
        d = ImageDraw.Draw(im)
        d.text((54, 52), title, font=cn(42), fill=(245, 224, 176, 180))
    return im


def make_title_layer() -> Image.Image:
    im = transparent((2400, 900))
    d = ImageDraw.Draw(im)
    for off, alpha in [(14, 45), (8, 65), (4, 100)]:
        d.text((335 - off, 250), "AI魔法师", font=cn(250), fill=(255, 232, 164, alpha))
        d.text((335 + off, 250), "AI魔法师", font=cn(250), fill=(255, 232, 164, alpha))
    d.text((550, 126), "AI Wizardry", font=disp(138), fill=(225, 169, 84, 230))
    d.text((333, 246), "AI魔法师", font=cn(250), fill=(255, 245, 214, 255))
    d.text((338, 250), "AI魔法师", font=cn(250), fill=(188, 136, 60, 160))
    d.text((322, 600), "ACADEMY OF AI WIZARDS", font=disp(58), fill=(232, 203, 145, 240))
    d.line((380, 706, 2020, 706), fill=(219, 185, 108, 220), width=3)
    for x in [370, 850, 1200, 1580, 2030]:
        d.line((x - 22, 706, x + 22, 706), fill=GOLD_HI, width=5)
        d.line((x, 684, x, 728), fill=GOLD_HI, width=5)
    return im.filter(ImageFilter.UnsharpMask(radius=2, percent=120))


def make_button(label: str, state: str, kind: str) -> Image.Image:
    size = (1200, 320)
    im = transparent(size)
    d = ImageDraw.Draw(im)
    if kind == "primary":
        fill = (221, 193, 143, 246)
        outline = GOLD_HI
        center = (88, 60, 32, 230)
    elif kind == "danger":
        fill = (82, 21, 18, 245)
        outline = (205, 108, 72, 255)
        center = (40, 10, 8, 235)
    else:
        fill = (34, 21, 12, 242)
        outline = GOLD
        center = (15, 10, 7, 235)
    if state == "disabled":
        fill = tuple(int(v * 0.55) if i < 3 else 190 for i, v in enumerate(fill))
        outline = (105, 91, 71, 210)
    if state == "hover":
        im = Image.alpha_composite(im, glow_layer(size, [(120, 30, 1080, 290)], blur=32))
    ornate_rect(d, (36, 44, 1164, 276), fill=center, outline=outline, width=7, radius=20)
    d.rounded_rectangle((74, 83, 1126, 237), radius=14, fill=fill, outline=(255, 247, 203, 180), width=2)
    for x in [92, 1108]:
        d.ellipse((x - 28, 132, x + 28, 188), fill=outline)
    if state == "pressed":
        im = Image.alpha_composite(im, Image.new("RGBA", size, (0, 0, 0, 35)))
    return im


def make_panel(kind: str, size: tuple[int, int], title: str = "") -> Image.Image:
    im = transparent(size)
    d = ImageDraw.Draw(im)
    fill = GREEN_DARK if kind in {"mission", "voice"} else WOOD_DARK
    if kind == "parchment":
        fill = PAPER
    ornate_rect(d, (20, 20, size[0] - 20, size[1] - 20), fill=fill, outline=GOLD, width=4, radius=12)
    if title:
        d.text((52, 48), title, font=cn(max(30, size[0] // 18)), fill=GOLD_HI if fill != PAPER else INK)
        d.line((52, 96, size[0] - 52, 96), fill=GOLD_DARK, width=2)
    if kind == "code":
        for y in range(130, size[1] - 60, 54):
            d.line((70, y, size[0] - 70, y), fill=(50, 72, 62, 80), width=1)
    if kind == "voice":
        d.ellipse((size[0] // 2 - 56, size[1] - 150, size[0] // 2 + 56, size[1] - 38), fill=(231, 200, 136, 255), outline=GOLD_HI, width=4)
    return im


def draw_symbol(d: ImageDraw.ImageDraw, name: str, box: tuple[int, int, int, int], color=GOLD_HI) -> None:
    x1, y1, x2, y2 = box
    cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
    w, h = x2 - x1, y2 - y1
    if name == "book":
        d.rectangle((x1 + w * 0.20, y1 + h * 0.18, cx - 5, y2 - h * 0.15), outline=color, width=8)
        d.rectangle((cx + 5, y1 + h * 0.18, x2 - w * 0.20, y2 - h * 0.15), outline=color, width=8)
        d.line((cx, y1 + h * 0.20, cx, y2 - h * 0.12), fill=color, width=5)
    elif name == "home":
        d.polygon([(cx, y1 + 48), (x1 + 54, cy), (x1 + 78, cy), (x1 + 78, y2 - 58), (x2 - 78, y2 - 58), (x2 - 78, cy), (x2 - 54, cy)], outline=color, fill=None)
        d.line((cx, y1 + 48, x2 - 54, cy, x2 - 78, cy), fill=color, width=8)
        d.line((cx, y1 + 48, x1 + 54, cy, x1 + 78, cy), fill=color, width=8)
    elif name == "gear":
        d.ellipse((x1 + 58, y1 + 58, x2 - 58, y2 - 58), outline=color, width=10)
        d.ellipse((cx - 34, cy - 34, cx + 34, cy + 34), outline=color, width=8)
        for i in range(8):
            a = i * math.pi / 4
            d.line((cx + math.cos(a) * 72, cy + math.sin(a) * 72, cx + math.cos(a) * 110, cy + math.sin(a) * 110), fill=color, width=10)
    elif name == "lock":
        d.rounded_rectangle((x1 + 74, cy - 10, x2 - 74, y2 - 62), radius=14, outline=color, width=8)
        d.arc((x1 + 98, y1 + 64, x2 - 98, cy + 45), 180, 360, fill=color, width=10)
    elif name == "coin":
        d.ellipse((x1 + 48, y1 + 48, x2 - 48, y2 - 48), fill=(201, 151, 64, 255), outline=GOLD_HI, width=8)
        d.polygon([(cx, y1 + 92), (cx + 34, cy - 12), (x2 - 94, cy - 12), (cx + 48, cy + 18), (cx + 68, y2 - 94), (cx, cy + 42), (cx - 68, y2 - 94), (cx - 48, cy + 18), (x1 + 94, cy - 12), (cx - 34, cy - 12)], fill=GOLD_HI)
    elif name == "crystal":
        d.polygon([(cx, y1 + 40), (x2 - 66, cy - 20), (cx + 42, y2 - 46), (x1 + 64, cy - 12)], fill=PURPLE, outline=GOLD_HI)
        d.line((cx, y1 + 40, cx, y2 - 48), fill=(255, 255, 255, 135), width=5)
    elif name == "scroll":
        d.rounded_rectangle((x1 + 64, y1 + 78, x2 - 64, y2 - 84), radius=16, fill=(227, 204, 158, 255), outline=color, width=7)
        d.ellipse((x1 + 38, y1 + 74, x1 + 104, y2 - 80), outline=color, width=7)
        d.ellipse((x2 - 104, y1 + 74, x2 - 38, y2 - 80), outline=color, width=7)
    elif name == "quill":
        d.line((x1 + 88, y2 - 70, x2 - 68, y1 + 68), fill=color, width=8)
        d.ellipse((x1 + 96, y1 + 56, x2 - 42, cy + 42), outline=color, width=7)
        d.line((x1 + 166, y1 + 78, x2 - 88, cy), fill=color, width=4)
    elif name == "flask":
        d.line((cx - 32, y1 + 68, cx - 32, cy - 8, x1 + 86, y2 - 66, x2 - 86, y2 - 66, cx + 32, cy - 8, cx + 32, y1 + 68), fill=color, width=8)
        d.rectangle((cx - 36, y1 + 58, cx + 36, y1 + 90), outline=color, width=8)
        d.arc((x1 + 104, cy + 8, x2 - 104, y2 - 82), 0, 180, fill=TEAL, width=12)
    elif name == "telescope":
        d.line((x1 + 92, cy + 20, x2 - 68, cy - 64), fill=color, width=18)
        d.line((cx, cy + 28, cx - 44, y2 - 64), fill=color, width=8)
        d.line((cx, cy + 28, cx + 48, y2 - 64), fill=color, width=8)
    else:
        # Generic star compass.
        pts = []
        for i in range(16):
            r = min(w, h) * (0.38 if i % 2 == 0 else 0.14)
            a = -math.pi / 2 + i * math.pi / 8
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
        d.polygon(pts, fill=color)


def make_icon(symbol: str, size=(512, 512), frame=True, fill=None) -> Image.Image:
    im = transparent(size)
    d = ImageDraw.Draw(im)
    if frame:
        d.ellipse((28, 28, size[0] - 28, size[1] - 28), fill=fill or (30, 19, 10, 230), outline=GOLD, width=7)
        d.ellipse((58, 58, size[0] - 58, size[1] - 58), outline=(255, 232, 170, 120), width=2)
    draw_symbol(d, symbol, (78, 78, size[0] - 78, size[1] - 78))
    return frame_glow(im, blur=8)


def make_landmark(idx: int, name: str, symbol: str) -> Image.Image:
    size = (1024, 1024)
    im = transparent(size)
    d = ImageDraw.Draw(im)
    # Halo and frame.
    im = Image.alpha_composite(im, glow_layer(size, [(180, 160, 844, 844)], color=(250, 205, 120, 120), blur=40))
    d = ImageDraw.Draw(im)
    d.ellipse((98, 98, 926, 926), fill=(22, 14, 8, 232), outline=GOLD, width=12)
    d.ellipse((156, 156, 868, 868), outline=(255, 229, 160, 120), width=4)
    # Landmark base.
    d.rounded_rectangle((250, 628, 774, 778), radius=32, fill=(49, 31, 17, 255), outline=GOLD_DARK, width=8)
    draw_symbol(d, symbol, (255, 220, 769, 690), color=GOLD_HI)
    d.text((384, 806), f"{idx:02d}", font=disp(82), fill=GOLD_HI)
    # No Chinese labels inside production icon; number is a UI ornament and can be removed later.
    return frame_glow(im, blur=10)


def make_overlay(kind: str) -> Image.Image:
    size = (1024, 1024)
    im = transparent(size)
    d = ImageDraw.Draw(im)
    if kind == "locked":
        d.rounded_rectangle((210, 420, 814, 720), radius=42, fill=(0, 0, 0, 115), outline=(95, 80, 60, 220), width=10)
        draw_symbol(d, "lock", (260, 270, 764, 770), color=(150, 132, 94, 235))
        for off in [-110, 0, 110]:
            d.line((160, 420 + off, 864, 610 + off), fill=(92, 76, 55, 180), width=18)
    elif kind == "active":
        for r, a in [(440, 70), (370, 100), (300, 135)]:
            d.ellipse((512 - r, 512 - r, 512 + r, 512 + r), outline=(255, 225, 150, a), width=14)
        draw_sparkles(d, *size, count=60)
    elif kind == "completed":
        d.ellipse((284, 284, 740, 740), fill=(221, 180, 91, 125), outline=GOLD_HI, width=10)
        d.line((374, 522, 482, 636, 682, 382), fill=(255, 249, 218, 255), width=42)
    else:
        d.arc((140, 140, 884, 884), 0, 340, fill=GOLD_HI, width=28)
        d.arc((210, 210, 814, 814), 30, 365, fill=(255, 205, 112, 210), width=14)
        draw_sparkles(d, *size, count=90)
    return im


def make_owl(state: str) -> Image.Image:
    size = (1024, 1024)
    im = transparent(size)
    im = Image.alpha_composite(im, glow_layer(size, [(248, 210, 776, 762)], color=(255, 225, 156, 90), blur=55))
    d = ImageDraw.Draw(im)
    body = (82, 53, 25, 255)
    if state == "success":
        body = (98, 70, 30, 255)
    d.ellipse((238, 242, 786, 802), fill=body, outline=GOLD_HI, width=12)
    d.polygon([(300, 320), (398, 122), (476, 350)], fill=(105, 70, 30, 255), outline=GOLD, width=7)
    d.polygon([(724, 320), (626, 122), (548, 350)], fill=(105, 70, 30, 255), outline=GOLD, width=7)
    d.ellipse((332, 374, 492, 548), fill=(249, 229, 187, 255), outline=GOLD_DARK, width=5)
    d.ellipse((532, 374, 692, 548), fill=(249, 229, 187, 255), outline=GOLD_DARK, width=5)
    eye_y = 454 if state != "happy" else 468
    if state == "speaking":
        d.ellipse((388, eye_y - 16, 430, eye_y + 26), fill=(10, 7, 4, 255))
        d.ellipse((594, eye_y - 16, 636, eye_y + 26), fill=(10, 7, 4, 255))
        d.arc((454, 570, 570, 664), 0, 180, fill=GOLD_HI, width=8)
    else:
        d.ellipse((396, eye_y - 20, 428, eye_y + 20), fill=(10, 7, 4, 255))
        d.ellipse((596, eye_y - 20, 628, eye_y + 20), fill=(10, 7, 4, 255))
    d.polygon([(486, 564), (538, 564), (512, 620)], fill=(218, 150, 54, 255))
    if state == "hint":
        d.line((712, 662, 848, 514), fill=GOLD_HI, width=12)
        d.ellipse((830, 492, 888, 550), fill=AETHER, outline=GOLD_HI, width=5)
    return frame_glow(im, blur=8)


def make_wizard_variant(state: str) -> Image.Image:
    size = (1536, 2048)
    im = transparent(size)
    if WIZARD_CUTOUT.exists():
        wiz = Image.open(WIZARD_CUTOUT).convert("RGBA")
    else:
        wiz = transparent((990, 900))
        d = ImageDraw.Draw(wiz)
        d.ellipse((260, 80, 730, 700), fill=(235, 220, 200, 255), outline=GOLD)
    # Use the cutout as a style-preserving preview, then add state-specific aura.
    wiz = ImageEnhance.Contrast(wiz).enhance(1.05)
    if state == "think":
        aura = (120, 150, 210, 90)
    elif state == "happy":
        aura = (255, 225, 150, 120)
    elif state == "speaking":
        aura = (145, 225, 210, 100)
    elif state == "warning":
        aura = (215, 96, 74, 95)
    else:
        aura = (255, 225, 150, 85)
    im = Image.alpha_composite(im, glow_layer(size, [(310, 150, 1240, 1500)], color=aura, blur=90))
    wiz.thumbnail((1160, 1600), Image.Resampling.LANCZOS)
    im.alpha_composite(wiz, ((size[0] - wiz.size[0]) // 2, 120))
    d = ImageDraw.Draw(im)
    if state in {"speaking", "think"}:
        d.arc((522, 130, 1040, 648), 20, 310, fill=GOLD_HI, width=8)
        d.arc((580, 188, 982, 590), 20, 310, fill=(255, 228, 150, 160), width=4)
    if state == "warning":
        d.polygon([(1252, 200), (1340, 360), (1164, 360)], fill=(158, 42, 32, 230), outline=GOLD_HI)
    return im


def make_avatar(role: str, state: str) -> Image.Image:
    size = (1024, 1024)
    im = transparent(size)
    d = ImageDraw.Draw(im)
    base = {"teacher": (88, 35, 34, 255), "student": (28, 58, 86, 255), "admin": (48, 34, 74, 255)}[role]
    if state == "locked":
        base = tuple(int(c * 0.48) if i < 3 else 255 for i, c in enumerate(base))
    im = Image.alpha_composite(im, glow_layer(size, [(160, 140, 864, 864)], color=(255, 221, 140, 80), blur=50))
    d = ImageDraw.Draw(im)
    d.ellipse((118, 118, 906, 906), fill=(18, 12, 8, 245), outline=GOLD, width=12)
    d.ellipse((210, 204, 814, 814), fill=base, outline=(255, 229, 170, 130), width=4)
    # Silhouette.
    d.ellipse((392, 250, 632, 490), fill=(235, 220, 198, 255), outline=GOLD_DARK, width=4)
    d.rounded_rectangle((314, 494, 710, 780), radius=90, fill=base, outline=GOLD_HI, width=6)
    if role == "teacher":
        draw_symbol(d, "book", (318, 610, 706, 902), color=GOLD_HI)
        d.ellipse((426, 358, 482, 392), outline=GOLD_HI, width=5)
        d.ellipse((542, 358, 598, 392), outline=GOLD_HI, width=5)
        d.line((482, 376, 542, 376), fill=GOLD_HI, width=5)
    elif role == "student":
        draw_symbol(d, "quill", (326, 608, 698, 896), color=GOLD_HI)
    else:
        draw_symbol(d, "lock", (330, 608, 694, 896), color=GOLD_HI)
    if state == "selected":
        d.ellipse((90, 90, 934, 934), outline=GOLD_HI, width=18)
    if state == "speaking":
        for r in [360, 410]:
            d.arc((512 - r, 512 - r, 512 + r, 512 + r), -25, 25, fill=AETHER, width=10)
    if state == "locked":
        d.rectangle((0, 0, 1024, 1024), fill=(0, 0, 0, 80))
        draw_symbol(d, "lock", (320, 320, 704, 704), color=(190, 175, 138, 235))
    return frame_glow(im, blur=8)


def make_card(kind: str, size=(720, 480)) -> Image.Image:
    im = transparent(size)
    d = ImageDraw.Draw(im)
    fill = PAPER if kind in {"reward", "explain"} else WOOD
    outline = GOLD_HI if kind in {"selected", "difficulty"} else GOLD
    ornate_rect(d, (22, 22, size[0] - 22, size[1] - 22), fill=fill, outline=outline, width=4, radius=10)
    if kind == "reward":
        d.rectangle((78, 86, size[0] - 78, size[1] - 120), fill=(36, 23, 13, 235), outline=GOLD_DARK, width=3)
    elif kind == "avatar":
        d.ellipse((size[0] // 2 - 130, 72, size[0] // 2 + 130, 332), outline=GOLD_HI, width=6)
    elif kind == "difficulty":
        d.ellipse((size[0] // 2 - 145, 68, size[0] // 2 + 145, 358), outline=GOLD_HI, width=8)
        d.text((size[0] // 2 - 24, 146), "II", font=disp(92), fill=GOLD_HI)
    return im


def make_dialogue(kind: str) -> Image.Image:
    size = (900, 300) if "bubble" in kind else (512, 512)
    im = transparent(size)
    d = ImageDraw.Draw(im)
    if kind == "mic_normal":
        d.ellipse((88, 88, 424, 424), fill=(229, 199, 136, 255), outline=GOLD_HI, width=10)
        d.rounded_rectangle((230, 152, 282, 290), radius=24, fill=INK)
        d.arc((188, 220, 324, 352), 0, 180, fill=INK, width=14)
        d.line((256, 352, 256, 398), fill=INK, width=14)
    elif kind == "mic_active":
        im = Image.alpha_composite(im, glow_layer(size, [(62, 62, 450, 450)], color=(255, 226, 150, 120), blur=32))
        d = ImageDraw.Draw(im)
        d.ellipse((88, 88, 424, 424), fill=(250, 226, 164, 255), outline=GOLD_HI, width=12)
        d.rounded_rectangle((230, 152, 282, 290), radius=24, fill=INK)
        d.arc((188, 220, 324, 352), 0, 180, fill=INK, width=14)
    elif kind == "mic_disabled":
        d.ellipse((88, 88, 424, 424), fill=(93, 83, 68, 220), outline=(150, 132, 96, 200), width=8)
        d.line((170, 170, 342, 342), fill=(40, 30, 20, 230), width=16)
    else:
        fill = PAPER if kind in {"owl_bubble", "ai_bubble"} else (15, 34, 32, 242)
        ornate_rect(d, (24, 34, size[0] - 24, size[1] - 34), fill=fill, outline=GOLD, width=4, radius=18)
        if kind == "owl_bubble":
            d.polygon([(78, 116), (10, 152), (78, 188)], fill=fill, outline=GOLD)
        elif kind == "user_bubble":
            d.polygon([(size[0] - 78, 116), (size[0] - 10, 152), (size[0] - 78, 188)], fill=fill, outline=GOLD)
    return im


def make_progress(kind: str) -> Image.Image:
    size = (1200, 220) if "bar" in kind else (512, 512)
    im = transparent(size)
    d = ImageDraw.Draw(im)
    if kind in {"progress_bar", "xp_bar"}:
        ornate_rect(d, (36, 68, 1164, 152), fill=(22, 14, 8, 240), outline=GOLD, width=4, radius=20)
        fill = (227, 193, 108, 255) if kind == "progress_bar" else (120, 174, 104, 255)
        d.rounded_rectangle((54, 86, 680, 134), radius=16, fill=fill)
        d.line((74, 94, 650, 94), fill=(255, 245, 205, 120), width=4)
    elif kind == "wax_seal":
        d.ellipse((84, 84, 428, 428), fill=(141, 34, 28, 255), outline=GOLD_HI, width=9)
        draw_symbol(d, "star", (154, 154, 358, 358), color=(255, 217, 144, 255))
    elif kind == "seal_lock":
        d.ellipse((84, 84, 428, 428), fill=(64, 42, 28, 245), outline=(145, 120, 83, 230), width=9)
        draw_symbol(d, "lock", (132, 132, 380, 380), color=(190, 170, 128, 240))
    else:
        d.rounded_rectangle((58, 58, 454, 454), radius=28, fill=(0, 0, 0, 0), outline=GOLD_HI, width=14)
        d.rounded_rectangle((90, 90, 422, 422), radius=20, outline=(255, 229, 160, 150), width=5)
    return frame_glow(im, blur=8)


def make_reward(symbol: str) -> Image.Image:
    im = make_icon(symbol, frame=True)
    d = ImageDraw.Draw(im)
    d.ellipse((98, 98, 414, 414), outline=(255, 255, 255, 80), width=4)
    return im


def make_component_sheet() -> Image.Image:
    im = Image.new("RGBA", (1920, 1080), (15, 10, 7, 255))
    d = ImageDraw.Draw(im)
    d.text((70, 56), "AI 魔法师 · 分层组件风格样张", font=cn(54), fill=GOLD_HI)
    samples = [
        make_button("", "normal", "primary").resize((420, 112)),
        make_button("", "normal", "secondary").resize((420, 112)),
        make_panel("mission", (360, 500), "任务"),
        make_card("reward").resize((360, 240)),
        make_icon("crystal").resize((180, 180)),
        make_dialogue("ai_bubble").resize((420, 140)),
    ]
    positions = [(80, 170), (540, 170), (80, 340), (500, 390), (920, 392), (1160, 412)]
    for sample, pos in zip(samples, positions):
        im.alpha_composite(sample, pos)
    draw_sparkles(d, 1920, 1080, count=160)
    return add_vignette(im, 120)


def make_character_sheet() -> Image.Image:
    im = Image.new("RGBA", (1920, 1080), (12, 8, 6, 255))
    d = ImageDraw.Draw(im)
    d.text((70, 56), "AI 魔法师 · 角色分层样张", font=cn(54), fill=GOLD_HI)
    for idx, state in enumerate(["idle", "think", "happy", "speaking", "warning"]):
        char = make_wizard_variant(state)
        char.thumbnail((300, 500), Image.Resampling.LANCZOS)
        x = 80 + idx * 355
        im.alpha_composite(char, (x, 180))
        d.text((x + 74, 720), state, font=disp(36), fill=GOLD_HI)
    for idx, state in enumerate(["idle", "speaking", "hint", "success"]):
        owl = make_owl(state).resize((170, 170))
        x = 240 + idx * 370
        im.alpha_composite(owl, (x, 815))
        d.text((x + 35, 990), state, font=disp(28), fill=GOLD)
    draw_sparkles(d, 1920, 1080, count=110)
    return add_vignette(im, 130)


def prompt_for(asset: str, extra: str) -> str:
    style = (
        "Opulent dark-academia magical museum library game UI, fantasy baroque and Victorian academy style, "
        "deep espresso-brown carved wood, champagne-gold ornaments, warm candlelight, floating golden dust, "
        "premium storybook game art, transparent background for component assets, no text, no watermark."
    )
    return f"{style} Asset: {asset}. {extra}"


def generate_assets() -> None:
    if OUT.exists():
        # Keep the folder but replace generated files from this pack.
        for p in OUT.rglob("*"):
            if p.is_file():
                p.unlink()

    # P0 style samples.
    save_asset(
        make_background("aiw_existing_entry.png", "AI 魔法师 · 风格样张", (50, 32, 18), show_title=True),
        "00_style/aiw_style_reference_screen.png",
        "style_reference_screen",
        "00_style",
        prompt_for("overall style reference", "A full title screen style target for the whole UI asset pack."),
    )
    save_asset(
        make_component_sheet(),
        "00_style/aiw_style_component_sheet.png",
        "style_component_sheet",
        "00_style",
        prompt_for("component style sheet", "Buttons, panels, cards, icons and dialogue bubbles arranged on one artboard."),
    )
    save_asset(
        make_character_sheet(),
        "00_style/aiw_style_character_sheet.png",
        "style_character_sheet",
        "00_style",
        prompt_for("character style sheet", "AI wizard mentor and magical owl familiar state variants."),
    )

    # P1 backgrounds.
    bg_specs = [
        ("entry_hall", "aiw_existing_entry.png", "入口页背景", (44, 25, 10)),
        ("explore_stellar_corridor", "ref_02_explore_style.png", "探索页背景", (24, 25, 36)),
        ("lesson_workspace", "ref_01_entry_style.png", "任务工作区背景", (12, 33, 28)),
        ("role_story_archive", "ref_05_story_style.png", "角色故事背景", (20, 19, 25)),
        ("reward_modal_dim", "ref_03_modal_style.png", "奖励弹窗背景", (30, 18, 12)),
    ]
    for asset_id, ref, title, tone in bg_specs:
        save_asset(
            make_background(ref, title, tone),
            f"01_backgrounds/{asset_id}.png",
            asset_id,
            "01_backgrounds",
            prompt_for(asset_id, "16:9 background layer, no UI panels and no text."),
        )

    # Title.
    save_asset(
        make_title_layer(),
        "02_titles/aiw_title_gold.png",
        "aiw_title_gold",
        "02_titles",
        prompt_for("luminous title layer", 'Text layer reading "AI魔法师", glowing ornate serif gold typography.'),
        "Contains title text intentionally.",
    )

    # Characters.
    for state in ["idle", "think", "happy", "speaking", "warning"]:
        save_asset(
            make_wizard_variant(state),
            f"03_characters/wizard/aiw_wizard_{state}.png",
            f"aiw_wizard_{state}",
            "03_characters",
            prompt_for(f"AI wizard mentor {state}", "Full-body white-haired AI wizard mentor, elegant white-black robe, transparent background."),
            "Preview variant derived from provided reference cutout; regenerate as native transparent art for production.",
        )
    for state in ["idle", "speaking", "hint", "success"]:
        save_asset(
            make_owl(state),
            f"03_characters/owl/aiw_owl_{state}.png",
            f"aiw_owl_{state}",
            "03_characters",
            prompt_for(f"magical owl familiar {state}", "Friendly scholar owl familiar made of warm paper and golden light, transparent background."),
        )

    # Landmarks.
    landmark_specs = [
        ("星辉回廊", "star"), ("数组背包", "book"), ("条件之门", "lock"), ("白金试炼", "star"),
        ("HTML符文", "scroll"), ("CSS法阵", "star"), ("JS微光", "crystal"), ("卷轴试炼", "scroll"),
        ("循环钟楼", "gear"), ("函数法杖", "quill"), ("数据水晶", "crystal"), ("机关试炼", "gear"),
        ("提示咒语", "quill"), ("智灵对话", "home"), ("自动工坊", "flask"), ("AI大法师试炼", "telescope"),
    ]
    for idx, (name, sym) in enumerate(landmark_specs, start=1):
        save_asset(
            make_landmark(idx, name, sym),
            f"04_landmarks/aiw_level_{idx:02d}_{name}.png",
            f"aiw_level_{idx:02d}",
            "04_landmarks",
            prompt_for(f"level landmark {idx:02d} {name}", "Isolated ornate academy map landmark icon, transparent background."),
        )

    for kind in ["locked", "active", "completed", "trial_glow"]:
        save_asset(
            make_overlay(kind),
            f"05_status_overlays/aiw_overlay_{kind}.png",
            f"aiw_overlay_{kind}",
            "05_status_overlays",
            prompt_for(f"landmark state overlay {kind}", "Transparent overlay for locked, active, completed, or trial state."),
        )

    # HUD icons.
    hud = [("coin", "coin"), ("star_crystal", "crystal"), ("scroll_page", "scroll"), ("energy", "star"), ("plus", "star")]
    for asset_id, sym in hud:
        save_asset(
            make_icon(sym),
            f"06_hud/aiw_hud_{asset_id}.png",
            f"aiw_hud_{asset_id}",
            "06_hud",
            prompt_for(f"HUD icon {asset_id}", "Small resource icon, readable silhouette, transparent background."),
        )

    # Navigation icons.
    nav = [
        ("back", "star"), ("home", "home"), ("settings", "gear"), ("mail", "scroll"),
        ("task", "book"), ("bag", "lock"), ("shop", "coin"), ("activity", "star"),
        ("ranking", "star"), ("role", "home"), ("story", "book"), ("archive", "scroll"),
    ]
    for asset_id, sym in nav:
        save_asset(
            make_icon(sym),
            f"07_navigation/aiw_nav_{asset_id}.png",
            f"aiw_nav_{asset_id}",
            "07_navigation",
            prompt_for(f"navigation icon {asset_id}", "Ornate brass line icon, transparent background."),
        )

    # Buttons.
    for kind in ["primary", "secondary", "danger"]:
        for state in ["normal", "hover", "pressed", "disabled"]:
            save_asset(
                make_button("", state, kind),
                f"08_buttons/aiw_button_{kind}_{state}.png",
                f"aiw_button_{kind}_{state}",
                "08_buttons",
                prompt_for(f"{kind} button {state}", "Empty center button frame for front-end rendered text, transparent background."),
            )

    # Panels.
    panels = [
        ("mission", (768, 1440), "任务"),
        ("code_editor", (1200, 1440), "符文台"),
        ("explain", (760, 1440), "符文释义"),
        ("voice", (768, 1440), "AI 对话"),
        ("top_bar", (1920, 160), ""),
        ("side_bar", (360, 1440), ""),
    ]
    for asset_id, size, title in panels:
        kind = "code" if asset_id == "code_editor" else "voice" if asset_id == "voice" else "mission" if asset_id == "mission" else "default"
        save_asset(
            make_panel(kind, size, title),
            f"09_panels/aiw_panel_{asset_id}.png",
            f"aiw_panel_{asset_id}",
            "09_panels",
            prompt_for(f"UI panel {asset_id}", "Reusable ornate panel frame, transparent background, no content text in final generation."),
            "Preview includes title for visual orientation; production should export textless panel if needed.",
        )

    # Cards.
    cards = [
        ("level_card", "selected"), ("reward_card", "reward"), ("explain_card", "explain"),
        ("item_slot", "slot"), ("avatar_frame", "avatar"), ("difficulty_badge", "difficulty"),
    ]
    for asset_id, kind in cards:
        save_asset(
            make_card(kind),
            f"10_cards/aiw_card_{asset_id}.png",
            f"aiw_card_{asset_id}",
            "10_cards",
            prompt_for(f"card component {asset_id}", "Reusable empty card or slot frame, transparent background."),
        )

    # Dialogue.
    dialogue = ["owl_bubble", "ai_bubble", "user_bubble", "mic_normal", "mic_active", "mic_disabled"]
    for asset_id in dialogue:
        save_asset(
            make_dialogue(asset_id),
            f"11_dialogue/aiw_dialogue_{asset_id}.png",
            f"aiw_dialogue_{asset_id}",
            "11_dialogue",
            prompt_for(f"dialogue component {asset_id}", "Speech bubble or microphone button asset, transparent background."),
        )

    # Progress.
    progress = ["progress_bar", "xp_bar", "wax_seal", "seal_lock", "selection_frame"]
    for asset_id in progress:
        save_asset(
            make_progress(asset_id),
            f"12_progress/aiw_progress_{asset_id}.png",
            f"aiw_progress_{asset_id}",
            "12_progress",
            prompt_for(f"progress component {asset_id}", "Progress, seal, lock, or selected highlight overlay."),
        )

    # Rewards.
    rewards = [
        ("star_crystal", "crystal"), ("hint_ticket", "scroll"), ("coin", "coin"), ("white_rose", "star"),
        ("character_shard", "home"), ("key", "lock"), ("quill", "quill"), ("scroll", "scroll"),
        ("oil_lamp", "flask"), ("magic_book", "book"), ("rune_stone", "crystal"), ("wax_seal", "star"),
    ]
    for asset_id, sym in rewards:
        save_asset(
            make_reward(sym),
            f"13_rewards/aiw_reward_{asset_id}.png",
            f"aiw_reward_{asset_id}",
            "13_rewards",
            prompt_for(f"reward icon {asset_id}", "Inventory reward icon, transparent background, no text."),
        )

    # Role avatars.
    for role in ["teacher", "student", "admin"]:
        for state in ["default", "selected", "locked", "speaking"]:
            save_asset(
                make_avatar(role, state),
                f"14_role_avatars/aiw_avatar_{role}_{state}.png",
                f"aiw_avatar_{role}_{state}",
                "14_role_avatars",
                prompt_for(f"{role} role avatar {state}", "Circular fantasy academy role avatar, transparent background."),
            )

    write_manifest()
    make_contact_sheet()


def write_manifest() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    csv_path = OUT / "aiw_asset_manifest.csv"
    json_path = OUT / "aiw_asset_manifest.json"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["id", "category", "path", "size", "prompt", "notes"])
        writer.writeheader()
        writer.writerows(manifest)
    json_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


def make_contact_sheet() -> None:
    thumbs: list[tuple[str, Image.Image]] = []
    for item in manifest:
        if item["category"] in {"00_style", "01_backgrounds"}:
            continue
        p = ROOT / item["path"]
        im = Image.open(p).convert("RGBA")
        canvas = Image.new("RGBA", (180, 180), (18, 12, 8, 255))
        im.thumbnail((150, 150), Image.Resampling.LANCZOS)
        canvas.alpha_composite(im, ((180 - im.size[0]) // 2, (180 - im.size[1]) // 2))
        thumbs.append((item["id"], canvas.convert("RGB")))

    cols = 6
    cell_w, cell_h = 230, 230
    rows = math.ceil(len(thumbs) / cols)
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h + 90), (18, 12, 8))
    d = ImageDraw.Draw(sheet)
    d.text((28, 22), f"AI 魔法师完整分层资产总览 · {len(manifest)} assets", font=cn(36), fill=GOLD_HI)
    for idx, (name, im) in enumerate(thumbs):
        x = (idx % cols) * cell_w + 25
        y = (idx // cols) * cell_h + 90
        sheet.paste(im, (x, y))
        d.text((x, y + 184), name[:20], font=hei(15), fill=(234, 210, 160))
    sheet.save(OUT / "aiw_full_asset_contact_sheet.jpg", quality=92)


if __name__ == "__main__":
    generate_assets()
    print(f"Generated {len(manifest)} assets in {OUT}")

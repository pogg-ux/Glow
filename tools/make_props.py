"""Make the fictional demo props for Glow (design brief section 9).

Writes to docs/props/:
  med-label.png         sharp medication label (made-up drug, no real brands)
  med-label-BLURRY.png  the same label, blurred until unreadable (no-guess test)
  med-label.txt         the exact printed text, line by line (expected read)

Run from the repo root:
  uv run --with pillow python tools/make_props.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parent.parent / "docs" / "props"
FONT_DIR = Path("C:/Windows/Fonts")

# (text, bold, size). Fictional: made-up drug, "DEMO" pharmacy, 555-01xx phone (reserved for fiction).
LINES = [
    ("DEMO PHARMACY", True, 34),
    ("Rx No. 4471", False, 30),
    ("ZENTROLIX 250 mg tablets", True, 46),
    ("Take 1 tablet by mouth twice daily with food for 10 days.", False, 34),
    ("Do not take more than 2 tablets in 24 hours.", False, 34),
    ("Do not drink alcohol while taking this medicine.", False, 34),
    ("May cause drowsiness.", False, 34),
    ("Qty: 20 tablets", False, 30),
    ("Refills: 2", False, 30),
    ("Exp: 12/7/2026", False, 30),
    ("Questions? Call (555) 010-4477", False, 30),
]

W, H = 1400, 900
LABEL = (90, 80, W - 90, H - 80)


def font(bold: bool, size: int) -> ImageFont.FreeTypeFont:
    name = "arialbd.ttf" if bold else "arial.ttf"
    path = FONT_DIR / name
    if not path.exists():
        raise FileNotFoundError(f"Font not found: {path}")
    return ImageFont.truetype(str(path), size)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    # Light table-top background, white label with a thin border and a blue band at the top.
    img = Image.new("RGB", (W, H), (196, 190, 178))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(
        LABEL, radius=24, fill=(252, 252, 248), outline=(120, 120, 120), width=3
    )
    d.rectangle(
        (LABEL[0] + 3, LABEL[1] + 3, LABEL[2] - 3, LABEL[1] + 70), fill=(36, 84, 160)
    )

    y = LABEL[1] + 16
    for i, (text, bold, size) in enumerate(LINES):
        color = (255, 255, 255) if i == 0 else (20, 20, 20)
        d.text((LABEL[0] + 40, y), text, font=font(bold, size), fill=color)
        y += int(size * 1.55) if i else 84

    if y > LABEL[3]:
        raise RuntimeError(f"Text overflows the label (y={y} > {LABEL[3]})")

    sharp = OUT / "med-label.png"
    img.save(sharp)
    img.filter(ImageFilter.GaussianBlur(radius=14)).save(OUT / "med-label-BLURRY.png")
    (OUT / "med-label.txt").write_text(
        "\n".join(t for t, _, _ in LINES) + "\n", encoding="utf-8"
    )
    print(f"wrote {sharp}, med-label-BLURRY.png, med-label.txt in {OUT}")


if __name__ == "__main__":
    main()

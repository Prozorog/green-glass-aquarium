# Green Glass 2.2 evidence: the before/after sheet, the reference pairing and the p22 eye-check crops.
# Usage: python -I tools/evidence22.py
from pathlib import Path
from PIL import Image, ImageDraw

qa, stills, crops, before = Path("qa"), Path("stills"), Path("qa/crops"), Path("qa/p21-stills")


def rgb(file):
    with Image.open(file) as image:
        return image.convert("RGB")


def thumb(im, width):
    return im.resize((width, round(im.height * width / im.width)), Image.Resampling.LANCZOS)


def montage(images, cols, title_height=22, gap=4):
    w = max(im.width for _, im in images); h = max(im.height for _, im in images)
    rows = -(-len(images) // cols)
    result = Image.new("RGB", (cols * (w + gap) - gap, rows * (h + title_height + gap) - gap), "#e9ebdf")
    draw = ImageDraw.Draw(result)
    for i, (label, im) in enumerate(images):
        x, y = (i % cols) * (w + gap), (i // cols) * (h + title_height + gap)
        draw.text((x + 8, y + 5), label, fill="#34432c"); result.paste(im, (x, y + title_height))
    return result


def crop(name, box):
    im = rgb(stills / (name + ".png"))
    if im.size != (1920, 1080):
        raise ValueError(f"{name} is {im.size}, expected 1920 x 1080")
    return im.crop(box)


def save(name, image):
    crops.mkdir(parents=True, exist_ok=True); image.save(crops / ("p22-" + name + ".png"), compress_level=4)


pairs = []
for name in ["wide", "front-wide", "tree-close", "waterline"]:
    pairs += [(f"2.1: {name}", thumb(rgb(before / f"{name}.png"), 960)), (f"2.2: {name}", thumb(rgb(stills / f"{name}.png"), 960))]
montage(pairs, 2).save(qa / "before-after-22.png", compress_level=4)

wide = rgb(stills / "wide.png"); ref = rgb("ref/backdrop/ref-backdrop-table.webp")
ref = ref.resize((round(ref.width * 1080 / ref.height), 1080), Image.Resampling.LANCZOS)
pair = Image.new("RGB", (ref.width + 8 + wide.width, 1106), "#e9ebdf"); pair.paste(ref, (0, 26)); pair.paste(wide, (ref.width + 8, 26))
d = ImageDraw.Draw(pair); d.text((8, 7), "Reference photo", fill="#34432c"); d.text((ref.width + 16, 7), "Green Glass 2.2, Wide at 13:00", fill="#34432c")
pair.save(qa / "compare-backdrop.png", compress_level=4)

save("01-wide", montage([("Wide at 13:00, 100 %", crop("wide", (400, 40, 1540, 1040)))], 1))
save("02-root-mass", montage([("Root mass", crop("root-mass", (0, 0, 1440, 1080))), ("Tree and mossy arm", crop("tree-close", (420, 220, 1500, 1000)))], 2))
save("03-moss-hill", montage([("Moss hill over its stone", crop("moss-hill", (240, 60, 1680, 900)))], 1))
save("04-waterline", montage([("Waterline: branches cross the surface", crop("waterline", (900, 200, 1920, 880))),
                              ("Inside looking up: Snell's window", crop("inside-up", (300, 0, 1500, 760)))], 2))
save("05-clarity", montage([("Front wide", thumb(rgb(stills / "front-wide.png"), 960)), ("Three-quarter left", thumb(rgb(stills / "three-quarter-left.png"), 960))], 2))
save("06-studio", montage([(p.stem, thumb(rgb(p), 720)) for p in sorted(Path("qa/fish").glob("*.png"))], 2))
save("07-schools", montage([("Rummy-nose school", crop("rummy-school", (360, 140, 1560, 900))), ("Harlequins, close", crop("rasbora-close", (360, 140, 1560, 900)))], 2))
save("08-oto", montage([("Otocinclus", crop("oto-glass", (360, 140, 1560, 900)))], 1))
ui = Path("qa/.work/ui")
if ui.exists():
    save("09-interface", montage([("Wide with the dock", thumb(rgb(ui / "wide.png"), 960)), ("Time panel", thumb(rgb(ui / "time.png"), 960)),
                                  ("Feeding", thumb(rgb(ui / "feed.png"), 960)), ("Phone", rgb(ui / "phone.png").resize((246, 532)))], 2))
print("ok")

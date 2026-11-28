# Green Glass 2.1 evidence: the comparison sheets, the day-lapse strip and the p21 eye-check crops.
# Usage: python -I tools/evidence21.py
import json
from pathlib import Path
from PIL import Image, ImageDraw

qa = Path("qa")
work = qa / ".work"
stills = Path("stills")
crops = qa / "crops"
before = qa / "p2-stills"


def rgb(file):
    with Image.open(file) as image:
        return image.convert("RGB")


def thumb(im, width):
    return im.resize((width, round(im.height * width / im.width)), Image.Resampling.LANCZOS)


def fit_height(im, height):
    return im.resize((round(im.width * height / im.height), height), Image.Resampling.LANCZOS)


def montage(images, cols, title_height=22, gap=4):
    w = max(im.width for _, im in images)
    h = max(im.height for _, im in images)
    rows = -(-len(images) // cols)
    result = Image.new("RGB", (cols * (w + gap) - gap, rows * (h + title_height + gap) - gap), "#e9ebdf")
    draw = ImageDraw.Draw(result)
    for i, (label, im) in enumerate(images):
        x, y = (i % cols) * (w + gap), (i // cols) * (h + title_height + gap)
        draw.text((x + 8, y + 5), label, fill="#34432c")
        result.paste(im, (x, y + title_height))
    return result


def crop(name, box):
    im = rgb(stills / (name + ".png"))
    if im.size != (1920, 1080):
        raise ValueError(f"{name} is {im.size}, expected 1920 x 1080")
    return im.crop(box)


def save(name, image):
    image.save(crops / ("p21-" + name + ".png"), compress_level=4)


def comparisons():
    wide = rgb(stills / "wide.png")
    reference = fit_height(rgb("ref/backdrop/ref-backdrop-table.webp"), 1080)
    pair = Image.new("RGB", (reference.width + 8 + wide.width, 1080 + 26), "#e9ebdf")
    pair.paste(reference, (0, 26))
    pair.paste(wide, (reference.width + 8, 26))
    draw = ImageDraw.Draw(pair)
    draw.text((8, 7), "Reference photo", fill="#34432c")
    draw.text((reference.width + 16, 7), "Green Glass 2.1, Wide at 13:00", fill="#34432c")
    pair.save(qa / "compare-backdrop.png", compress_level=4)

    hours = ["0700", "1000", "1300", "1700", "1930", "2300"]
    strip = Image.new("RGB", (1920 * len(hours), 1080))
    for i, hour in enumerate(hours):
        frame = rgb(work / "day21" / f"wide@{hour}.png")
        if frame.size != (1920, 1080):
            raise ValueError("Expected a native 1920 by 1080 day-lapse frame")
        strip.paste(frame, (1920 * i, 0))
    strip.save(stills / "daylapse-strip.png", compress_level=4)

    pairs = []
    for name in ["front-wide", "three-quarter", "school-inside"]:
        pairs += [(f"Phase 2: {name}", thumb(rgb(before / f"{name}.png"), 960)),
                  (f"2.1: {name}", thumb(rgb(stills / f"{name}.png"), 960))]
    montage(pairs, 2).save(qa / "before-after-21.png", compress_level=4)


def species_crops():
    fish = json.loads((work / "fw" / "fish-on-screen.json").read_text())["front-wide"]
    shot = rgb(work / "fw" / "front-wide.png")

    def nearest(kind):
        on = [f for f in fish[kind] if 130 < f[0] < 1790 and 95 < f[1] < 985]
        return min(on, key=lambda f: f[2])

    # Species index, fish index (None for the nearest one) and label.
    picks = [(1, None, "Harlequin rasbora: the black wedge"), (3, 1, "Honey gourami (male): the feelers"),
             (4, None, "Panda corydoras: the mask"), (6, None, "Rummy-nose tetra: red head, barred tail"),
             (7, 0, "Otocinclus on the front glass"), (0, None, "Cardinal tetra")]
    panels = []
    for kind, index, label in picks:
        x, y, _ = fish[kind][index] if index is not None else nearest(kind)
        x, y = round(x), round(y)
        panels.append((label, shot.crop((x - 130, y - 95, x + 130, y + 95))))
    save("05-species-front-wide", montage(panels, 3))


def eye_check():
    crops.mkdir(parents=True, exist_ok=True)
    save("01-wide", montage([("Wide at 13:00, 100 %", crop("wide", (330, 30, 1590, 1050)))], 1))
    save("02-root", montage([("Waterline: the root crossing the surface", crop("waterline", (1100, 260, 1920, 860))),
                             ("Tree and mossy arm", crop("tree-close", (620, 0, 1440, 600)))], 2))
    save("03-inside", montage([("Inside, looking up", crop("inside-up", (360, 0, 1320, 640))),
                               ("Crown shade and caustics", crop("dappled", (720, 300, 1680, 940)))], 2))
    save("04-soil-stones", montage([("Soil and sand path through the glass", crop("soil-front", (360, 180, 1320, 900))),
                                    ("Stones", crop("stones-close", (560, 260, 1520, 980)))], 2))
    species_crops()
    sheets = sorted(Path("qa/fish").glob("*.png"))
    save("06-studio", montage([(p.stem, thumb(rgb(p), 720)) for p in sheets], 2))
    save("07-schools", montage([("40 cardinals", crop("cardinal-school", (360, 140, 1560, 900))),
                                ("Rummy-nose school", crop("rummy-school", (360, 140, 1560, 900)))], 2))
    save("08-orbit", montage([(f"{n} (50 %)", thumb(rgb(stills / f"{n}.png"), 960))
                              for n in ["three-quarter-left", "three-quarter-right", "orbit-limit", "top"]], 2))
    save("09-walls", montage([(label, thumb(rgb(stills / f"{n}.png"), 960)) for n, label in
                              [("morning-wall", "08:30"), ("golden-wall", "18:30"), ("night-wall", "23:00"),
                               ("rain-wall", "16:00, rain")]], 2))
    caustics = [(f"Soil caustics, water time {2 + i * .3:.1f} s", rgb(work / f"p21-caustics-{i}.png").crop((560, 700, 1200, 960)))
                for i in range(3)]
    grazing = rgb(work / "g4b" / "orbit-315-35-1.16.png").crop((698, 405, 1338, 665))
    save("10-motion-glass", montage(caustics + [("Pane at yaw 315 / pitch 35 (was a doubled outline)", grazing)], 2))


comparisons()
eye_check()
print("ok")

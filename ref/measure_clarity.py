"""Clarity metrics for the front wide shot of the planted tank. Version 1.0 (2026-11-29).

Phase 2.1 put a bright plaster wall behind the tank. The back plants turned pale and milky
against it, and the user said the front looks "too murky". These metrics catch that wash-out.

Usage:
  python -I measure_clarity.py STILL.png --box x0,y0,x1,y1 [STILL2.png --box ...]

--box is the tank interior in the still's own pixels:
  left/right = inner faces of the side glass,
  top        = just below the water line (exclude the band under the rim),
  bottom     = the front top edge of the substrate (exclude the soil cross-section).
The crop is resized to 730 px wide before measuring.

Classes, on hue 65-170 deg ("plant hues"):
  plant  = saturation > .08 and value > .15
  pastel = saturation .08-.30 and value > .55  (washed-out, milky greens)

Calibration:
  ref/backdrop/ref-backdrop-table.webp --box 88,600,645,985   PASS (pastel .029, pastel/plant .082, plant sat .50)
  ref/frames/ref-t00-front-wide.png    --box 30,75,760,415    PASS (pastel .006, pastel/plant .013, plant sat .57)
  ref/frames/ref-t08-front-ui-bar.png  --box 30,60,758,405    PASS
  ref/frames/ref-t04-three-quarter.png --box 40,90,720,440    PASS
  phase 2   stills/front-wide.png      --box 80,164,1840,938   FAIL (plant sat .31: grey-green, flat)
  phase 2.1 stills/front-wide.png      --box 85,200,1835,930   FAIL (pastel .070, pastel/plant .142: milky)
"""
import sys
import numpy as np
from PIL import Image

# name: (low, high, must_pass)
BOUNDS = {
    "pastel_share":     (0.0, 0.035, True),   # milky greens as a share of the whole interior
    "pastel_per_plant": (0.0, 0.090, True),   # milky greens as a share of all plant pixels
    "plant_sat":        (0.45, 0.75, True),   # median saturation of plant pixels
    "plant_val":        (0.28, 0.55, False),  # median value of plant pixels
    "green_hue":        (86.0, 110.0, True),  # median hue of saturated greens
}


def hsv(a):
    mx = a.max(-1)
    mn = a.min(-1)
    d = mx - mn
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.zeros_like(mx)
    m = d > 1e-6
    rm = m & (mx == r)
    gm = m & (mx == g) & ~rm
    bm = m & ~rm & ~gm
    h[rm] = ((g - b)[rm] / d[rm]) % 6
    h[gm] = (b - r)[gm] / d[gm] + 2
    h[bm] = (r - g)[bm] / d[bm] + 4
    return h * 60.0, np.where(mx > 0, d / np.maximum(mx, 1e-6), 0), mx


def measure(path, box):
    im = Image.open(path).convert("RGB").crop(box)
    if im.width != 730:
        im = im.resize((730, max(1, round(im.height * 730 / im.width))), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255.0
    h, s, v = hsv(a)
    hue = (h >= 65) & (h <= 170)
    plant = hue & (s > 0.08) & (v > 0.15)
    pastel = hue & (s > 0.08) & (s <= 0.30) & (v > 0.55)
    green = hue & (s > 0.30) & (v > 0.22)
    return {
        "pastel_share": float(pastel.mean()),
        "pastel_per_plant": float(pastel.sum() / max(1, plant.sum())),
        "plant_sat": float(np.median(s[plant])) if plant.any() else -1.0,
        "plant_val": float(np.median(v[plant])) if plant.any() else -1.0,
        "green_hue": float(np.median(h[green])) if green.any() else -1.0,
    }


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    jobs, i = [], 0
    while i < len(argv):
        if i + 2 >= len(argv) or argv[i + 1] != "--box":
            print("each still needs --box x0,y0,x1,y1")
            return 2
        jobs.append((argv[i], tuple(int(float(x)) for x in argv[i + 2].split(","))))
        i += 3
    worst = 0
    for p, box in jobs:
        m = measure(p, box)
        must, other = [], []
        print(f"\n{p}  box={box}")
        for k, (lo, hi, mp) in BOUNDS.items():
            ok = lo <= m[k] <= hi
            print(f"  {k:17s} {m[k]:8.4f}   [{lo}, {hi}]  {'ok' if ok else ('MUST_PASS miss' if mp else 'miss')}")
            if not ok:
                (must if mp else other).append(k)
        verdict = "PASS" if not must else "FAIL"
        print(f"  -> {verdict}  must_pass_misses={must}  other_misses={other}")
        worst = max(worst, 0 if verdict == "PASS" else 1)
    return worst


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

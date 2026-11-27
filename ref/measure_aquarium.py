"""Look metrics for the front wide shot of the planted tank. Version 1.1 (2026-11-28).

v1.1: dark_share is now MUST_PASS with a lower bound of .21, and lum_sd needs at least .16.
The phase 1 build passed v1.0 at the very edge (dark .19, lum_sd .142) and looked flat-lit.

Usage:
  python -I measure_aquarium.py STILL.png --box x0,y0,x1,y1 [STILL2.png --box ...]

--box is the tank interior in the still's own pixels:
  left/right = inner faces of the side glass,
  top        = just below the water line (exclude the lid/light bar),
  bottom     = the front top edge of the substrate (exclude the soil cross-section and the cabinet).
The crop is resized to 730 px wide before measuring, the same scale as the calibration frames.

Calibration (reference frames in ref/frames, boxes below) - all three pass:
  ref-t00-front-wide.png      --box 30,75,760,415
  ref-t08-front-ui-bar.png    --box 30,60,758,405
  ref-t04-three-quarter.png   --box 40,90,720,440
Measured on them: green .27-.30, open-water grey .26-.35, dark .25-.30, lum mean .32-.34, lum sd .18-.19,
green hue 95-98 deg, green sat .60-.61, green value .43-.44, lap .068-.077, speckle .008-.013, water tint R-B 7-10.
"""
import sys
import numpy as np
from PIL import Image

# name: (low, high, must_pass)
BOUNDS = {
    "green_share":     (0.22, 0.38, True),   # lit plants
    "openwater_share": (0.18, 0.42, True),   # clear water seen against the neutral room (not a packed jungle)
    "dark_share":      (0.21, 0.37, True),   # depth between plants, wood, soil shadows (v1.1: raised, MUST)
    "lum_mean":        (0.26, 0.40, False),
    "lum_sd":          (0.16, 0.23, True),   # light contrast (v1.1: raised from .14)
    "green_hue":       (86.0, 110.0, True),  # yellow-green plants, not teal, not olive
    "green_sat":       (0.48, 0.74, False),
    "green_val":       (0.35, 0.53, False),
    "lap_mean":        (0.055, 0.100, True), # fine plant detail at this scale
    "speckle":         (0.0, 0.022, True),   # upper bound on pixel noise / glitter / grid lines
    "water_tint_rb":   (-4.0, 18.0, True),   # open water stays neutral, no teal or blue cast
}


def hsv(a):
    a = a.astype(np.float32) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1)
    mn = a.min(-1)
    d = mx - mn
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
    a = np.array(im)
    h, s, v = hsv(a)
    green = (h >= 65) & (h <= 170) & (s > 0.30) & (v > 0.22)
    openw = (s < 0.14) & (v >= 0.38) & (v <= 0.80)
    dark = v < 0.20
    lum = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]) / 255.0
    lap = np.abs(4 * lum[1:-1, 1:-1] - lum[:-2, 1:-1] - lum[2:, 1:-1] - lum[1:-1, :-2] - lum[1:-1, 2:])
    win = np.lib.stride_tricks.sliding_window_view(lum, (3, 3)).reshape(lum.shape[0] - 2, lum.shape[1] - 2, 9)
    speckle = (np.abs(lum[1:-1, 1:-1] - np.median(win, -1)) > 0.12).mean()
    ow = a[openw].astype(np.float32)
    out = {
        "green_share": green.mean(),
        "openwater_share": openw.mean(),
        "dark_share": dark.mean(),
        "lum_mean": lum.mean(),
        "lum_sd": lum.std(),
        "green_hue": float(np.median(h[green])) if green.any() else -1.0,
        "green_sat": float(np.median(s[green])) if green.any() else -1.0,
        "green_val": float(np.median(v[green])) if green.any() else -1.0,
        "lap_mean": lap.mean(),
        "speckle": speckle,
        "water_tint_rb": float(np.median(ow[:, 0]) - np.median(ow[:, 2])) if len(ow) > 50 else 99.0,
    }
    return out


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    jobs = []
    i = 0
    while i < len(argv):
        p = argv[i]
        if i + 2 >= len(argv) or argv[i + 1] != "--box":
            print("each still needs --box x0,y0,x1,y1")
            return 2
        box = tuple(int(float(x)) for x in argv[i + 2].split(","))
        jobs.append((p, box))
        i += 3
    worst = 0
    for p, box in jobs:
        m = measure(p, box)
        misses, must = [], []
        print(f"\n{p}  box={box}")
        for k, (lo, hi, mp) in BOUNDS.items():
            val = m[k]
            ok = lo <= val <= hi
            flag = "ok " if ok else ("MUST_PASS miss" if mp else "miss")
            print(f"  {k:16s} {val:8.4f}   [{lo}, {hi}]  {flag}")
            if not ok:
                (must if mp else misses).append(k)
        verdict = "PASS" if not must and len(must) + len(misses) <= 2 else "FAIL"
        print(f"  -> {verdict}  must_pass_misses={must}  other_misses={misses}")
        worst = max(worst, 0 if verdict == "PASS" else 1)
    return worst


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

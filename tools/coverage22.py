"""Emersed coverage: of the pixels above the tank rim that belong to the root and tree (not the wall),
the share that is green (moss, grass, ferns, leaves). Usage: python -I tools/coverage22.py still.png rimY [x0 x1]"""
import sys, colorsys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); rim = int(sys.argv[2])
x0, x1 = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, im.width)
px = im.load(); subject = green = 0
for y in range(0, rim):
    for x in range(x0, x1):
        r, g, b = (c / 255 for c in px[x, y]); h, s, v = colorsys.rgb_to_hsv(r, g, b)
        wall = s < 0.17
        if wall: continue
        subject += 1
        if 0.17 < h < 0.42 and s > 0.28 and g > r: green += 1
print({'subject': subject, 'green': green, 'coverage': round(green / max(1, subject), 4)})

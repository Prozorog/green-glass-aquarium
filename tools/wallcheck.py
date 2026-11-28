"""Median HSV readings of screen regions. Usage: python tools/wallcheck.py image.png regions.json -> JSON on stdout.
regions.json maps a name to a polygon of [x, y] screen points (CSS px, DPR 1)."""
import colorsys, json, sys
from PIL import Image, ImageDraw

image = Image.open(sys.argv[1]).convert('RGB')
regions = json.load(open(sys.argv[2]))
result = {}
for name, poly in regions.items():
    mask = Image.new('L', image.size, 0)
    ImageDraw.Draw(mask).polygon([tuple(p) for p in poly], fill=255)
    box = mask.getbbox()
    if not box:
        result[name] = None
        continue
    crop, m = image.crop(box), mask.crop(box)
    values, hues, sats = [], [], []
    for (r, g, b), keep in zip(crop.getdata(), m.getdata()):
        if not keep:
            continue
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        values.append(v); sats.append(s)
        if s > .02:
            hues.append(h * 360)
    med = lambda a: sorted(a)[len(a) // 2] if a else None
    result[name] = {'V': round(med(values), 4), 'S': round(med(sats), 4), 'H': round(med(hues), 1) if hues else None,
                    'clipped': round(sum(v >= .995 for v in values) / max(1, len(values)), 4), 'pixels': len(values)}
peak = (result.get('peak') or {}).get('V')
if peak:
    for name in ('corner', 'beside'):
        if result.get(name):
            result[name + '/peak'] = round(result[name]['V'] / peak, 3)
print(json.dumps(result))

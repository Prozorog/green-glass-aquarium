"""Median hue of the green pixels in screen boxes. Usage: python -I tools/greenhue.py image.png name=x0,y0,x1,y1 ..."""
import colorsys, json, sys
from PIL import Image

image = Image.open(sys.argv[1]).convert('RGB')
result = {}
for spec in sys.argv[2:]:
    name, box = spec.split('=')
    hues = []
    for r, g, b in image.crop(tuple(int(v) for v in box.split(','))).get_flattened_data():
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if s > .2 and v > .12 and 50 <= h * 360 <= 170:
            hues.append(h * 360)
    hues.sort()
    result[name] = {'H': round(hues[len(hues) // 2], 1) if hues else None, 'pixels': len(hues)}
print(json.dumps(result))

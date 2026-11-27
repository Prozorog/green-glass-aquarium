import json
import math
import re
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw

qa = Path("qa")
work = qa / ".work"
stills = Path("stills")
ids = ["cardinal-tetra", "harlequin-rasbora", "glass-catfish", "honey-gourami", "corydoras", "amano-shrimp"]

def rgb(file):
    with Image.open(file) as image:
        return image.convert("RGB")

def thumb(im, width):
    return im.resize((width, round(im.height * width / im.width)), Image.Resampling.LANCZOS)

def montage(images, cols, title_height=22, gap=4):
    w = max(im.width for _, im in images)
    h = max(im.height for _, im in images)
    rows = math.ceil(len(images) / cols)
    result = Image.new("RGB", (cols * (w + gap) - gap, rows * (h + title_height + gap) - gap), "#e9ebdf")
    draw = ImageDraw.Draw(result)
    for i, (label, im) in enumerate(images):
        x, y = (i % cols) * (w + gap), (i // cols) * (h + title_height + gap)
        if title_height:
            draw.text((x+8, y+3), label, fill="#34432c")
        result.paste(im, (x, y + title_height))
    return result

def wide():
    report = json.loads((qa / "wide.json").read_text())
    args = [sys.executable, "-I", "ref/measure_aquarium.py"]
    for name, box in report["boxes"].items():
        args += [str(stills / (name+".png")), "--box", ",".join(map(str, box))]
    run = subprocess.run(args, capture_output=True, text=True)
    print(run.stdout)
    values = {}
    for part in run.stdout.strip().split("\n\n"):
        rows = part.strip().splitlines()
        if not rows: continue
        name = Path(rows[0].split()[0]).stem
        values[name] = {"metrics": {}, "verdict": "PASS" if "-> PASS" in part else "FAIL"}
        for line in rows[1:]:
            match = re.match(r"\s+(\w+)\s+([-\d.]+)\s+\[([^,]+), ([^\]]+)\]\s+(.*)", line)
            if match:
                key, value, low, high, flag = match.groups()
                values[name]["metrics"][key] = [float(value), float(low), float(high), flag.strip()]
    (qa/"look.json").write_text(json.dumps(values, indent=2))
    ref = rgb("ref/frames/ref-t00-front-wide.png")
    front = rgb(stills/"front-wide.png")
    local = front.resize((round(front.width*ref.height/front.height), ref.height), Image.Resampling.LANCZOS)
    out = Image.new("RGB", (ref.width+local.width+6, ref.height+25), "#e9ebdf")
    labels = ImageDraw.Draw(out)
    labels.text((9,6), "Recording reference  /  00:00", fill="#34432c")
    labels.text((ref.width+15,6), "Procedural aquarium  /  front", fill="#34432c")
    out.paste(ref,(0,25));out.paste(local,(ref.width+6,25))
    out.save(qa/"compare-front.png")
    thumb(front,1100).save(work/"wide-preview.jpg",quality=92)

def full():
    names = ["front-wide","three-quarter","carpet-close","moss-shrimp","school-inside","follow-rasbora","feed-frenzy","night"]
    montage([(n,thumb(rgb(stills/(n+".png")),510)) for n in names],2).save(work/"stills-preview.jpg",quality=90)
    montage([(n,thumb(rgb(qa/"fish"/(n+".png")),560)) for n in ids],2).save(work/"species-preview.jpg",quality=93)
    for series,count,cols,dt in [("feed",6,3,1),("glide",8,4,2),("follow",4,2,1)]:
        shots=[(str(i*dt)+" s",rgb(work/(series+"-"+str(i)+".png"))) for i in range(count)]
        contact=montage(shots,cols)
        contact.save(qa/"live"/(series+".png"),compress_level=4)
        thumb(contact,1200).save(work/(series+"-preview.jpg"),quality=91)
    def crop(name,source,box):
        rgb(source).crop(box).save(qa/"crops"/(name+".png"))
    crop("01-planted-islands",stills/"front-wide.png",(480,300,1420,860))
    crop("02-open-water",stills/"front-wide.png",(850,230,1120,438))
    crop("03-moss",stills/"moss-shrimp.png",(490,450,1230,1000))
    crop("04-bark",stills/"front-wide.png",(382,290,686,750))
    crop("05-slate",stills/"front-wide.png",(1035,640,1345,844))
    crop("06-carpet",stills/"carpet-close.png",(740,623,1390,1020))
    animals=[(name,rgb(work/("follow-"+name+".png")).crop((590,350,1330,740))) for name in ids]
    montage(animals,2).save(qa/"crops/07-follow-species.png")
    montage([(str(i)+" s",rgb(work/("feed-"+str(i)+".png")).crop((1070,685,1340,885))) for i in [0,3]],2).save(qa/"crops/08-caustic-light.png")
    crop("09-moonlight",stills/"night.png",(530,315,1390,815))
    ui=rgb(work/"ui.png")
    dock_bounds=(648,945,1273,1046)
    states=montage([("Dock",ui.crop(dock_bounds)),("Hover",rgb(work/"hover.png").crop(dock_bounds)),("Pressed",rgb(work/"press.png").crop(dock_bounds))],1)
    drawer=rgb(work/"drawer.png").crop((1510,480,1890,985))
    controls=Image.new("RGB",(states.width+drawer.width+6,max(states.height,drawer.height)),"#e9ebdf")
    controls.paste(states,(0,0));controls.paste(drawer,(states.width+6,0));controls.save(qa/"crops/10-controls.png")
    thumb(ui,1100).save(work/"ui-preview.jpg",quality=93)
    montage([(f.stem,thumb(rgb(f),350)) for f in sorted((qa/"crops").glob("*.png"))],3).save(work/"crops-preview.jpg",quality=92)

if sys.argv[-1]=="wide": wide()
else: full()

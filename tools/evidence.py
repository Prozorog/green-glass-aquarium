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

def water_preview():
    names = ["front-wide", "side-glass", "surface-under", "rays-motes", "water-off", "water-on", "carpet-close", "moss-shrimp"]
    montage([(n,thumb(rgb(stills/(n+".png")),410)) for n in names if (stills/(n+".png")).exists()],2).save(work/"p11-preview.jpg",quality=92)

def comparison():
    names = ["front-wide","school-inside","carpet-close","moss-shrimp"]
    pairs = []
    for name in names:
        pairs.append(("Phase 1  /  "+name,thumb(rgb(qa/"p1-stills"/(name+".png")),800)))
        pairs.append(("Phase 1.1  /  "+name,thumb(rgb(stills/(name+".png")),800)))
    montage(pairs,2).save(qa/"before-after.png",compress_level=5)

def water_crops():
    def single(name,source,box):
        rgb(stills/(source+".png")).crop(box).save(qa/"crops"/("p11-"+name+".png"))
    def panels(name,frames,cols=2):
        montage([(label,rgb(path).crop(box)) for label,path,box in frames],cols).save(qa/"crops"/("p11-"+name+".png"))
    single("01-water-depth","rays-motes",(400,190,1500,920))
    single("02-snell-window","surface-under",(340,110,1600,830))
    single("03-waterline","front-wide",(140,129,1770,284))
    panels("04-side-glass",[("Outside corner",stills/"side-glass.png",(120,290,930,810)),("Inside grazing angle",work/"p11-pane-inside.png",(1050,240,1860,760))])
    panels("05-clear-water",[("All water effects off",stills/"water-off.png",(560,280,1340,840)),("All water effects on",stills/"water-on.png",(560,280,1340,840))])
    single("06-living-plants","front-wide",(175,260,790,790))
    panels("07-moss",[("Wood",stills/"moss-shrimp.png",(470,515,1210,1020)),("Slate and carpet",stills/"carpet-close.png",(865,160,1605,665))])
    single("08-driftwood","front-wide",(320,394,1580,843))
    boxes = [("Cardinal","cardinal-tetra"),("Harlequin","harlequin-rasbora"),("Glass catfish","glass-catfish"),("Honey gourami","honey-gourami"),("Corydoras","corydoras"),("Amano","amano-shrimp")]
    panels("09-fish",[(label,qa/"fish"/(slug+".png"),(28,137,403,309)) for label,slug in boxes],2)
    panels("10-four-inside-frames",[("School",stills/"water-on.png",(740,340,1390,785)),("Under surface",stills/"surface-under.png",(640,375,1290,820)),("Motes",stills/"rays-motes.png",(520,240,1170,685)),("Follow",work/"p11-follow-inside.png",(640,320,1290,765))])
    montage([(p.stem,thumb(rgb(p),270)) for p in sorted((qa/"crops").glob("p11-*.png"))],3).save(work/"p11-crops.jpg",quality=93)
    montage([(n,thumb(rgb(qa/"fish"/(n+".png")),465)) for n in ids],2).save(work/"p11-species.jpg",quality=92)

if sys.argv[-1]=="wide": wide()
elif sys.argv[-1]=="preview": water_preview()
elif sys.argv[-1]=="p11":
    full()
    comparison()
    water_crops()
    water_preview()
else: full()

import json
import math
import re
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageStat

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

def wide(report_file="wide.json", look_file="look.json"):
    report = json.loads((qa / report_file).read_text())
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
    (qa/look_file).write_text(json.dumps(values, indent=2))
    ref = rgb("ref/frames/ref-t00-front-wide.png")
    front = rgb(stills/"front-wide.png")
    local = front.resize((round(front.width*ref.height/front.height), ref.height), Image.Resampling.LANCZOS)
    out = Image.new("RGB", (ref.width+local.width+6, ref.height+25), "#e9ebdf")
    labels = ImageDraw.Draw(out)
    labels.text((9,6), "Recording reference  /  00:00", fill="#34432c")
    labels.text((ref.width+15,6), "Procedural aquarium  /  front", fill="#34432c")
    out.paste(ref,(0,25));out.paste(local,(ref.width+6,25))
    out.save(qa/("p2-compare-front.png" if look_file=="p2-look.json" else "compare-front.png"))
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

def phase12():
    crops=qa/"crops"

    def panels(name,frames,cols=2):
        montage([(label,rgb(file).crop(box)) for label,file,box in frames],cols).save(crops/("p12-"+name+".png"))

    names=["front-wide","school-inside","carpet-close","moss-shrimp"]
    comparison=[(version+"  /  "+name,thumb(rgb(folder/(name+".png")),800))
                for name in names for version,folder in [("1.1",qa/"p11-stills"),("1.2",stills)]]
    montage(comparison,2).save(qa/"before-after-12.png",compress_level=5)
    montage([(str(amount)+"%",thumb(rgb(work/(f"p12-algae-{amount}.png")),640))
             for amount in (0,35,100)],3).save(stills/"algae-0-35-100.png",compress_level=5)
    panels("01-water",[("Water depth",stills/"school-inside.png",(650,244,1280,840)),
                        ("Shafts against the left island",stills/"rays-motes.png",(675,245,1305,841))])
    panels("03-rim",[("1.2 waterline",stills/"front-wide.png",(158,136,1758,232)),
                     ("Reference waterline",Path("ref/frames/ref-t08-front-ui-bar.png"),(30,53,765,132))],1)
    panels("04-orbit",[("Rear plumbing",stills/"orbit-back.png",(590,626,1180,1074)),
                        ("Side pane",stills/"orbit-side.png",(672,288,1262,736)),
                        ("Surface",stills/"orbit-top.png",(650,300,1240,748))],3)
    panels("05-ageing",[("Glass and film",stills/"algae-close-glass.png",(690,275,1290,725)),
                        ("Wood",stills/"algae-close-wood.png",(655,370,1255,820)),
                        ("Front carpet and leaves",stills/"algae-front.png",(940,570,1540,1020))],3)
    panels("06-leaf-placement",[("Rosette and rhizome",qa/"sweep/inside-02.png",(660,250,1290,830)),
                                ("Plant bases and hardscape",qa/"sweep/inside-04.png",(650,303,1280,883)),
                                ("Leaf overlap across species",qa/"sweep/inside-08.png",(1115,370,1745,950))])
    panels("07-stem-stands",[("Right stand",stills/"front-wide.png",(1415,192,1755,674)),
                            ("Left stand",stills/"front-wide.png",(218,203,558,685))])
    for key,file,box in [("rim-detail",stills/"front-wide.png",(70,148,1848,250)),
                         ("hair-wood",qa/"sweep/inside-05.png",(1030,260,1610,645)),
                         ("close-limnophila",stills/"algae-close-wood.png",(455,126,1155,642)),
                         ("mixed-leaf-overlap",qa/"sweep/inside-08.png",(1100,316,1740,875)),
                         ("pane-ghost",qa/"sweep/orbit-315-35.png",(780,500,1405,970)),
                         ("rasbora-flank",qa/"fish/harlequin-rasbora.png",(28,130,361,294)),
                         ("glasscat-head",qa/"fish/glass-catfish.png",(373,332,707,496))]:
        if file.exists(): rgb(file).crop(box).save(crops/("p12-"+key+".png"))

    frames=[rgb(crops/f"p12-caustics-frame-{i}.png") for i in (1,2,3)]
    patches={"wood":(1168,571,1394,741),"soil":(805,879,1031,949)}
    entries=[];statistics={}
    for label,box in patches.items():
        samples=[im.crop(box) for im in frames];statistics[label]=[]
        for i,im in enumerate(samples): entries.append((f"{label}   {2+i*.3:.1f} s",im))
        for i in range(2):
            delta=ImageChops.difference(samples[i],samples[i+1]);gray=delta.convert("L")
            statistics[label].append({"meanRgbAbsolute":[round(n,3) for n in ImageStat.Stat(delta).mean],
                                      "fractionDeltaLumaOver2":round(sum(gray.histogram()[3:])/(gray.width*gray.height),4)})
            entries.append((f"{i+1} to {i+2} diff x6",delta.point(lambda sample:min(255,sample*6))))
    montage(entries,5).save(crops/"p12-02-caustics.png")
    (qa/"p12-caustic-diff.json").write_text(json.dumps(statistics,indent=2))
    for key in ("orbit","inside"):
        files=sorted((qa/"sweep").glob(key+"-*.png"))
        montage([(file.stem,thumb(rgb(file),400)) for file in files],4).save(work/("p12-sweep-"+key+".jpg"),quality=93)
    previews=["front-wide","three-quarter","school-inside","rays-motes","surface-under","carpet-close","moss-shrimp","orbit-back","orbit-side","orbit-top","algae-close-glass","algae-close-wood"]
    montage([(key,thumb(rgb(stills/(key+".png")),480)) for key in previews],3).save(work/"p12-still-review.jpg",quality=93)

def phase12_pacing():
    names=["Iris Xe / selected by DXGI LUID","RTX 4070 Laptop / Phase 1 flags"]
    reports=[json.loads((qa/f"p12-speed-{path}.json").read_text(encoding="utf-8")) for path in ("iris","rtx")]
    image=Image.new("RGB",(950,425),"#eeefe6");draw=ImageDraw.Draw(image)
    for index,(name,report) in enumerate(zip(names,reports)):
        top=18+index*202;draw.text((16,top),name,fill="#22301e")
        draw.text((16,top+25),report.get("gpu","No adapter reported"),fill="#455349")
        for j,view in enumerate(("Tank","Glide","Follow")):
            y=top+55+j*38;data=report.get(view,{})
            draw.text((16,y),view,fill="#22301e")
            if not data:
                draw.text((108,y),"No timing window recorded",fill="#694032");continue
            values=(data["p95Ms"],data["worstAfter5Ms"])
            for n,ms in enumerate(values):
                draw.rectangle((108,y+n*12,108+min(520,ms*7.5),y+n*12+8),fill=("#598049" if n==0 else "#ae7046"))
            draw.text((645,y),f'{data["medianFps"]:.1f} fps | P95 {values[0]:.1f} ms | worst {values[1]:.1f} ms',fill="#22301e")
    image.save(qa/"crops/p12-08-frame-pacing.png")

def phase2():
    crops = qa / "crops"
    def panels(name, frames, cols=2):
        images = [(label, rgb(file).crop(box)) for label, file, box in frames]
        montage(images, cols).save(crops / ("p2-" + name + ".png"), compress_level=4)

    hours = ["0700", "1000", "1300", "1700", "1930", "2300"]
    day = Image.new("RGB", (1920 * len(hours), 1080))
    for i, hour in enumerate(hours):
        shot = rgb(work / ("p2-day-" + hour + ".png"))
        if shot.size != (1920, 1080):
            raise ValueError("Expected a native 1920 by 1080 day-lapse frame")
        day.paste(shot, (1920 * i, 0))
    day.save(stills / "daylapse-strip.png", compress_level=4)
    panels("02-time", [(f"{h[:2]}:{h[2:]}", work / ("p2-day-" + h + ".png"), (588, 133, 1328, 690)) for h in hours], 3)
    montage([(f"Algae {amount}%", thumb(rgb(work / f"p2-algae-{amount}.png"), 640)) for amount in (0, 35, 100)], 3).save(
        stills / "algae-0-35-100.png", compress_level=4)

    comparisons = [
        ("Front wide", qa/"p12-stills/front-wide.png", stills/"front-wide.png"),
        ("Orbit 45 deg / 25 deg", work/"p12-orbit-045-25.png", work/"p2-orbit-045-25.png"),
        ("Rear", qa/"p12-stills/orbit-back.png", stills/"orbit-back.png"),
    ]
    listing = [(f"{version}   {label}", thumb(rgb(path), 920))
        for label, old, new in comparisons for version, path in (("1.2", old), ("2", new))]
    montage(listing, 2).save(qa / "before-after-2.png", compress_level=4)

    panels("01-room", [
        ("Rain at 20:00", stills / "room-rain-dusk.png", (125, 148, 1875, 1068)),
        ("25-degree orbit", stills / "room-day.png", (100, 126, 1850, 1046)),
    ], 1)
    panels("03-golden", [
        ("Golden 18:30", stills / "room-golden.png", (248, 273, 1840, 1049)),
    ], 1)
    panels("03-moving-sun", [
        (f"{h[:2]}:{h[2:]}", work / ("p2-golden-" + h + ".png"), (1080, 580, 1880, 1010))
        for h in ("1724", "1728", "1732")
    ], 3)
    panels("04-night", [
        ("Tank fully lit at 20:00", stills / "tank-glow-night.png", (595, 153, 1551, 1053)),
        ("Moonlight at 23:00", stills / "room-night.png", (426, 152, 1382, 1052)),
    ])
    panels("05-rain", [
        ("Day rain and moving beads", stills / "window-rain-close.png", (290, 250, 1050, 851)),
        ("Warm windows behind rain at night", stills / "window-night-close.png", (290, 250, 1050, 851)),
    ])
    panels("06-rest", [
        ("Resting cardinals", stills / "fish-sleep.png", (580, 272, 1350, 779)),
        ("Night corydoras", work / "p2-cory-night.png", (580, 272, 1350, 779)),
        ("Resting rasbora", work / "p2-rasbora-sleep.png", (580, 272, 1350, 779)),
        ("Day rasbora", work / "p2-rasbora-awake.png", (580, 272, 1350, 779)),
    ])
    panels("07-pearling", [("Afternoon bubbles", stills / "pearling-close.png", (378, 256, 1548, 1008))], 1)
    panels("08-tank", [
        ("1.2", qa/"p12-stills/front-wide.png", (335, 160, 1585, 926)),
        ("2 at 13:00 clear", stills/"front-wide.png", (335, 160, 1585, 926)),
    ], 1)
    panels("09-catfish", [("Glass catfish", work/"p2-glass-catfish.png", (548, 302, 1372, 780))], 1)
    panels("09-cross-plant", [("Fine and broad leaves", work/"p2-inside-08.png", (1090, 310, 1760, 908))], 1)
    panels("09-whorls", [("Limnophila tips", work/"p2-inside-06.png", (404, 131, 1364, 731))], 1)
    panels("09-grazing", [("Pane at yaw 315 / pitch 35", work/"p2-grazing-pane.png", (698, 405, 1500, 1004))], 1)
    panels("09-underside", [("Top of the underside mirror", work/"p2-inside-07.png", (298, 0, 1622, 420))], 1)

    clips = [rgb(work / f"p2-caustics-{i}.png") for i in range(3)]
    differences = {}
    light = []
    for label, box in [("wood", (1168, 571, 1394, 741)), ("soil", (805, 879, 1031, 953))]:
        section = [im.crop(box) for im in clips]
        light.extend([(f"{label}   {2 + i * .3:.1f} s", im) for i, im in enumerate(section)])
        differences[label] = []
        for i in range(2):
            delta = ImageChops.difference(section[i], section[i + 1])
            gray = delta.convert("L")
            differences[label].append({
                "meanRgbAbsolute": [round(n, 3) for n in ImageStat.Stat(delta).mean],
                "fractionDeltaLumaOver2": round(sum(gray.histogram()[3:]) / (gray.width * gray.height), 4),
            })
            light.append((f"delta {i + 1}-{i + 2} (6x)", delta.point(lambda x: min(255, x * 6))))
    montage(light, 5).save(crops/"p2-09-caustics.png")
    (qa / "p2-caustic-diff.json").write_text(json.dumps(differences, indent=2))

def phase2_pacing():
    rows = [(name, json.loads((qa / f"p2-speed-{suffix}.json").read_text(encoding="utf-8")))
        for name, suffix in [("Iris Xe", "iris"), ("RTX 4070 Laptop", "rtx")]]
    im = Image.new("RGB", (1000, 505), "#ebeae0")
    draw = ImageDraw.Draw(im)
    for index, (gpu, report) in enumerate(rows):
        y = 19 + index * 244
        draw.text((18, y), gpu, fill="#1d2a1a")
        for i, view in enumerate(("Tank", "Glide", "Follow", "Room", "Day-lapse")):
            top = y + 30 + 39 * i
            draw.text((18, top), view, fill="#273425")
            data = report.get(view)
            if not data:
                draw.text((116, top), "No timing window", fill="#8d4a35")
                continue
            for j, (ms, color) in enumerate(((data["p95Ms"], "#537450"), (data["worstAfter5Ms"], "#ad714f"))):
                draw.rectangle((115, top + j*12, 115 + min(558, round(ms * 7.5)), top + j*12+8), fill=color)
            summary = f'{data["medianFps"]:.1f} fps   P95 {data["p95Ms"]:.1f} ms   worst {data["worstAfter5Ms"]:.1f} ms'
            draw.text((705, top), summary, fill="#273425")
    im.save(qa / "crops/p2-10-pacing.png")

def phase2_details():
    for name, box in [
        ("glass-catfish-aquarium", (594, 245, 1348, 828)),
        ("ceiling-night", (413, 0, 1518, 472)),
    ]:
        rgb(work / ("p2-" + name + ".png")).crop(box).save(qa / "crops" / ("p2-" + name + ".png"))

if sys.argv[-1]=="wide": wide()
elif sys.argv[-1]=="p12-wide": wide(sys.argv[1] if len(sys.argv)>2 else "p12-capture.json","p12-look.json")
elif sys.argv[-1]=="p2-wide": wide(sys.argv[1] if len(sys.argv)>2 else "p2-wide.json","p2-look.json")
elif sys.argv[-1]=="p2": phase2()
elif sys.argv[-1]=="p2-pacing": phase2_pacing()
elif sys.argv[-1]=="p2-details": phase2_details()
elif sys.argv[-1]=="p12": phase12()
elif sys.argv[-1]=="p12-pacing": phase12_pacing()
elif sys.argv[-1]=="preview": water_preview()
elif sys.argv[-1]=="p11":
    full()
    comparison()
    water_crops()
    water_preview()
else: full()

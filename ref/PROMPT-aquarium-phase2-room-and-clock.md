# Green Glass 2: a real room around the tank, a living day on the real clock, and the 1.2 tails (one full pass)

You continue an existing project. You work alone and autonomously from start to finish. Do not stop to ask questions. When something is unclear, choose the option that looks most like a real, quiet apartment with a well-kept planted aquarium in it. Note it under "Doubtful spots" in your final reply, and continue. If a step fails, fix it and continue from that step. Do not start over.

## Project

- **Folder:** `D:\Ai\Aquarium\Astra 6.2 aquarium`. It is a git repository with no remote.
- **Base:** tag `aquarium-p1.2` (commit `a61660b`). Never move the earlier tags `aquarium-p1`, `aquarium-p1.1` and `aquarium-p1.2`.
- **Read first:**
  - `ref/PROMPT-aquarium-phase1.md`, the original brief;
  - `ref/PROMPT-aquarium-phase1.1-water-look.md`;
  - `ref/PROMPT-aquarium-phase1.2-smooth-lived-in.md`;
  - `NOTES.md`, including your own 1.2 section and defect log.

  All of their rules still hold unless this prompt changes them.
- **Refresh `ref/`:** copy `D:\Ai\Aquarium\ref\` into `ref/` again, overwriting. It now also holds this prompt.
- **Keep everything that works:**
  - the tank, scape, water, fish, views, verbs, dock, species drawer, fish studio and capture API;
  - the 360° orbit, camera and fish collision;
  - the baked static shadows and the Lite preset;
  - the Algae slider;
  - `waterProof()` and `plantAudit()`.

## What the user said

The user liked 1.2 («теперь лучше»: now it is better). Then they asked for a different location for the **same** aquarium. They do not want a second tank. They want a real room around this one. They also picked "the room and the time of day":
- a window with rain or a sunset;
- the light follows the real clock;
- the fish sleep at night;
- a quiet, cosy atmosphere that can run as a screensaver.

A care loop (algae that grows, a scraper, water changes, trimming) comes in the **next** pass. Do not build it now.

**Today the room is an empty grey box with an oak floor.** It is fine for the front shot, but every orbit and zoom-out shows a void. Make it a place.

## A. The room: a quiet top-floor city apartment

The tank keeps its exact look, cabinet and position. Everything here is built from your own code: no images, models or textures from outside. Room units are cm, as in `src/housing.ts`.

### Layout

**Back wall,** behind the tank:
- It stays plain warm light-grey plaster, like the reference.
- In the front view the open water must still look into this neutral wall at 13:00 on a clear day.
- Its plaster has a very soft trowel texture and a slight light gradient.

**Left wall: a large west-facing window**
- About 240 cm wide and 170 cm tall, with the sill at about 60 cm.
- It sits beside the tank and slightly in front of it, so the daylight comes from the viewer's left.
- Thin dark-metal frames with mullions, and a deep sill with a small potted plant.
- Sheer linen curtains, half drawn and gathered at one side, with soft vertical folds. The light glows through them.

**In front of the tank,** about 3.5–4 m away, facing it:
- a low fabric sofa (sage or olive linen) with two cushions and a folded throw;
- a low oak side table with a mug and an open book;
- a wool rug between the sofa and the tank.

**Right wall**
- An oak bookshelf, off to the side and not directly behind the tank. It holds varied books (heights, thicknesses, muted spines, some lying flat), two small potted plants (one trailing pothos), a small speaker and a ceramic vase.
- A floor lamp with a paper or linen shade beside the shelf.
- A simple round wall clock **that shows the real time**.
- One small framed print. Draw its picture in code: abstract or botanical.

**Small aquarium details**
- On the cabinet top beside the tank: a fish-food tin, a small net and a pair of long tweezers.
- The canister filter and hoses stay behind.

**Ceiling:** plain, with one simple pendant over the sofa area. Keep the existing ceiling shimmer above the tank.

### Quality bar: it must not read as a CG box

- Every piece of furniture has rounded or bevelled edges. No razor-sharp box edges anywhere.
- **Fabric:** soft folds, sheen at grazing angles, slight fibre noise, and seams on the cushions.
- **Wood:** reuse the oak and walnut grain shaders, with edge wear.
- **Contact:** baked ambient occlusion in corners, under furniture and where objects touch. Soft contact shadows for every object on the floor or on a shelf.
- **Palette:** calm and natural: oak, walnut, linen beige, sage and olive, charcoal, warm white. No saturated colours except a few book spines and the plants.
- **Light falloff:** daylight is brightest near the window and falls off into the room, so the far corner is visibly dimmer.

### The view out of the window

Build it as layered 2.5D depth planes, so it has correct parallax as the camera moves:
- **Near:** rooftops a few floors below, with small rooftop units, a water tank and railings.
- **Middle:** mid-rise apartment blocks with balconies and many windows.
- **Far:** a few tall towers with slowly blinking red aviation lights, and a soft hill or mountain silhouette.
- **Sky:** a gradient with soft clouds, the sun and the moon.

At night, the windows of the buildings are lit in varied warm and cool whites. A few switch on and off over time. Now and then a lit train crosses far away.

## B. A living day on the real clock

### Time

- **Live is the default:** the page follows the computer's local time.
- **Sun path:** use the current date and a mid-latitude of about 40° N for sunrise, sunset and the sun's height. The window faces west, so the late-afternoon sun comes in.
- **Time panel.** It replaces the Light panel. Keep its Algae slider here for now.
  - **Live**, on or off.
  - **A 24-hour slider** with sun and moon marks.
  - **Presets:** Morning 08:30, Day 13:00, Golden 18:30, Night 23:00. The old Day, Evening and Night buttons map to these, and the old Auto maps to Live.
  - **Day-lapse:** plays one whole day in 120 s with smooth motion, then returns to Live.

### Light through the day

**Morning**
- Cool, soft light from the sky through the window. The sun is on the other side of the building.
- The tank light is still off, so the tank is lit only by the room and looks dimmer and cooler.

**Midday**
- Bright, neutral sky light.
- The front tank shot looks as it does today and passes the metrics.

**Afternoon to golden hour**
- **Sun patches:** the sun enters, and window-shaped patches with soft mullion shadows move across the floor and the rug. At golden hour they reach the cabinet and the wall behind the tank, warm orange, slanted and stretched.
- The curtains glow, and dust motes float in the sunbeam near the window.

**Dusk:** the sky goes orange, then violet. The room darkens. The floor lamp switches on by itself at dusk, warm and dimmable, and can be toggled.

**Night**
- The room is dark. The lit tank is the main light: a soft glow on the floor in front of it, on the rug and on the sofa, plus the existing ceiling shimmer.
- The city glows blue-violet through the window.
- After the tank light switches off, a dim blue moonlight stays on in the tank.

**Sun shadows:** furniture blocks the sun patches.
- Render the room-static sun shadow map only when the sun has moved enough.
- Crossfade between the old and the new map, or build the new map over several frames.
- The patch must never visibly step or hitch, also in Day-lapse.

### The tank's own light schedule

This is like a real aquarium timer:
- **10:30–11:00:** ramps on;
- **11:00–20:30:** full;
- **20:30–21:00:** ramps down to moonlight;
- **21:00–00:30:** moonlight;
- **00:30–10:30:** off.

The tank never goes fully black: a trace of room and city light remains.

**Tank light control:** Schedule (the default), On, Moon, Off.

**Lights-on button:** when the user opens the page while the tank is off or on moonlight, show a small chip for about 5 s: "The tank is sleeping. Lights on for an hour?" A click turns the tank light on for 60 minutes, then it returns to the schedule.

### The tank lives by the day

Each change eases over minutes of tank time, never at once.

| Animal | At night (tank light off or moonlight) | At lights-on |
|---|---|---|
| Cardinal tetras | Fade to night colours: the red dims, the blue line gets darker and thinner. They hover low among the plants, nearly still, and the school loosens. | Over about 10 minutes of tank time: colours return, the school re-forms, and they start to forage. |
| Harlequin rasboras | Rest in loose pairs near the wood. | Colours return and they swim again. |
| Honey gourami | Rests under a broad leaf near the surface. | Wakes and swims again. |
| Corydoras | **More active:** they forage over the whole carpet. | Calm down. |
| Amano shrimp | Active, grazing on wood and moss. | Unchanged. |
| Glass catfish | Hover as a loose group in the darkest corner. | Re-group and swim again. |

**Plants**
- **Pearling:** after about 3 hours of full tank light, from mid-afternoon until lights-down, tiny silver oxygen beads form on the leaves. They are densest on the carpet and the stem tips. Now and then a thin stream of very small bubbles rises from a leaf.
- **Sleep movement:** at night the Limnophila stem tips fold their leaves slightly upward and inward, and they open again in the morning.

### Weather at the window

**Weather control:**
- **Auto,** the default: a deterministic pattern seeded by the date. Roughly 55 % clear, 25 % cloudy and 20 % rain, with rain spells of 1–4 hours and gradual changes.
- **Clear, Clouds** and **Rain** can be set by hand.

**Rain**
- **On the glass:** clinging beads and drops that run down in streaks. They refract and blur the city behind them.
- **Outside:** the city goes grey and hazy. At night its lights become soft bokeh through the wet glass.
- **In the room:** the light is cooler and softer, with no sun patches.
- **Sound:** a soft rain sound.

**Clouds:** the sun patches fade in and out as clouds pass.

### Sound: a quiet ambience

All sound is procedural Web Audio. It starts after the first user interaction.

**Ambience, on by default:**
- always: the soft trickle of the filter outflow and a faint pump hum;
- at night: a distant city hush;
- now and then: a far train;
- when it rains: rain on the window.

**Music, off by default:**
- a slow, soft electric-piano loop of 4 warm seventh chords at about 70 BPM;
- low-pass filtered, with slight tape wobble and quiet vinyl crackle;
- no drums, or only a very soft brushed hi-hat.

Settings for ambience on or off, music on or off and master volume are kept in `localStorage`, read and written inside try/catch.

### Calm mode: the screensaver

A **Calm** button, or the F key, does this:
- fades the UI out;
- starts a slow auto-director with these shots:
  - the Room view (below);
  - the front wide;
  - the three-quarter view;
  - a slow inside glide;
  - following a species;
  - a view from beside the window past the tank.

**Camera rules**
- Each shot is one continuous, eased move of 20–40 s.
- Shots change with a 2 s dissolve.
- The camera never freezes and never jumps in speed.

**Clock:** a small, quiet clock in one corner, fading in and out.

**Exit:** any input brings the UI back.

### A new view: Room

**Room** joins Tank, Follow and Swim in. It is a seated eye-level view from the sofa, with the tank, the window and the lamp in the frame. Dragging lets you look around gently, within limits.

### Glass sees the room

- The outer faces of the glass show a faint Fresnel reflection of the room: the bright window by day and the lamp at night. Use a room environment map updated only when the light changed noticeably, crossfaded.
- The reflection is strongest at grazing angles, and when the room is brighter than the tank, as in the morning with the tank light still off.
- In the front view at midday it is barely visible.

## C. Tails from 1.2: close them in this pass

1. **Speed on the Iris Xe.** In 1.2 it reached Tank 48 fps, Glide 36 fps and Follow 48 fps, with a worst Glide frame of 55.5 ms, so it missed the targets.
   - Profile per pass with `EXT_disjoint_timer_query_webgl2`, or by toggling passes if the query is not available. Put a per-pass GPU-time table in NOTES.md.
   - Fix the most expensive passes first. Glide is the worst.
   - The targets from 1.2 now apply in every view, including Room and Day-lapse, with the room in place.
2. **Glass catfish skeleton.** In inside close-ups (`stills/algae-close-wood.png`), the bones read as opaque white plastic rakes and the body is almost invisible.
   - Make the spine and ribs thin, translucent, low-contrast, pale grey-amber.
   - Make the body shell faintly visible: edge highlight, slight tint, refraction or blur of what is behind it.
   - Up close it must read as a transparent fish, not as a comb.
3. **Leaves crossing other plants.** Fine fronds pass through broad leaves (`qa/crops/p12-mixed-leaf-overlap.png`).
   - Add a cross-plant count to `plantAudit()`: leaves of different plants that interpenetrate by more than 3 mm. The target is 1 % or less.
   - Regrow or bend the offenders until the target is met.
4. **Repeating Limnophila whorls** at short range (`qa/crops/p12-close-limnophila.png`).
   - Vary each whorl: leaf count, length, curl and twist.
   - Jitter the angles between whorls.
   - No two neighbouring stems may show the same whorl silhouette.
5. **Double outline at grazing panes** (`qa/crops/p12-pane-ghost.png`).
   - Blend the reflected and the transmitted image by Fresnel and total internal reflection, so one of them dominates.
   - There must be no strong double outlines.
6. **Thin streaks at the top of the underside mirror edge** (`qa/sweep/inside-07.png`): remove them.
7. **Caustics are too subtle on the soil and the wood** in the Tank view. Make them noticeable at a glance in motion, on the lit tops of the soil, wood, rocks and carpet.
8. **The front still missed the contrast metric** by 0.0013 (`lum_sd`). Re-measure at 13:00 clear with the room in place, and fix the cause if it still misses.

The algae visibility at a wide distance belongs to the care pass. Leave it for now.

## Speed and look principles

- **Cheap techniques for the look:**
  - baked AO and lightmaps or vertex light for the room;
  - analytic window projection for the sun patch;
  - layered impostors for the city;
  - one crossfaded environment map.

  **Never cut the look to hit a number.** If the Iris cannot meet a target, keep the look, log the measured numbers and name the cost under "Doubtful spots".
- **No hitches:** no shader compile after the fade-in. Precompile the room, night, rain and Calm variants with `compileAsync`. No main-thread work over 8 ms, and no stepped updates of anything visible.
- **Reduced motion:** this PC reports `prefers-reduced-motion: reduce` by default. Do not switch off camera motion, fish, Calm mode or UI micro-animations because of it. Offer a "Reduce motion" toggle in the settings instead.

## Stills for this pass

Copy the 1.2 stills to `qa/p12-stills/` before you overwrite anything.

Capture at 1920 × 1080. Add `window.__aq.setTime('HH:MM')` and `window.__aq.setWeather('clear' | 'clouds' | 'rain')` for captures. The stills:
- every 1.2 still again, at 13:00 clear;
- `room-morning.png`: 08:30 clear, Room view;
- `room-day.png`: 13:00 clear, zoomed-out orbit over the whole room at pitch 25°;
- `room-golden.png`: 18:30 clear, Room view, with the sun patches on the floor and on the wall behind the tank;
- `front-golden.png`: the front wide shot at 18:30 clear;
- `room-night.png`: 23:00, the tank on moonlight, the lamp on, Room view;
- `tank-glow-night.png`: 20:00, the tank fully lit in the dark room;
- `room-rain.png`: 16:00 rain, Room view;
- `window-rain-close.png` and `window-night-close.png`;
- `fish-sleep.png`: an inside close-up at 23:00 with pale, resting cardinals;
- `pearling-close.png`: 17:00, a close-up of the carpet and the stem tips;
- `daylapse-strip.png`: six front wide frames side by side, at 07:00, 10:00, 13:00, 17:00, 19:30 and 23:00;
- `qa/before-after-2.png`: 1.2 against 2 for the front wide, an orbit at yaw 45° and pitch 25°, and the back view.

## Delivery

**Git**
- Commit at each milestone: room geometry, room light and window, clock and tank schedule, behaviour by time, weather, sound and Calm, tails, QA.
- Add an annotated tag `aquarium-p2` at the end.
- Never rewrite history and never move older tags.

**Shared machine**
- Run every build, typecheck, browser test and script through `heavy <command>`, as plain commands with no bash-only syntax. A "queue: … waiting" message means the job is waiting, not stuck.
- Start servers only with `own-start`.
- Never kill processes by name or by port.
- If a check is killed for memory, split it into smaller steps, retry later, and close the pass anyway. List any step that never passed.

**`NOTES.md`:** add a "2" section with what changed, the tables below, the per-pass GPU table and the tails status.

## Checks

Keep all checks to about 30–40 minutes in total. Never re-run a long check for a tiny miss: log it and move on.

1. **Build and errors**
   - `heavy npm run build` and `heavy npx tsc --noEmit` both pass.
   - A 60 s scripted run through every view, Day-lapse, every weather, Calm mode and the time presets gives 0 console errors and 0 failed requests.
2. **Speed on both GPUs**
   - Run once on the Iris Xe and once on the RTX, as in 1.2.
   - Each run: 15 s in each of Tank with a slow orbit, Glide, Follow, Room, and Day-lapse in the Tank view.
   - Report the median fps, the 95th-percentile frame time and the worst frame after 5 s.
   - Targets from 1.2: on the Iris, a median of at least 50 fps, a 95th percentile of at most 25 ms, and no frame over 50 ms; on the RTX, at least 60 fps.
3. **Look metrics v1.1** on `stills/front-wide.png` and `stills/three-quarter.png` at 13:00 clear: both must PASS. Fix causes, not the metric. At most 3 rounds.
4. **`waterProof()`** stays within the 1.2 targets. **`plantAudit()`** meets every count, including the new cross-plant count.
5. **Eye check with evidence**
   - For each question, save the 100 % crop that answers it to `qa/crops/` (prefix `p2-`), and answer yes or no in NOTES.md.
   - A crop that shows the defect means "no": fix it, or list it under Doubtful spots.
   - **The questions:**
     1. Room view and zoomed-out orbit: does the room read as a real, lived-in apartment at a glance, with soft edges, believable light and nothing that looks like a CG box?
     2. Does each frame of the day-lapse strip read at a glance as its time of day?
     3. Golden hour: do window-shaped sun patches with mullion shadows fall across the floor and the back wall, and move smoothly in Day-lapse?
     4. Night: is the tank the main light of the dark room, with glow on the floor and the ceiling shimmer, and city lights in the window?
     5. Rain: do the beads and streaks on the window read as water and refract the city, with softer room light?
     6. At night are the cardinals and rasboras pale and resting while the corydoras forage, and do they all wake at lights-on?
     7. Is pearling visible in the afternoon close-up?
     8. At 13:00 clear, does the front wide shot still look like the 1.2 tank?
     9. Tails: does the glass catfish read as transparent up close; are no fronds piercing broad leaves; are the Limnophila whorls free of repeats; do the grazing panes have no double outlines; are the mirror-edge streaks gone; do the caustics show at a glance in motion?
     10. Is it smooth on the Iris in every view, with no stepping sun patch, shadow or reflection?

## Finish

1. Run `own-cleanup` for your temporary servers.
2. Leave the live page running for the user on the new build.
   - Run `own-start --keep python -m http.server {port} --directory dist` in the project folder.
   - If it is already running, it serves `dist/` from disk: reload it once to confirm the new build.
   - Give the URL.
3. In your final reply, give:
   - the URL;
   - a short list of what changed;
   - the speed table for both GPUs and the per-pass GPU table;
   - the metrics, `waterProof` and `plantAudit` tables;
   - the eye-check yes/no list;
   - the tails status, one line each;
   - a verdict: done, or done with gaps, naming what is not done;
   - "Doubtful spots": at most 10, each with a still, a crop or a URL with a view to check it.

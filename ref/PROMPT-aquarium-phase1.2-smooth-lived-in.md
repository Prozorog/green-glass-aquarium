# Green Glass 1.2: smooth on this laptop, full orbit, no placement defects, a lived-in tank, clearer water (one full pass)

You continue an existing project. You work alone and autonomously from start to finish. Do not stop to ask questions. When something is unclear, choose the option that looks most like a real, well-kept but lived-in planted aquarium. Note it under "Doubtful spots" in your final reply, and continue. If a step fails, fix it and continue from that step. Do not start over.

## Project

- **Folder:** `D:\Ai\Aquarium\Astra 6.2 aquarium`. It is a git repository with no remote.
- **Base:** tag `aquarium-p1.1` (commit `f8f6701`). Never move the earlier tags `aquarium-p1` and `aquarium-p1.1`.
- **Read first:**
  - `ref/PROMPT-aquarium-phase1.md`, the original brief;
  - `ref/PROMPT-aquarium-phase1.1-water-look.md`, the previous pass;
  - `NOTES.md`.

  All of their rules still hold unless this prompt changes them.
- **Refresh `ref/`:** copy `D:\Ai\Aquarium\ref\` into `ref/` again, overwriting. It now also holds this prompt.
- **Keep everything that works:**
  - the views, verbs, dock, species drawer, fish studio and capture API;
  - camera and fish collision;
  - the water volume pass, the Snell's window and the pane mirrors;
  - the rebuilt corydoras;
  - the cleared black-dot bug.

## What the user said about 1.1

The user wrote, in Russian:
- «всё ещё странно, какой-то лагий»: it still looks strange and it lags;
- «когда хочу покрутить по кругу — не работает»: orbiting in a circle does not work;
- «прям видно косяки, листья неправильно стоят, и таких косяков много»: visible defects, leaves standing wrong, many such defects;
- «надо чуть-чуть грязный аквариум, типа водоросли, для реалистичности»: the tank should be a little dirty, with algae, for realism;
- «и вода тоже пока странная»: and the water is still strange.

The reviewer checked each point on the live page, the stills and the code. These are the causes.

### 1. The lag

**The GPU.** On this laptop, browsers run on the **Intel Iris Xe** by default, and so does the user's window. The reviewer measured the live page there:
- median frame time 34.7 ms (29 fps);
- 95th percentile 118 ms;
- worst frame 1,007 ms.

Your speed tests forced the RTX, so they never saw this.

**The causes in code** (`src/optics.ts`, `draw`):
- The whole canopy's shadow map is re-rendered every 1.5 s in the Tank view and every 0.7 s inside. On the Iris, with about 1.4 M triangles, that is a hitch every 1.5 s. The shadows of fish and swaying leaves also visibly jump.
- The top reflection updates every 3rd frame. At 29 fps that is about 10 Hz, so the mirrored band and the reflections step.

### 2. Orbit

The Tank orbit clamps the yaw to ±1.39 rad (about ±80°) in `src/camera.ts`. That came from the phase 1 brief's "about 160°". **The user wants a full 360° orbit.**

### 3. Placement defects

At 100 % (`stills/front-wide.png`, `stills/school-inside.png`, the user's own screenshot):
- Sword and strap leaves are flat, low-poly folded cards with hard facets, like origami paper.
- Leaves pierce the driftwood and each other.
- Some leaves float with no visible plant base.
- Leaves are cut by the side glass.
- The Limnophila stand reads as a regular lattice of chevrons, like a fir-tree wallpaper.
- Stems stand in rows, at even spacing.

There are many such defects. Nothing in the pipeline checks for them.

### 4. Too clean

The tank is sterile: perfect glass, perfect leaves, perfect soil. A real planted tank is lived-in.

### 5. The water is still strange

- **Inside, it is a milky grey-green fog** (`stills/school-inside.png`, `qa/before-after.png`). The in-scatter colour `#A9B5A4` is lighter than most of the scene, so the distance turns pale and pastel instead of deeper. Back plants look washed out.
- **From the front,** the band under the rim is a light grey slab with broken bright flecks (your own doubtful spot). It reads as a shelf, not as the underside of water.
- **Shafts and caustics are too faint** to notice (your own doubtful spot).

There are none of the moving light cues that make water read in motion.

## A. Smooth on the Iris Xe and the RTX

**No stepped updates of anything visible**
- **Static shadows:** the scape (soil, wood, rocks, all plants at rest) is baked once into a static shadow map after load, never re-rendered on a timer.
- **Dynamic shadows:** fish, shrimp and the sway offset of leaves use a small separate shadow map (512–1024) for moving casters only, updated every frame. If that is too costly on the Iris, use soft projected blob shadows for the animals there.
- **Reflections and mirrors:** update every frame at a lower resolution (the top mirror about 384 px on the Iris and 640 px on the RTX). Or reproject between updates so they never visibly step.

**No hitches after load**
- No work over 8 ms on the main thread per frame: move it to workers, or spread it across frames.
- No shader compile after the first frame: precompile every material, including the night, feed and studio variants, during the fade-in with `renderer.compileAsync`.
- No garbage-collection spikes from per-frame allocations.

**Animation from real time:** all motion follows real delta time, clamped to 50 ms, so a slow frame never jumps fish forward.

**Targets**
- **Iris Xe** (Lite preset, 1920 × 1080, DPR 1):
  - median at least 50 fps;
  - 95th percentile at most 25 ms;
  - no frame over 50 ms after the first 5 s.
- **RTX 4070 Laptop:** unchanged, at least 60 fps with DPR up to 1.5.

The Lite preset must still look like the same aquarium. It may drop: the mirror and shadow resolution, the far mote density, the far moss and carpet LOD, MSAA (use FXAA or SMAA instead), and the shaft count.

**Show which GPU is in use**
- If the renderer string is the Iris Xe, the "i" panel shows one line: "Running on integrated graphics. For the full look, set your browser to High performance in Windows Settings › System › Display › Graphics."
- The panel also shows a live fps readout.

## B. A full 360° orbit

**Orbit**
- The Tank view orbits a full 360° in yaw. Pitch runs from slightly below the waterline (about −6°) to nearly top-down (about 80°).
- Zoom runs from the glass out to the whole room corner.
- Damped inertia; one finger or the left mouse to orbit, two fingers or the right mouse to pan within limits.

**The camera never enters the glass or the cabinet.** Clamp its distance by direction against the tank and cabinet bounds.

**Every side is finished**
- The tank stands free in the room, with the wall about 1.6 m behind it, so the back is visible.
- **Back pane:** clean glass edges, the filter hoses running down behind the cabinet into a simple canister filter on the floor (a dark cylinder with two hoses and a cable), and the light bar's cable.
- **The scape seen from behind:** plant bases, the backs of the wood, no hollow or open geometry, and nothing that exists only for the front.
- **Room:**
  - a soft light gradient on the walls;
  - a soft contact shadow of the cabinet on the oak floor;
  - a gentle glow of the LED on the wall and ceiling above the tank;
  - the moving reflection of the rippling surface on the ceiling (see Water).
- The idle drift becomes a slow full turn.

## C. No placement defects

### Leaf geometry

- Every leaf is a smooth, subdivided mesh: at least 8 segments along and 3 across for leaves longer than 3 cm.
- It is curved along its length, cupped and slightly twisted, with smooth normals.
- At 100 % in close-ups, no hard fold lines or facets.
- The leaf texture carries the midrib and veins, a base-to-tip gradient, slight colour mottling, and a soft alpha edge.
- Backlit leaves glow through.

### Plant structure

**Every leaf belongs to a plant**
- A rosette leaf starts at the rosette crown, which sits on the soil or on the wood (Java fern rhizome).
- A stem leaf starts at a node of its stem.
- A stem starts in the soil, or as a side shoot from another stem.
- Nothing floats.

**Stem stands**
- Grow them as irregular clumps of 5–15 stems from a few planting points.
- Heights vary ±25 % with no even spacing, and the stems lean outward from each clump centre.
- Leaf size varies by node and by stem.
- No lattice or chevron pattern is visible at any distance: break up the repetition with phyllotaxis-angle jitter and per-stem rotation.

**Rosettes:** leaves arch out in a spiral from the crown with varied lengths. Inner leaves are younger, lighter and more upright.

### Self-check of the scape: `window.__aq.plantAudit()`

It runs on the generated data and returns these counts. Each target is 0, except the last.

| Count | Target |
|---|---|
| Leaves whose surface intersects wood or rock (BVH test on sampled points along each leaf) | 0 |
| Leaves crossing a glass pane or the water surface | 0 |
| Leaves whose base is more than 2 mm from their stem node or crown | 0 |
| Stems whose base is not in the soil or on a parent stem | 0 |
| Rosette leaves passing through another leaf of the same rosette by more than 3 mm | 1 % or less |

- Generation rejects and regrows offending leaves until the audit passes.
- `?debug=plants` paints every offender red.

### Defect sweep

1. Capture 16 orbit positions: every 45° in yaw, at pitch 5° and 35°.
2. Capture 8 inside positions spread through the scape.
3. Inspect each at 100 %. Log every defect in a table in NOTES.md:
   - shot;
   - what (floating leaf, intersection, cut by glass, z-fighting, LOD pop, alpha-sorting error, texture stretch, hard facet, fish or shrimp clipping, hollow geometry seen from behind);
   - fix.
4. Fix every one. Log what you could not fix under Doubtful spots, with its crop.

## D. A lived-in tank: a little dirty

The tank should look like a healthy planted tank that was cleaned last week: realistic, not neglected. The front glass stays the cleanest, because the user looks through it.

Add an **Algae** slider to the Light panel:
- 0 = freshly cleaned;
- 35 = lived-in, the default;
- 100 = needs a clean but is still pretty.

Every effect below scales with it and comes from your own code: no images.

**Glass**
- **Spot algae:** small green dots, 0.5–2 mm.
  - Very sparse on the front glass, mostly near the bottom corners and along the soil line.
  - Denser on the side panes and the back pane, and in the back corners.
- **Film:** a soft green-brown film on the back pane and the lower side panes, patchy and densest near the soil.
- **Waterline:**
  - a thin white-grey mineral crust 2–5 mm above the water line all around the inside of the glass;
  - a faint wipe arc and a smudge on the front glass, visible only in grazing light.

**Surface:** a faint film with tiny clinging bubbles in the corners where the flow is weakest.

**Hardscape**
- **Hair algae:** 8–15 thin wisps, 1–4 cm, on wood tips and high points, waving in the current.
- **Black beard algae:** a few short dark tufts (3–8 mm) on wood edges and at the filter inlet.
- **Diatoms:** brown dust on some rock tops and on a few old leaves.
- **Biofilm:** patchy darker biofilm on the wood.

**Plants**
- 10–20 % of the older, lower leaves are yellowing at the tips, browning at the edges or translucent and melting, and some have small holes.
- 4–8 dead leaves lie on the soil.
- The carpet has a few thin spots.

**Soil:** brown mulm and detritus specks gathered in the carpet gaps and against the bottom of the front glass.

**Water column:** a few tiny drifting bits of debris among the motes.

**Equipment**
- A faint green tint inside the glass lily pipes.
- Slightly stained hoses.
- A light layer of dust on top of the light bar.

At the default of 35 it must read as "real" at a glance, not as "dirty", in the front wide shot. Up close the details are there to find.

## E. Clear water that reads as water

**1. Recalibrate the volume: clearer, and deeper instead of milky**
- σa = (0.0030, 0.0012, 0.0026) per cm.
- σs = 0.0025 per cm.
- The in-scatter colour is a deep background tone, about `#6F766A`. Scale it by the light at the mid-depth of the segment: 1.0 under the surface, 0.7 at the soil.
- Distance now darkens and greens slightly. It never pales.
- `waterProof()` targets, computed from these numbers on wall, plant, moss and wood colours, rising with depth:

  | Path in water | Mean ΔE76 |
  |---|---|
  | 0–10 cm | at most 1.5 |
  | 10–20 cm | 0.8–3.5 |
  | 20–35 cm | 1.5–5.5 |
  | over 35 cm | 2.5–9 |

**2. Water lives through moving light**, the cues people read as "water":
- **Caustics**
  - Animated caustics from the surface heightfield on the soil, carpet, moss tops, rocks, wood and fish backs.
  - Clearly visible in motion in the Tank view, as shimmer: +10–20 % locally on lit top faces, up to +28 % in close-ups.
  - Through the back glass they also play softly on the room wall behind the tank.
- **Ceiling shimmer:** the LED light reflected off the rippling surface makes a soft moving pattern on the ceiling and the upper wall above the tank, in the room, not in the water. It shows when the orbit looks up or sees the ceiling area.
- **Shafts:** clearly visible inside against dark wood and in the open water, never solid bars. Brighten them until question 1 in Checks is a clear yes.
- **Surface glints:** from the 3/4 view and higher, small moving specular glints of the LED on the ripples.
- **Motes:** keep them, plus the debris from D.

**3. The band under the rim, seen from the front**
- It is the underside of the water: a **darker**, continuous mirror of the scape. Plant tops show inverted at the sides, and the open water in the middle is a bit darker than the open water below.
- Gentle ripple distortion, with no isolated bright flecks. Clamp or filter the bright plant tips in the mirror.
- A thin bright meniscus line on the front glass at the water level.
- Compare it with the top band of `ref/frames/ref-t08-front-ui-bar.png`.

**4. Front wide shot:** it keeps the reference look and passes metrics v1.1.

## F. Your own open points from 1.1

- Shafts and caustics too faint: covered by E.2.
- The front waterline fragments: covered by E.3.
- The harlequin rasbora flank is too uniformly smooth. Add subtle scale shimmer, a faint lateral line, a slight silver-to-pink gradient and soft volume shading.
- The glass catfish lower fin makes an angular overlap in the head study. Fix the fin root geometry and the transparent sort order.
- The side-pane reflection's nearest leaves look softer than the leaves beside them. Match the mirror sharpness to the scene, or blend by distance.

## Stills for this pass

Copy the 1.1 stills to `qa/p11-stills/` before you overwrite anything. Capture at 1920 × 1080:
- every 1.1 still again;
- `orbit-back.png`: the tank from behind, yaw 180°, pitch 15°;
- `orbit-side.png`: yaw 90°;
- `orbit-top.png`: pitch 70°, with surface glints;
- `algae-front.png`: the Tank view at Algae 35;
- `algae-close-glass.png`: a close-up of the back pane and the lower side pane with spot algae and film;
- `algae-close-wood.png`: hair algae and black beard on wood;
- `algae-0-35-100.png`: three front views side by side;
- `qa/before-after-12.png`: 1.1 against 1.2 for front-wide, school-inside, carpet-close and moss-shrimp.

## Delivery

**Git**
- Commit at each milestone: smoothness, orbit, plant geometry and audit, defect sweep, algae, water, fish tails, QA.
- Add an annotated tag `aquarium-p1.2` at the end.
- Never rewrite history and never move older tags.

**Shared machine**
- Run every build, typecheck, browser test and script through `heavy <command>`, as plain commands with no bash-only syntax. A "queue: … waiting" message means the job is waiting, not stuck.
- Start servers only with `own-start`.
- Never kill processes by name or by port.
- If a check is killed for memory, split it into smaller steps, retry later, and close the pass anyway. List any step that never passed.

**`NOTES.md`:** add a "1.2" section with what changed, the tables below and the defect log.

## Checks

Keep all checks to about 30 minutes in total. Never re-run a long check for a tiny miss: log it and move on.

1. **Build and errors**
   - `heavy npm run build` and `heavy npx tsc --noEmit` both pass.
   - A 60 s scripted run through every view and verb, including a full 360° orbit and the Algae slider, gives 0 console errors and 0 failed requests.
2. **Speed on both GPUs**
   - Run Chrome once on the **Iris Xe**: the default adapter. Do not pass `--force_high_performance_gpu`, and confirm the GPU string.
   - Run it once on the **RTX**, with the flags from phase 1.
   - Each run: 15 s in Tank with a slow continuous orbit, 15 s in Glide and 15 s in Follow.
   - Report the median fps, the 95th-percentile frame time and the worst frame after 5 s. They must meet section A.
3. **Look metrics v1.1**
   - Run `python -I ref/measure_aquarium.py stills/front-wide.png --box <tankBox> stills/three-quarter.png --box <tankBox>`.
   - Both must PASS. Fix the causes, not the metric. At most 3 rounds.
4. **`waterProof()`:** within the new targets, and rising with depth.
5. **`plantAudit()`:** zero in every count except the rosette overlap, which must be 1 % or less. Report the table.
6. **Defect sweep:** the log table, with the fixed and unfixed counts.
7. **Eye check with evidence**
   - For each question, save the 100 % crop that answers it to `qa/crops/` (prefix `p12-`), and answer yes or no in NOTES.md.
   - A crop that shows the defect means "no": fix it, or list it under Doubtful spots. Never report it as clean.
   - **The questions:**
     1. Inside: is the water clear up close and deeper and greener at distance, never milky, with shafts and caustics that you notice without searching?
     2. Tank view in motion: do caustics shimmer on the soil and the wood? (Save 3 frames 0.3 s apart and diff them.)
     3. Is the band under the rim a dark, continuous, rippled mirror, with no flecks and with a meniscus line?
     4. Does the orbit go fully around, with the back, sides and top all finished?
     5. At Algae 35, does the front wide shot read as a real, lived-in tank, not a dirty one, while the close-ups show spot algae, film, hair algae and old leaves?
     6. At 100 %, are all leaves smooth and curved, attached to a plant, and free of intersections?
     7. Is no lattice or chevron pattern visible in the stem stands?
     8. Is it smooth on the Iris: no visible hitches, and no stepping shadows or reflections?

## Finish

1. Run `own-cleanup` for your temporary servers.
2. Leave the live page running for the user on the new build.
   - Run `own-start --keep python -m http.server {port} --directory dist` in the project folder.
   - If it is already running, it serves `dist/` from disk: reload it once to confirm the new build.
   - Give the URL.
3. In your final reply, give:
   - the URL;
   - a short list of what changed;
   - the speed table for both GPUs;
   - the metrics, `waterProof` and `plantAudit` tables;
   - the defect-log counts;
   - the eye-check yes/no list;
   - a verdict: done, or done with gaps, naming what is not done;
   - "Doubtful spots": at most 10, each with a still, a crop or a URL with a view to check it.

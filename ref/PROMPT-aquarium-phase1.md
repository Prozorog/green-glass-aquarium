# Green Glass: a planted aquarium you can watch, feed and swim into (phase 1, one full pass)

Working title: **Green Glass**. It appears only in the page `<title>` and in NOTES.md.

You work alone and autonomously from start to finish. Do not stop to ask questions. When something is unclear, choose the option that is closest to the reference frames and gives the stronger image, note it under "Doubtful spots" in your final reply, and continue. If a step fails, fix it and continue from that step. Do not start over.

## Your folder

Work only inside the folder you were started in. It is a subfolder of `D:\Ai\Aquarium` and is empty at the start. Create subfolders as you see fit and list them in NOTES.md. The only exceptions are tool installs and caches.

Copy `D:\Ai\Aquarium\ref\` into `ref/` in your folder. It holds:
- this prompt;
- `measure_aquarium.py`, the look metrics for the front wide shot (calibrated: the reference frames pass it);
- `frames/`: 12 frames, 800 px wide, from a 60 s screen recording of an indie planted-aquarium app. The number after `t` is the second in the recording;
- `fish/`: 2× close-up crops of every species from those frames.

Everything you need from the recording is in the frames and in this prompt. You do not need the video.

## What the reference shows

**The tank.** A 90 cm rimless glass tank on a dark walnut cabinet, in a plain room: a neutral warm-grey wall and a light oak floor. A thin LED bar on two legs sits above the rim, and glass filter pipes stand in the back-right corner. The water is perfectly clear and has no colour of its own. Seen from slightly below the waterline, the underside of the surface mirrors the plants (the top band of `ref-t08`).

**The aquascape.** A Nature-Aquarium style layout:
- dark grooved driftwood branches in two groups leaning outward, with an open band of water above the centre;
- dark angular rocks across the midground;
- walls of bright stem plants and broad-leaf rosettes in the back corners;
- fluffy moss on the wood and in the midground;
- a patchy carpet of tiny round leaves over black soil at the front;
- the soil cross-section visible through the front glass.

**The creatures.** 6 species and 49 animals: cardinal tetras, harlequin rasboras, glass catfish, honey gouramis, corydoras and Amano shrimp.

**The views.**
1. Look at the whole tank from outside.
2. Pick a species and the camera follows it.
3. "Go inside": a camera that drifts between the plants, with an automatic stroll.

There is also a feeding button, a species list and settings.

**What is strong.** The density of the plants, the moss close-ups, many fish moving at once, the calm, smooth camera, and fish with clean colour zones and translucent fins.

**What is weak, and you must do better:**
- At 0:30 the camera passes through a rock and shows the room floor.
- The fish are simple up close: flat colour fills, cartoon eyes and no fin rays (`ref-t32`).
- The rocks are low-poly with stretched textures.
- There are no caustics at all.

**What you build.** The same kind of tank with the same overall look in the wide shot, and better close-ups. Use your own scape composition and your own UI. Do not copy the app's layout, bar or labels.

## Ground rules

1. **Everything is made by your code.** All geometry and all textures are generated at load time by your TypeScript (geometry builders, Canvas/OffscreenCanvas painting, shaders, noise).
   - No downloaded, bought or AI-generated models, textures, HDRIs, images or audio files.
   - npm libraries are fine (three, three-mesh-bvh, simplex-noise and similar).
   - The reference frames are only for comparison, in your QA and in the fish studio. Never sample them as textures.
2. **The look comes first.** Performance numbers are a ceiling. Never cut the look to hit them (see Performance for what may be lowered).
3. **Fun from the first slice.** The user judges this by whether it is fun to watch and play with. The verbs (feed, tap, follow, swim in, light) belong in this pass, not in a later one.

## Lessons from an earlier aquarium attempt: do not repeat them

An earlier procedural aquarium on this machine failed on look three times. These are the reasons:
- **Fish:**
  - one symmetric spindle shape for every species, with pointed noses and no tail wrist (caudal peduncle);
  - fins as opaque quads carrying the body texture, and pectoral fins drawn as discs;
  - stripes as hard mathematical bands, and scale patterns that moiréd into a cross-hatch;
  - black outlines that made them look like vector clip art, and pale ghost fins;
  - no volume shading, and bead lips.
- **Water:**
  - a painted back wall with a regular line grid;
  - a dark metallic band at the surface;
  - a teal cast;
  - a caustic net added as emissive, which looked like cracked glass.
- **Scape:** smooth tube branches, candy pebbles, and sparse toy objects on a wide empty floor.

Every rule below exists to prevent one of these.

## Stack

- Vite and TypeScript, with three.js 0.186.1 from npm: `WebGLRenderer` on WebGL2, `MeshPhysicalMaterial` where it helps.
- Generation that takes time (scape, plant instances, AO, the fish textures) runs in Web Workers, seeded, so the scene is identical on every load.
- No network at runtime.
- `heavy npm run build` produces a static `dist/`.

## The tank (centimetres)

**Glass and water**
- 90 × 45 × 45 cm (width × depth × height), rimless, 10 mm low-iron glass.
- The polished glass edges catch the light as thin bright lines, with a faint green tint only on the edges.
- Corner seams are subtle.
- The front and side glass refract slightly at grazing angles.
- The water level is 2 cm below the top edge.
  - From the front at eye level, the surface reads as a thin line.
  - From below, it is a rippling mirror of the scape (total internal reflection), like the top band of `ref-t08`.

**Cabinet:** dark walnut, 90 × 45 × 70 cm, two doors with thin gaps and a soft satin sheen (`ref-t00`).

**Light bar**
- A thin aluminium bar, 2 × 1 cm in section and 86 cm long.
- It sits 6 cm above the rim on two thin legs clamped to the side glass.
- Its underside is a glowing white LED strip.

**Filter**
- Glass lily pipes, an inflow and an outflow, in the back-right corner, with dark green hoses going over the back edge.
- The outflow makes a gentle current that the plants and the glass catfish respond to.

**Room**
- A neutral warm-grey wall. Seen through the water its median is about `#77766F`, and the wall seen directly is a little lighter.
- A light oak floor. Nothing else in the room.
- Soft daylight from the front-left and a soft ceiling ambient.

## The aquascape

**Your own composition** in the reference style. A twin-island layout:
- **Left island:** a driftwood "tree" rising from left of centre and leaning left, up to about 35 cm high, with a long root running toward the centre.
- **Right island:** a taller upright stump cluster right of centre with 2–3 broken branches, leaning right.
- **Rocks:**
  - one main rock (about 14 cm) at the foot of the right island;
  - two secondary rocks (9 and 7 cm);
  - three small stones (3–5 cm) stepping across the midground.
  - Odd sizes, all tilted the same way.
- **The open band:** an open band of water above the centre, about a third of the tank height. Fish must have room to show.
- **Substrate:** the soil is 4 cm deep at the front and rises to 10 cm at the back, with a visible slope.

**Driftwood**
- Very dark charcoal-brown (`#2A2724`–`#4A443E`).
- Deep lengthwise bark grooves, cracks, broken and splintered branch tips, and occasional pale bare patches (`ref-t50`, `ref-t56`).
- Built as branching generalised cylinders with noise-varied radius, real groove displacement on near LODs, and tapered ends.
- No visible tube seams and no smooth pipes.

**Rocks**
- Dark blue-grey slate (`#4F5257`) with lighter facet edges (`#7A7D80`).
- Angular and faceted: cut by planes or chunked, never a smoothed noise blob.
- Fine grain, faint strata lines, and moss creeping at the base.

**Soil**
- Black aqua-soil granules, 2–4 mm, rounded.
- Through the front glass they read as individual granules in cross-section (`ref-t16`).
- The top surface is granular and dark, with no flat texture.

**Plants:** all instanced and generated. All sway gently in the current: low frequency, phase by position, more on tall stems and leaf tips, never wind-like whipping.
1. **Stem plants** (Rotala or Limnophila type) in the back corners and along the back.
   - Whorls of fine leaves on upright stems, 25–42 cm tall, 80–140 stems in total.
   - Bright yellow-green tops (`#8FD14F`) going darker lower down (`#3F7A2A`).
   - Tops under the light glow brighter.
2. **Sword rosettes** (Echinodorus type) at the back left and back centre.
   - Lanceolate leaves 15–30 cm long, some lime and some dark green.
   - A visible midrib.
   - Backlit leaves glow.
3. **Cryptocoryne clumps** in the midground. Wavy-edged strap leaves, dark green to bronze (`#2F4A2A`), 8–15 cm.
4. **Java fern** tied on the wood. Dark green elongated leaves (`#2E5A2A`), 10–18 cm, with a darker midrib.
5. **Moss** (Christmas-moss type) on the driftwood tops and as a midground carpet.
   - Dense, layered tufts of tiny fern-like fronds, 1–2 cm each.
   - Yellow-green tips (`#99C14B`), mid fronds (`#729B31`), going darker in the depth of the tuft (`#41621B`). These are sampled from the reference close-ups.
   - This is the material the user will see closest and most often (`ref-t24`, `ref-t56`). It must read as soft, fluffy, real moss, never green noise or flat cards.
   - Many thousands of small frond cards in clumps, with self-shadowing that darkens toward the clump core.
6. **Monte Carlo carpet** at the front.
   - Round leaves 4–6 mm on creeping runners, lime: lit tops `#9FCA54`, mid `#7BA83A` (sampled from `ref-t16`).
   - Patchy: 55–70 % coverage at the very front with black soil between the patches, denser toward the midground (`ref-t16`).

**Leaf rendering**
- Leaf shapes are painted in canvas: outline, base-to-tip gradient, midrib, faint veins.
- Alpha-to-coverage under MSAA, double-sided.
- Translucency: backlit leaves lighten.
- A slight specular sheen.
- Normals bent outward from the clump centre for soft volume.
- Per-instance AO darkens toward the base and the inside of each clump.

## Light, water and image

**Light**
- **Key light:** the LED bar, a cool white (6500 K), strong and top-down. The tops of plants, rocks and wood are the brightest surfaces.
- **Depth:** the gaps between plants and under the canopy go deep dark. The reference has about 25 % dark pixels in the wide shot, and that depth is half the look.
- **Fill:** soft room light from the front.

**Shadows and AO**
- Static scape: baked AO, computed once at load (per vertex or per instance, for example with three-mesh-bvh rays in a worker), plus one soft shadow map from the light bar.
- Fish: their own shadow, plus a soft contact darkening on the soil and the carpet below them.

**Water**
- Clear and neutral. There is no blue, teal or green cast.
- The only depth cue is a few percent of grey-green haze toward the back glass.
- There is no water "wall": the room is seen through the water.

**Caustics**
- Subtle, slowly moving, irregular bright patterns projected from above onto the tops of rocks, wood, carpet and the backs of fish.
- At most +12 % brightness.
- Soft edges, never a cracked-glass web, never emissive.
- Nearly invisible in the wide shot, readable in close-ups.

**Bubbles**
- A thin stream from the filter outflow, plus occasional single bubbles rising from the moss (pearling).

**Image**
- AgX or ACES tonemapping.
- A small bloom only on the LED strip and on specular glints.
- 4× MSAA.
- No heavy vignette.
- A light depth of field only in the Follow and Swim-in views, with small bokeh.

## The fish and shrimp: the heart of this project

The user will look at the fish up close. Each species must:
- be recognisable at a glance from the side and from 3/4;
- look at least as good as its reference crop in `ref/fish/`, and better up close: volume, real fins with rays, a living eye, true swimming.

### What makes a fish look right (all species)

**Body**
- Loft it along a spine from species profile curves:
  - a dorsal contour;
  - a ventral contour;
  - a half-width curve, laterally compressed by species;
  - superellipse cross-sections.
- It needs a rounded, species-correct snout and a mouth, a gill-cover line behind the head, and a clearly narrowing caudal peduncle before the tail.
- Never a symmetric spindle with pointed ends.
- Hero LOD: at least 36 rings along the body and 24 vertices around it. A lower LOD at distance.

**Colour**
- Paint it into a UV texture at load (u along the body, v around), 1024 × 512 for the hero LOD.
- Colour zones have soft, feathered edges.
- Counter-shading: a darker back and a silver-white belly.
- A faint lateral line.
- A very fine, low-contrast scale pattern that is mip-mapped and fades with distance. No moiré.
- No outlines or strokes anywhere.

**Material**
- `MeshPhysicalMaterial`.
- Clearcoat 0.6–1.0 for a wet skin, roughness 0.35–0.5.
- Iridescence only where the species has it (neon stripe, silver sides), through a mask texture.
- No high-frequency normal maps.

**Fins**
- Separate thin meshes, double-sided.
- The membrane is translucent (alpha 0.25–0.55), with visible rays, a species tint and soft edges.
- Each fin moves on its own:
  - the caudal follows the body wave with a lag;
  - the pectorals beat when the fish hovers or brakes;
  - the dorsal and anal fins ripple and fold slightly at speed.
- Fins never carry the body texture, are never opaque, and are never discs.

**Eyes**
- Separate geometry, slightly proud of the head.
- A black pupil, a species iris (silver or gold), a clear cornea with a crisp specular highlight.
- The eye is the first thing seen in a close-up.

**Swimming**
- A travelling body wave in the vertex shader. The amplitude is almost 0 at the head and greatest at the tail, and the frequency follows the speed.
- The body bends into turns, and the fish banks slightly.
- Bursts and glides.
- Hovering species use their pectorals.
- No rigid sliding, no sideways drift, no swimming backward.

**Rendering:** one `InstancedMesh` per species and LOD, with per-instance attributes for phase, speed, bend and colour variation (±5 % per fish).

### Species (real sizes; counts)

| Species | Count | Length |
|---|---|---|
| Cardinal tetra | 22 | 3.5 cm |
| Harlequin rasbora | 12 | 4 cm |
| Glass catfish | 7 | 6 cm |
| Honey gourami | 4 | 4.5 cm |
| Corydoras | 6 | 5 cm |
| Amano shrimp | 6 | 4 cm |

**1. Cardinal tetra** (`fish/cardinal-side-t56.png`, `cardinal-side-t32.png`, `cardinal-school-t44.png`)
- **Shape:** slim and fusiform. Body depth is 25 % of the length, deepest at 35 % from the snout.
- **Red:** a scarlet lower half (`#C71819`, up to `#E5352A` in light) runs the full length, from the gill to the tail base. This full length is the difference from a neon tetra.
- **Neon stripe:** above the red, from the eye to the adipose fin. A deep-blue core (`#2D40C4`) with a bright cyan-turquoise upper edge (`#9DD0E0`). It is iridescent and shifts between cyan and violet-blue with the view angle.
- **Rest of the body:**
  - the back above the stripe is translucent olive-brown;
  - a silver-white belly (`#CECDD3`) between the red and the chin;
  - clear fins with faint white tips on the dorsal and anal fins;
  - a small adipose fin;
  - a big eye with a silver iris.
- **Behaviour:**
  - a tight school, 1–2 body lengths apart, mid-water in the open band;
  - turns ripple through the school;
  - at night their colour fades by about 40 % (real behaviour) and they rest low among the plants.

**2. Harlequin rasbora** (`fish/rasbora-t50.png`)
- **Shape:** a deeper, laterally compressed body, 33 % deep.
- **Colour:**
  - a copper-orange body (`#D9773F` in light, `#AB6148` in shade) with a pink sheen and a silver belly;
  - the signature: a black triangular wedge from below the dorsal fin, tapering to the tail base (`#171A17`);
  - orange-red tinted dorsal and caudal fins with clear edges;
  - a forked tail.
- **Behaviour:** a loose group in the upper mid-water near the plants. Calmer than the cardinals.

**3. Glass catfish** (`fish/gourami-glasscat-t38.png`, the white fish)
- **Shape:** elongated and very compressed.
- **The see-through body:**
  - it is transparent: a fine spine and rib bones show through;
  - a small silver sac of organs sits behind the head;
  - the head is silvery and opaque;
  - the body has glassy glints (`#DFE0DE`).
- **Fins and barbels:**
  - a long anal fin along most of the belly;
  - a tiny dorsal fin;
  - a forked caudal;
  - two long, thin barbels from the upper jaw, about a third of the body length.
- **Behaviour:**
  - a loose group hanging in the open upper water, facing the outflow current;
  - head slightly up, a constant gentle tail beat, near-stationary.

**4. Honey gourami** (`fish/gourami-glasscat-t38.png`, the beige fish)
- **Shape:** an oval, compressed body, 42 % deep, with a pointed snout and an up-turned mouth.
- **Colour:**
  - pale honey-beige (`#CABEA4`) with one horizontal brown band (`#544834`) from the eye to the tail;
  - one of the four is a male: a warm honey-orange body with a dark blue-black throat and belly.
- **Fins:**
  - long dorsal and anal fins;
  - thread-like ventral feelers, half the body length, that it moves to touch leaves and food.
- **Behaviour:** slow. Hovers near the surface and among tall plants. The first to rise for food.

**5. Corydoras** (`fish/corydoras-t20.png`)
- **Shape:**
  - armoured, with a high arched back and a flat belly;
  - a rounded head with a downturned mouth and three pairs of short barbels;
  - big eyes high on the head;
  - a tall triangular dorsal fin with a spine;
  - an adipose fin and a forked caudal;
  - two rows of bony plates along the flanks, shown as subtle seams.
- **Colour:**
  - warm tan (`#9A7551`) with a pale belly;
  - a dark (`#4B3825`) mask band through the eye;
  - a dark band at the tail base and a dark dorsal fin.
- **Behaviour:**
  - a group on the bottom, sifting with the nose down and the tail up, wiggling;
  - each fish now and then dashes to the surface for a gulp of air and sinks back, about every 1–3 minutes. This is a signature moment.

**6. Amano shrimp** (`fish/amano-shrimp-t24.png`)
- **Colour:**
  - a translucent grey-green body (`#9DA199`);
  - rows of small reddish-brown dots and dashes along the sides;
  - a pale stripe along the back.
- **Body:**
  - two long antennae and shorter ones;
  - small claws and five pairs of walking legs;
  - swimmerets under the tail;
  - a fan tail with bluish tips.
- **Behaviour:**
  - walks on moss, wood and rocks, sticking to surfaces;
  - picks at them with quick fanning claws;
  - makes short swim hops between surfaces;
  - grabs sunk food and carries it.

### Behaviour system

**Movement**
- Per-species boids with:
  - depth bands;
  - a preferred speed;
  - school tightness;
  - a current response.
- Obstacle avoidance against a 3D distance field baked from the scape: wood, rocks, soil, glass, the water surface and dense plant volumes.
- Fish never intersect wood, rock, glass or soil. Soft leaf tips may brush them.
- Shrimp move on surfaces: raycast against the scape (three-mesh-bvh).

**Reactions**
- startle (from a tap, or the camera coming too close);
- feeding;
- day and night behaviour.

## Interaction: the core loop

**Views**
1. **Tank** (the start view).
   - The camera stays outside the glass.
   - It orbits about 160° around the front and slightly above, and zooms up to the glass.
   - After 20 s of idle it drifts slowly.
2. **Follow.**
   - Click any fish, or pick a species in the drawer. The camera follows that fish from a little behind and to the side, with smooth damping. The fish stays about a third of the frame wide, with the scape behind it.
   - A small card shows the species name and one fact.
   - Arrow keys switch to the next fish of the same species. Esc returns to the tank view.
3. **Swim in.**
   - The camera enters the water through the front glass, with a short transition (a refraction ripple at the crossing).
   - Free swim:
     - WASD or arrows to move, Q and E to sink and rise;
     - mouse drag to look;
     - the wheel sets the speed;
     - on touch, drag to look and two fingers to move.
   - **Glide:** an automatic tour on a smooth closed spline: between the islands, low over the carpet, along the moss, past the school. It moves slowly, with gentle look-at targets on fish groups.
   - **Collision:** the camera always keeps at least 2 cm from wood, rocks, glass, soil and the surface. It never clips through anything and never shows the room through geometry.

**Verbs**
- **Feed.** Feed, then click on the water surface, or press F to feed at the aim point.
  - A pinch of 12–20 flakes lands, floats for a moment, then sinks with a wobble.
  - Within 1–2 s the fish notice and race:
    - cardinals dart in;
    - gouramis snap at the surface;
    - rasboras pick in mid-water;
    - glass catfish rise slowly;
    - corydoras forage what reaches the bottom;
    - shrimp grab pieces and carry them.
  - Every bite: the mouth opens, the head flicks, and a soft tick sounds.
  - It is a visible ~10 s frenzy. Uneaten flakes dissolve after 60 s.
- **Tap the glass** (Tank view: click on the glass).
  - A small ring ripples on the glass, with a dull tap sound.
  - Nearby fish burst away and the schools contract.
  - They calm back within 3–5 s.
- **Light: Day, Evening, Night**, with a 3 s blend, plus an Auto cycle (10 min).
  - Night: a dim deep-blue moonlight LED, dark plants, fish as soft silhouettes with blue glints, faded cardinals, busier corydoras.
- **Sound.** Synthesised with WebAudio, with no audio files.
  - A soft filter hum and the trickle of the outflow;
  - bubbles, feeding ticks, the glass tap;
  - a volume slider and mute;
  - sound starts after the first user input.

**UI**
- Your own minimal design.
- One small translucent dock at the bottom centre with icons and short labels: Tank, Follow, Swim in, Feed, Light, Sound, and the species drawer. The dock shows "6 species · 57".
- **The species drawer:** six cards, each with a thumbnail rendered from your own fish model at load, the name and one fact.
- An "i" panel lists the controls.
- Hover and press states, keyboard focus, Esc closes panels.
- No duplicate controls.

## Fish studio (ships in the build; for your self-review)

**The page**
- `?studio=fish&species=<name>` shows one species, large, on the neutral grey, with a slow 360° turn and its swim cycle.
- `?studio=fish&sheet=1` renders one sheet per species:
  - views: side, 3/4, top, front, and a head close-up;
  - the matching `ref/fish/` crop placed next to them, for comparison only.
- Save the sheets as `qa/fish/<species>.png`.

**Iterate** on each species until its checklist passes, at most 4 rounds per species. The checklist, each answered yes or no with the sheet as evidence:
1. Is the silhouette right, from the side and from the top: snout, deepest point, peduncle, tail fork?
2. Are the colour zones in the right places, with soft edges? Is the signature mark unmistakable (neon stripe, black wedge, brown band, eye mask, glass body, dotted shrimp)?
3. Are the fins translucent, with rays, separate from the body, and moving?
4. Does the eye have a pupil, an iris and a highlight?
5. At 100 %, is it free of strokes, moiré and visible faceting?
6. Does the swim wave go from a still head to an active tail, with no rigid sliding?

## Capture mode and stills

**Capture mode:** `?capture=1`.
- The UI is hidden, the seed is fixed, and the time step is deterministic.
- Set the time with `window.__aq.setTime(t)`.
- `window.__aq.tankBox()` returns the tank interior's screen rectangle: the inner side-glass faces, from just below the waterline down to the front top edge of the substrate. Compute it by projecting the tank geometry.

**Stills:** 1920 × 1080, saved in `stills/`.

| Still | What it shows |
|---|---|
| `front-wide.png` | Front, eye level with the middle of the water. The tank fills about 93 % of the width and the cabinet top shows below (like `ref-t00`). |
| `three-quarter.png` | From the front left, about 30° (like `ref-t04`). |
| `carpet-close.png` | Low over the front carpet, with corydoras (like `ref-t16`). |
| `moss-shrimp.png` | Inside, moss on wood with a shrimp (like `ref-t24`). |
| `school-inside.png` | Inside, the cardinal school against the wood (like `ref-t44`). |
| `follow-rasbora.png` | The Follow view on a harlequin rasbora. |
| `feed-frenzy.png` | 3 s after a feed. |
| `night.png` | The front view at night. |

Also save `qa/compare-front.png`: `ref-t00` and your `front-wide.png` side by side at the same height.

## Performance

**Machine**
- An NVIDIA RTX 4070 Laptop GPU (8 GB) and an Intel Iris Xe.
- Request `powerPreference: 'high-performance'`.
- Record the `WEBGL_debug_renderer_info` string in every test.
- If Chrome lands on the Iris or SwiftShader, launch it with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu`.

**Target**
- At least 60 fps at 1920 × 1080 on the RTX in every view, with DPR capped at 1.5 and 4× MSAA.
- First frame within 8 s, with a calm fade-in while the workers finish.

**The look comes first.** If the frame time is over budget, lower things only in this order:
1. moss frond and carpet density at distance, through LOD by screen size (never near the camera);
2. shadow map size, from 2048 down to 1536.

Never lower the fish LODs near the camera, the AO, the close-up moss, the colours or the caustics.

**Iris Xe:** an automatic "Lite" preset (DPR 1, fewer far instances) that still looks like the same scene.

## Delivery

**Git**
- `git init` in your folder.
- `node_modules/` and `dist/` go into `.gitignore`.
- Commit at each milestone: scape, plants, each fish species, behaviour, views, verbs, UI, QA fixes.
- Add an annotated tag `aquarium-p1` at the end.
- If a remote exists, push every commit and the tag.
- Never force-push or rewrite history.

**Shared machine**
- Several agents share this machine. Run every build, typecheck, browser test and heavy script through `heavy <command>`, as plain commands with no bash-only syntax. A "queue: … waiting" message means the job is waiting, not stuck.
- Start servers only with `own-start`.
- Never kill processes by name or by port.
- If a check is killed for memory, do not stop. Split it into smaller steps, run them one by one through `heavy`, retry later, and close the pass anyway. List any step that never passed.

**Deliverables**
1. The source and the built `dist/`.
2. `stills/`, `qa/fish/`, `qa/live/`, `qa/crops/` and `qa/compare-front.png`.
3. **`NOTES.md`**, short:
   - what you built and the folder layout;
   - the controls;
   - the triangle count, draw calls and instance counts;
   - fps with the GPU string;
   - the metrics table;
   - the fish checklist table;
   - the eye-check answers.

## Checks

Keep all checks to about 20 minutes in total. Drive Chrome with `playwright-core` through `heavy`. Never re-run a long check for a tiny miss: log the miss and move on.

1. **Build:** `heavy npm run build` and `heavy npx tsc --noEmit` both pass.
2. **Errors:** serve `dist/` with `own-start` and script 60 s through every view and every verb. Expect 0 console errors and 0 failed requests.
3. **Speed:** record the GPU string, the median fps and the 95th-percentile frame time over 15 s in the Tank view and 15 s in Glide.
4. **Look metrics**
   - Run `python -I ref/measure_aquarium.py stills/front-wide.png --box <__aq.tankBox() for that still> stills/three-quarter.png --box <its box>`.
   - Each still must PASS: no MUST_PASS miss and at most 2 misses in total.
   - Fix the causes, not the metric. After 3 rounds, keep the best result and list the misses.
   - These are sanity bounds calibrated on the reference frames. They never replace the eye check.
5. **Fish:** the six sheets in `qa/fish/` and the checklist table.
6. **Live strips** in `qa/live/`:
   - a feed: 6 frames, 1 s apart, from the drop;
   - Glide: 8 frames, 2 s apart;
   - Follow: 4 frames, 1 s apart.

   At 100 %, check:
   - Does the camera ever clip into wood, rock, glass or soil, or show the room through geometry?
   - Does any fish pass through wood, rock or glass?
   - Does any fish slide without a body wave?

   Any yes: fix it.
7. **Eye check with evidence.** For each question, save the 100 % crop that answers it to `qa/crops/`, and answer yes or no in NOTES.md. A crop that shows the defect means "no": fix it, or list it under Doubtful spots. Never report it as clean. The questions:
   1. Side by side with `ref-t00`: does the front view read as the same kind of lush, lit planted tank, with an open water band?
   2. Is the water clear and neutral: no cast, no painted back wall, no grid lines?
   3. Is the moss fluffy and layered like `ref-t24`, not green noise or flat cards?
   4. Is the driftwood dark grooved bark with broken tips, not smooth tubes?
   5. Are the rocks angular dark slate with facets, not blobs?
   6. Is the carpet round leaves on runners with soil gaps, like `ref-t16`?
   7. Is every species recognisable at 100 % in the Follow view?
   8. Are the caustics soft and subtle, with no web?
   9. Does night read as moonlit, with the fish still visible?
   10. Does the UI have one dock, no duplicate controls, working hover and press states, and a working Esc?

## Finish

1. Run `own-cleanup` for your temporary servers.
2. Leave the live page running for the user: `own-start --keep python -m http.server {port} --directory dist` in your folder, and give the URL.
3. In your final reply, give:
   - the absolute path and the live URL;
   - the controls;
   - the GPU string, the median fps and the 95th-percentile frame time;
   - the metrics table;
   - the fish checklist table;
   - the eye-check yes/no list;
   - a verdict: done, or done with gaps, naming what is not done;
   - "Doubtful spots": at most 10, each with where to look (a still, a crop, or a URL with a view).

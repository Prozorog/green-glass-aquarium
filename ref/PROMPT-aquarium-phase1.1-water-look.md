# Green Glass 1.1: real water, and a scene that stops looking strange (one full pass)

You continue an existing project. You work alone and autonomously from start to finish. Do not stop to ask questions. When something is unclear, choose the option that looks most like a real planted aquarium and is closest to the reference frames. Note it under "Doubtful spots" in your final reply, and continue. If a step fails, fix it and continue from that step. Do not start over.

## Project

- **Folder:** `D:\Ai\Aquarium\Astra 6.2 aquarium`. It is a git repository with no remote.
- **Base:** tag `aquarium-p1` (commit `9459287`). Phase 1 built a 90 × 45 × 45 cm planted tank with six species, three views (Tank, Follow, Swim in), feeding, glass taps, light modes and sound. Every look is procedural TypeScript and three.js 0.186.1.
- **Read first:**
  - `ref/PROMPT-aquarium-phase1.md`, the original brief. All of its rules still hold unless this prompt changes them.
  - `NOTES.md`, the phase 1 report.
- **Refresh `ref/`:** copy `D:\Ai\Aquarium\ref\` into `ref/` again, overwriting. It now also holds:
  - this prompt;
  - `measure_aquarium.py` v1.1 (stricter on contrast and depth, see Checks);
  - `review-p1/`: the reviewer's screenshots of the phase 1 build.
- **Keep everything that works.** That means:
  - the views, verbs, UI dock, species drawer, fish studio and capture API;
  - the collision of the camera and the fish;
  - the 144 fps headroom: use it for the look.

## What the user said

The user looked at phase 1 and said: «вода не то, и странно выглядит», meaning "the water isn't right, and it looks strange".

The reviewer confirmed both. The causes are listed below, all seen in the phase 1 stills and the live page. This pass fixes all of them.

### 1. There is no water, only air in a glass box

**There is no water volume.** Things 40 cm away are exactly as crisp, saturated and bright as things 2 cm away. Inside, the fish float in front of a flat grey wall (`review-p1/p1-inside-like-air.jpg`, `stills/school-inside.png`).
- No absorption, no scattering, no depth haze.
- No suspended particles.
- No light falloff with depth.

**The surface is a flat sheet.**
- From below it is a featureless grey ceiling. The LED bar shows through it as a crisp white plank, with no ripples and no Snell's window (`review-p1/p1-surface-below-flat-grey.jpg`).
- From the front, the band under the rim is a pale flat strip with odd green fragments floating in it (top of `stills/front-wide.png`).
- In code, the water is only one `PlaneGeometry` with a planar reflection and a TIR alpha (`src/optics.ts`).

**The glass behaves like air.**
- From the 3/4 view, the side glass shows the plants straight through, undistorted. A real tank's side pane at that angle mirrors the scape and compresses the depth.
- From inside, the side glass shows the oak floor (your own Doubtful spot about Follow frame 4).

**Caustics exist in code but are invisible.** There are no light shafts and no motes.

### 2. The scene looks strange: plastic, flat-lit, toy-like

**The light is flat.** Your front still passed metrics v1.0 only at the very edge: dark share .19 against .25–.30 in the reference, luminance SD .142 against .18. Everything is evenly lit. Plant tops are not brighter than the lower leaves, the gaps between plants are not dark, and there are no visible shadows.

**The plants look like plastic aquarium decorations.**
- Stem plants are identical pairs of broad leaves on straight sticks, evenly spaced, like a fishbone.
- Sword leaves are flat, uncurved cards.
- Every leaf has the same green.
- The carpet is a flat lime colour with no shading (`review-p1/p1-carpet-flat-moss-holes.jpg`).

**Moss and rocks**
- The moss on the wood has a hard, slab-like base edge (your own Doubtful spot).
- On the rocks the moss reads as patches cut into the stone, like holes or decals (`stills/carpet-close.png`, `p1-carpet-flat-moss-holes.jpg`).

**Hardscape**
- The driftwood reads as thin antler sticks pointing up, with a smooth, stretched texture.
- The soil cross-section is chunky low-poly pebbles.

**The fish look like toys.**
- **Harlequin rasbora:** a flat orange paper cut-out with a huge hard black triangle.
- **Corydoras:** a wooden pear with wood-grain stripes and almost invisible fins (`qa/fish/corydoras.png`, `stills/carpet-close.png`).
- **Cardinal tetra:** a round tube with googly eyes (a white ring around the pupil), and a hard-edged stripe. Its front view is round, but it must be compressed.
- **Everything:** a uniform plastic clearcoat.

**Bugs**
- Small black square dots float in the water and stick to fish edges (`review-p1/p1-surface-below-black-dots.jpg`, `stills/school-inside.png`). They look like eyes drawn without their body, or a broken particle material. Find the cause and remove it.
- Your own gaps: glass-catfish transparent facets, and aliased shrimp antennae.

## The water (the main task of this pass)

The water stays clean and clear, as in a well-kept planted tank: no fog soup and no teal pool. It must still read unmistakably as water from every view. The front wide shot must keep the reference look (`ref/frames/ref-t00-front-wide.png`). The water shows most in close-ups, from inside, and at angles.

### Volume: absorption and scattering

**Method**
- A full-screen pass after the opaque and transparent scene.
- For every pixel, reconstruct the world position from depth. Intersect the camera ray with the water box (inner glass faces, from the soil top to the water surface), and take L, the length of the ray segment that lies inside the water before it hits the pixel's surface.
- This works with the camera inside or outside, and it also covers the room seen *through* the tank. That room is the open-water grey in the metrics, so it must tint and soften slightly.

**Transmission:** `exp(-σa·L)`, per cm, with σa = (0.0024, 0.0010, 0.0024). That is a faint green that keeps R ≈ B, so the metrics' neutral-water bound holds.

**In-scatter:** `inscatter · (1 - exp(-σs·L))` with σs = 0.004 per cm.
- The in-scatter colour is a pale grey-green (about `#A9B5A4`) times the light reaching that depth.
- It is brighter near the surface and about 55 % of that at the soil. Use the mid-depth of the segment.

**Results**
- About 16 % haze across 45 cm and about 30 % along the 90 cm length.
- A fish 40 cm away is visibly softer and a little greener than one 5 cm away.
- Night: the in-scatter takes the moonlight colour and intensity.

### Light falloff in the water

The LED light weakens with depth: lit surfaces at the soil get about 60 % of the light at the top. Apply it in the scene materials (a height factor in the lighting, or the shadow light's attenuation). This is part of what makes the tops glow and the bottom deep.

### Caustics: visible this time

- Project them from above in world space onto every underwater material: soil, carpet, moss, wood, rock, leaves facing up, and fish backs.
- They come from the same animated surface heightfield as the ripples, so they move with it at a 2–4 cm/s drift.
- **Visibility:**
  - +15–28 % local brightness on lit top faces seen closer than 30 cm;
  - at most +8 % on average in the front wide shot;
  - they fade on faces that point sideways and are gone on faces that point down;
  - they are slightly sharper near the surface and softer at the soil.
- **Pattern:** irregular, soft-edged bright filaments. Never a regular grid, never a cracked-glass web, never emissive. They multiply the lit diffuse colour.

### Light shafts

- 8–12 soft shafts fall from the surface under the LED bar.
- Each is about 2–6 cm wide. They sway slowly and fade toward the soil. Their brightness ripples with the caustic heightfield.
- They are visible from inside and at angles, faint in the front wide shot, and never solid bars.
- Build them as additive volume slabs with noise, or as a screen-space march toward the bar. Either way, clip them to the water box.

### Suspended particles

- 1,500–2,500 tiny motes, 0.2–0.6 mm.
- They drift on the outflow current field with a slight random walk.
- They catch the light: brighter near the top, almost invisible at the soil. They catch caustics.
- Close to the camera they become soft bokeh discs under the depth of field.
- Density is even, never snow. They exist only inside the water box.
- They are the strongest "this is water" cue from inside.

### The surface

**A real animated heightfield**
- Summed small waves.
- A steady disturbance cone from the filter outflow.
- Rings from feed drops and glass taps.
- Ripple height of a few millimetres.
- The same heightfield drives the caustics and the shafts.

**From below**
- Outside Snell's window (the critical angle of 48.6° from the vertical) the surface is a rippling mirror of the scape, with total internal reflection.
- Inside the window it refracts: the room ceiling, and the LED bar as a bright, wobbling, broken shape, never a crisp plank.
- Ripple highlights sparkle softly.

**From the front, slightly below the waterline:** a dark, rippling band of the mirrored scape, like the top band of `ref/frames/ref-t08-front-ui-bar.png`. No pale strip and no floating fragments.

**From above** (3/4 and higher):
- Fresnel reflection of the room and the light bar.
- Refraction of the scape below: offset it in screen space by the surface normal.
- Ripple glints.

**At the glass:** a thin bright meniscus line where the surface meets the glass.

### The glass

**Seen from outside**
- At grazing angles, the side and back panes act as mirrors of the scape (total internal reflection at the water–glass–air boundary), and depth through them compresses. This is the classic aquarium corner look.
- Near the normal, they show the inside with only a slight refraction offset.
- Use low-resolution planar mirrors (about 512 px) for the two side panes and the back pane. Update them every 2–3 frames and blend them by the Fresnel and TIR angle.

**Seen from inside**
- At grazing angles, the front, side and back panes mirror the scape (TIR) instead of showing the room.
- Near the normal, the room shows through, darker, through the water.
- This also fixes the oak floor in Follow frame 4.

Keep the polished edges, the thin bright edge lines and the faint green edge tint.

### Bubbles

- Keep the outflow stream and the pearling.
- Bubbles have bright rims and a slight wobble. They pop into a small ring at the surface.

## Fix the strange look

### Light and depth

- The LED bar is a strong top-down key light, about twice the fill. It casts visible soft shadows from leaves onto lower leaves, the wood and the soil. Use one shadow map plus the baked AO.
- Plant tops glow and the lower plants fall darker (the light falloff above helps).
- The gaps between plants and under the wood go deep dark, as in `ref-t00`.
- The front still must pass metrics v1.1: dark share at least .21 and luminance SD at least .16, with the reference at .25–.30 and .18. Do not pass by darkening the room or crushing the blacks: make the depth inside the scape.

### Plants: from plastic to living

**Every plant**
- Per-leaf curvature: bent along the length, slightly cupped, with a little twist.
- ±15 % variation in size and colour per stem and per leaf.
- Older lower leaves darker, a few missing.
- Backlit leaves glow yellow-green (translucency).
- No two stems the same height or lean.

**Stem plants: two types**
1. **Rotala type.** Whorls of 3–4 narrow needle leaves (8–14 mm, width ratio about 1:6) every 6–9 mm. The leaves get shorter and denser toward a bushy crown. Some side shoots.
2. **Limnophila type.** Whorls of 8–12 finely divided, feathery leaves, 2–3 cm across, in soft round tiers (like the right-hand group in `ref-t00` and `ref-t44`).

Replace the fishbone pairs everywhere.

**Swords:** arched leaves on short petioles, each curved and twisted, with lengths from 12 to 30 cm, a midrib and translucent edges.

**Crypts:** wavy strap leaves, dark green above and bronze-brown below, in loose rosettes.

**Moss**
- Overlapping irregular tufts with soft, ragged edges that drape over the wood and grow out of cracks.
- No slab or base sheet.
- On rocks it grows from cracks and seams as tufts that stick up. It is never a flat patch cut into the stone.

**Carpet**
- Leaf-level shading: an AO tint at the base of each leaf, lighter tips and leaf-to-leaf colour variation.
- Dense in the midground as in `ref-t00` and patchy at the very front (`ref-t16`).
- The soil top shows granules, not a smooth plane.

### Hardscape

**Driftwood:** move toward the reference style.
- Each island is one thick, gnarled main piece with a root flare, lying low and diagonally.
- 2–3 upward branches rise from it, thicker at the base, with broken tips.
- The thin antler sticks go.
- Deep bark grooves are real geometry on near LODs, plus a detail normal, with no visible texture stretching.
- More moss on the tops.

**Soil cross-section:** rounded granules, 2–4 mm, with varied sizes and smooth shading. No faceted low-poly pebbles.

### Fish: from toys to fish

**Every species**
- Drop the uniform plastic clearcoat. The body gets a moderate specular (roughness about 0.45, clearcoat at most 0.3), plus:
  - a thin translucent rim on fin edges and the belly, light passing through;
  - iridescence only on the masks.
- **Eyes:** a silver or gold iris filling the eye, a black pupil, and a cornea highlight. There is no white sclera ring and no googly bulge: the eye sits nearly flush.
- **Cross-section:** laterally compressed. In the front view the width is 40–55 % of the depth for tetras and rasboras.

**Cardinal tetra**
- Thinner and compressed.
- The stripe is thinner, about 12 % of the body depth, with feathered edges, an iridescent cyan-blue, and a turquoise upper edge.
- The red rises to mid-body.
- The head is translucent olive-silver.

**Harlequin rasbora**
- A silvery-pink body with a copper sheen and an orange flush toward the back.
- The black wedge is smaller (it starts under the dorsal fin and tapers to a point at the tail base) and has a soft edge.
- Translucent orange-tinted fins with rays.
- Volume shading so it never reads as a cut-out.

**Corydoras:** rebuild the shape.
- **Head and body:**
  - a big blunt head with a steep forehead and the mouth underneath;
  - the deepest point at the dorsal fin;
  - a flat belly;
  - a tapered rear body to a short peduncle.
- **Fins, all clearly visible:**
  - a tall dorsal fin with a spine;
  - pectoral spines spread sideways;
  - ventral and anal fins;
  - an adipose fin with a spine;
  - a forked tail.
- **Plates:** two rows meeting at the lateral line, as subtle relief and shading. Not wood-grain stripes.
- **Colour:** tan with a darker mask and tail-base band, and fine darker speckles.

**Glass catfish:** remove the visible transparent facets. Smooth normals, a correct transparent sort order, and only the spine, ribs and organ sac visible inside.

**Amano shrimp**
- Translucent jointed legs with thin dark joint rings, not white sticks.
- Antennae drawn with screen-space width clamping (at least 1 px, faded by coverage) so they never break into pixels.

**Update every fish-studio sheet.** Each species must still pass the 6-question checklist from the phase 1 brief.

## Stills for this pass

Copy the phase 1 stills to `qa/p1-stills/` before you overwrite anything. Then capture at 1920 × 1080:
- every phase 1 still again;
- `surface-under.png`: inside, looking up about 35° at the surface, with the mirror, Snell's window and the wobbling light bar;
- `side-glass.png`: outside, from the front-left corner at about 50°, showing the side-pane mirror and depth compression;
- `rays-motes.png`: inside, against the dark wood, with shafts and motes;
- `water-off.png` and `water-on.png`: the same pose as `school-inside.png`, with all water effects off and then on;
- `qa/before-after.png`: p1 and p1.1 side by side for the front wide, school-inside, carpet-close and moss-shrimp stills.

## Performance

Same machine and rules as phase 1: the RTX 4070 Laptop, at least 60 fps at 1920 × 1080 with DPR at most 1.5, and the look comes first.

The mirrors update at a reduced rate. The volume pass is one full-screen pass. If the frame time is over budget, lower things only in this order:
1. the mirror resolution, from 512 to 384;
2. the shaft count, from 12 to 8;
3. the far mote density.

Never lower the caustics, the volume or the surface.

## Delivery

**Git**
- Commit at each milestone: volume, surface, glass, caustics and shafts, motes, light, plants, hardscape, each fish, bugs, QA.
- Add an annotated tag `aquarium-p1.1` at the end.
- Never rewrite history and never move `aquarium-p1`.

**Shared machine**
- Run every build, typecheck, browser test and script through `heavy <command>`, as plain commands with no bash-only syntax. A "queue: … waiting" message means the job is waiting, not stuck.
- Start servers only with `own-start`.
- Never kill processes by name or by port.
- If a check is killed for memory, split it into smaller steps and run them one by one, retry later, and close the pass anyway. List any step that never passed.

**`NOTES.md`:** update it in place, adding a "1.1" section with what changed and the tables below.

## Checks

Keep all checks to about 25 minutes in total. Never re-run a long check for a tiny miss: log it and move on.

1. **Build and errors**
   - `heavy npm run build` and `heavy npx tsc --noEmit` both pass.
   - A 60 s scripted run through every view and verb gives 0 console errors and 0 failed requests.
2. **Speed:** record the GPU string, the median fps and the 95th-percentile frame time over 15 s each in Tank, Glide and Follow.
3. **Look metrics v1.1**
   - Run `python -I ref/measure_aquarium.py stills/front-wide.png --box <tankBox> stills/three-quarter.png --box <tankBox>`.
   - Both must PASS. Fix the causes, not the metric. After 3 rounds, keep the best result and list the misses.
4. **Water proof**
   - Add `window.__aq.waterProof()` in capture mode on the `school-inside` pose.
   - It renders twice, with only the volume terms (absorption plus scattering) off and then on. It returns the mean ΔE76 (sRGB to Lab) per bin of the in-water path length L: 0–10 cm, 10–20 cm, 20–35 cm, and more than 35 cm. It also returns the pixel count of each bin.
   - **Targets** (computed from the coefficients above on wall, plant, moss and wood colours):
     - 0–10 cm: at most 3;
     - 10–20 cm: 2–8;
     - 20–35 cm: 4–13;
     - more than 35 cm: 5–18.
     - The values must rise with depth.
   - Above a range means fog soup; below it means air. Fix the model, not the bins.
   - Report the table.
5. **Fish:** regenerate the six sheets in `qa/fish/` and fill in the checklist table.
6. **Eye check with evidence**
   - For each question, save the 100 % crop that answers it to `qa/crops/` (prefix `p11-`), and answer yes or no in NOTES.md.
   - A crop that shows the defect means "no": fix it, or list it under Doubtful spots. Never report it as clean.
   - **The questions:**
     1. Inside, does it read as water at first glance: depth haze, motes, shafts, caustics on the moss and the wood?
     2. From below, is the surface a rippling mirror with a Snell's window and a wobbling, broken light bar?
     3. From the front, does the band under the rim show the dark mirrored scape like `ref-t08`, with no pale strip or fragments?
     4. Does the side glass mirror the scape at the corner angle, and from inside does no grazing pane show the room?
     5. Is the front wide still clean water, not fog, with the reference look kept? (Look at `water-off`/`water-on` and the compare image.)
     6. Do the plants read as living plants: curved leaves, two stem types, varied greens, glowing backlit leaves, no fishbone?
     7. Are the moss tufts soft-edged and draping, with none of them cut into the rock?
     8. Is the wood thick and gnarled with a root flare, with no antler sticks?
     9. Is every fish free of plastic, googly eyes or cut-out flatness? Is the corydoras a fish, not a pear?
     10. Are there no black dots anywhere, in 4 inside frames at 100 %?

## Finish

1. Run `own-cleanup` for your temporary servers.
2. Leave the live page running for the user on the new build.
   - Run `own-start --keep python -m http.server {port} --directory dist` in the project folder.
   - If it answers that it is already running, the server already serves `dist/` from disk and the new build is live: reload it once to confirm.
   - Give the URL.
3. In your final reply, give:
   - the URL;
   - what changed, in short;
   - the speed table, the metrics table, the water-proof table and the fish checklist;
   - the eye-check yes/no list;
   - a verdict: done, or done with gaps, naming what is not done;
   - "Doubtful spots": at most 10, each with a still, a crop or a URL with a view to check it.

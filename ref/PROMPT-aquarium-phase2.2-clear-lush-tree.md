# Green Glass 2.2: clear water, a real mossy root and tree, a lush scape like the reference, and a closer Wide view (one full pass)

You continue an existing project. You work alone and autonomously from start to finish. Do not stop to ask questions. When something is unclear, choose what makes the tank look most like the user's reference photo, `ref/backdrop/ref-backdrop-table.webp`. Note it under "Doubtful spots" in your final reply, and continue. If a step fails, fix it and continue from that step. Do not start over.

## Project

- **Folder:** `D:\Ai\Aquarium\Astra 6.2 aquarium`. It is a git repository with no remote. Do not add one.
- **Base:** tag `aquarium-p2.1` (commit `ab45277`). Never move the earlier tags.
- **Read first:**
  - `ref/PROMPT-aquarium-phase2.1-gallery-root-fish.md`;
  - your "2.1" section in `NOTES.md`;
  - the earlier prompts in `ref/`, whose rules still hold unless this prompt changes them.
- **Refresh `ref/`:** copy `D:\Ai\Aquarium\ref\` into `ref/` again, overwriting. It now also holds `measure_clarity.py`.
- **Keep everything that works:**
  - the plaster wall, the table, the camera limits, the wall light by time, the clock and the schedule;
  - the water volume and the cache;
  - every view, verb and fish;
  - the plant audit and the motion clearances.

## What the user said about 2.1

The user wrote, in Russian:
- «чего-то не хватает»: something is missing;
- «спереди чересчур мутный»: from the front it is far too murky;
- «сверху дерево странное»: the tree on top looks strange.

The reviewer checked the stills, the live page on the Iris Xe and the numbers. These are the causes.

### 1. "Murky": the back of the tank dissolves into the bright wall

The black level is fine: the darkest 1 % of pixels is 0.014. The problem is that the plants in the back and middle turned pale and milky against the bright plaster.

Front wide shot, tank interior:

| Measure | 2.1 | Your reference photo | The old reference frames |
|---|---:|---:|---:|
| Washed-out pastel greens, share of the interior | **0.070** | 0.029 | 0.006 |
| Pastel greens, share of all plant pixels | **0.142** | 0.082 | 0.013 |
| Median luminance of the back stem plants | **0.75** | — | — |
| Median luminance of the open water behind them | 0.81 | about 0.76 | — |

The open water may stay bright, as in the reference. But the plants must stay saturated and keep their shadows, so that they stand out against the water. Today they fade into it like fog.

Two more things read as murk:
- **The band under the water surface** is a grey slab (luminance 0.34, against 0.81 for the open water just below it), sprinkled with green specks. It reads as a dirty stripe across the top.
- **Both ends of the tank** show the side panes as flat, opaque grey-white panels.

**Likely causes, to check one by one:**
- leaf transmission picking up the bright wall behind the plants;
- the environment light from the bright wall lifting every shaded side;
- the brightness the water-volume fill gives back;
- any glare or haze in the post pass;
- the exposure.

Find which ones produce the pastel, and fix the cause.

### 2. "The tree is strange"

Compare `stills/tree-close.png` and `qa/compare-backdrop.png` with the reference.

**The emersed wood**
- It is a straight pole, plus a separate log that hangs in the air with a flat sawn end.
- Its moss is a flat, streaky green strip, like a carpet runner glued on top.
- In the reference it is **one gnarled, organic root mass**: several twisting branches leave the water, fuse into a thick mass and carry plump moss cushions.

**The tree**
- It is a Y-shaped stick with large pale leaf cards at the branch tips, like palm fronds.
- In the reference it is a **bonsai-like tree with a dense, cloud-like crown** made of many tiny leaves on curving, forking branches.

**Size**
- In the reference, the emersed mass (wood, moss and tree) fills about **50 %** of the rectangle from the rim up to the crown top, across the tank's width.
- In 2.1 it fills **15 %**.

### 3. "Something is missing"

**Lushness**
- In the reference, the wood and stones under water are covered in moss and ferns, with a big rounded moss hill in the front right. It is a green, overgrown world.
- Ours has bare wood under the water and a generic stem-plant backdrop.

**Framing**
- In the Wide view the tank is 35 % of the frame width. A huge black pendant with cables dominates the top, and the hoses show under the table.
- In the reference, the tank and its root fill the frame and no lamp is visible.

### 4. Your own open points from 2.1

- **Fish:**
  - the honey gourami and the panda corydoras look smooth and slightly plastic;
  - the rummy-nose head is a flat red cap;
  - the harlequin's wedge reads like a decal;
  - the otocinclus show their bellies on the front glass.
- **Stones:** the large stone has regular banding and a pinch.
- **Sand path:** it shows as a column in the soil section.
- **Inside:** the crown is lost in the bright Snell's window.
- **Pendant:** its underside is a hard white slab.
- **Iris Xe speed:**
  - Glide and Follow fell to 36 fps (they were 48 in phase 2);
  - only Wide reaches 50 fps.
- **First visit:** 15.8–21.4 s on the Iris, against a target of 8 s.
- **Dock label:** it still says "6 species · 57". There are now 8 species and 93 animals.

## A. Clear water and a deep, saturated scape

- **The backdrop stays.** The wall stays bright and the open water stays light, as in the reference.
- **Plants keep their colour at every depth.**
  - Back plants are saturated greens, slightly darker and bluer with distance through the water, never pale or milky.
  - The insides of dense stands and the undersides of leaves fall into real shade.
  - Backlit leaves glow saturated green, never white-green.
- **The band under the surface,** seen from the front:
  - It mirrors the scene below it: plant tops and fish, rippled.
  - Its brightness is 75–100 % of the open water just below it.
  - A thin bright meniscus line runs along it.
  - Algae specks on the surface film appear only from Algae 70, never at the default 35.
- **Side panes:** seen from the front they are clear glass that shows the interior and its mirror image, as the left pane does in the reference. Never a flat grey panel.
- **Measure** with `python -I ref/measure_clarity.py`. Both the front wide and the three-quarter stills must PASS:
  - pastel share at most 0.035;
  - pastel share of plant pixels at most 0.09;
  - median plant saturation 0.45–0.75;
  - green hue 86–110°.

  The reference photo and the three old reference frames pass it. The 2.1 front still fails it. Fix the causes, not the metric. At most 3 rounds.

## B. One organic root mass and a real bonsai tree

### The root

- **One continuous piece.** The right island's underwater root sends **3–5 twisting branches** out through the water surface at different points. Above the water they merge into one thick, gnarled mass, 15–30 cm above the rim.
- **The arm** grows out of that mass as a natural branch. It tapers, carries side twigs and ends in a naturally broken, splintered tip. Never a flat cut, a separate log or a gap.
- **Wood:** deeply grained and weathered, with cracks, knots and hollows. Below the water it continues smoothly as the same piece.
- **Moss on the wood** is plump 3D cushions, not a strip or a texture:
  - rounded tufts, 2–6 cm across, built from fine fronds;
  - varied greens, darker in the gaps, with a few dry brown bits;
  - covering 50–70 % of the upper faces of the mass and the arm;
  - a few moss strands hanging under the arm.
- **Between the moss:** thin emersed grass tufts and small ferns.

### The tree

A bonsai-like tree grows from the top of the mass.

- **Base:** thick at the bottom, with exposed roots gripping the moss.
- **Trunk:** twisting, 15–20 cm tall.
- **Branches:** they curve and fork over 3–4 levels.
- **Crown:** 5–9 rounded foliage pads.
  - Each pad is made of many small leaves, 6–12 mm long, never longer than 12 mm. In total there are at least 3,000 leaves.
  - Darker inside the pads, lighter on their outer faces, glowing saturated green where the pendant backlights them.
  - The silhouette is cloud-like, wider than it is tall, as in the reference.
  - No leaf cards at the branch tips, no palm-frond clusters.

### Size and checks

- **Size:** in the Wide still, the emersed mass (wood, moss and tree) fills 35–55 % of the rectangle from the rim up to the crown top, across the tank's width. Measure the share of non-wall pixels in that rectangle. The reference is 0.50; 2.1 is 0.15.
- **Inside:** looking up through Snell's window, the crown reads as a darker, leafy silhouette against the bright window. The exposure inside the window must not swallow it.
- **`plantAudit()`** still holds for the new root, moss, grass and leaves: nothing floats and nothing intersects.

## C. A lush scape, as in the reference

- **Moss under the water:**
  - Moss cushions cover 40–60 % of the upper faces of every root under the water.
  - Small ferns sit in the forks.
  - Moss grows in the cracks of the stones.
- **The moss hill:** one large, rounded mound in the front right, 10–15 cm tall, grown over a stone, with a soft cushion texture. It replaces part of the carpet there, as in the reference.
- **Stem plants:** keep them in the back, but thin them where they hide the base of the root mass.
- **Stones:** remove the regular banding and the pinch on the large stone.
- **Sand path:** it is a surface layer 1–2 cm thick over the soil. In the soil section it shows as a thin light layer, not a column.

## D. Framing: put the tank first

**Wide view**
- The tank fills 55–70 % of the frame width. It is 35 % today.
- The pendant itself is out of frame: only its light, and at most the lower ends of its two cables, show.
- The table top sits in the lower third of the frame.
- The dock never covers the tank.

**Under the table:** route the hoses behind the rear legs, in shadow, so they are not seen from the front views.

**Pendant underside:** a diffuser with a soft gradient and a slight glow. Never a hard white slab, in any view.

## E. Fish: remove the plastic

- **Honey gourami and panda corydoras:**
  - micro-normal scale or plate texture, and a soft sheen that changes with the angle;
  - slight translucency at the fin edges and the thin belly edge;
  - small colour variation across the body;
  - translucent fins with visible rays, never opaque colour.
- **Rummy-nose tetra:** the red is a glowing, translucent gradient. It is brightest on the snout and around the eye, and fades into the silvery body behind the gill cover. Never a flat cap. The tail bars must be bold enough to read at the Follow distance.
- **Harlequin rasbora:** the wedge has a soft gradient at its front edge, follows the curve of the body and takes the body's sheen. The body is copper-pink over silver, with a pale belly.
- **Otocinclus:** they rest mostly on leaves, wood and the side panes, where their side shows. At most one at a time on the front glass.
- Update the studio sheets in `qa/fish/`.

## F. Speed, loading and the dock

### 1. Iris Xe

- **Glide and Follow** fell from 48 to 36 fps in 2.1. Find what 2.1 added to those views and make it cheap without changing the look. For example:
  - the above-water cube capture could update only when the light changes;
  - distant fish could use LOD.
- **Targets:** unchanged from 1.2, in every view.

### 2. First visit

- **Plant placement** takes 8.8 s in the browser. Run the same generator at build time, in Node, and ship its output as a compressed binary file in `dist/`. It is still produced only by your own code. The browser loads it like a cache hit, and IndexedDB stays as the second layer.
- **Shader warm-up** takes 8.2 s. Use parallel shader compilation where available, and show the tank progressively, so the first frame comes early and the detail fades in without hitches.
- **Target on the Iris:** a first visit of at most 8 s.

### 3. The dock label

The dock label shows the real species and animal counts, read from the data: "8 species · 93".

## Stills for this pass

Copy the 2.1 stills to `qa/p21-stills/` first. Capture at 1920 × 1080, at 13:00 clear, Algae 35:
- every 2.1 still again;
- `moss-hill.png`: a close-up of the moss hill and the mossy wood under the water;
- `root-mass.png`: the emersed mass from the three-quarter view, at 100 %;
- `qa/before-after-22.png`: 2.1 against 2.2 for Wide, the front wide, `tree-close` and `waterline`.

## Delivery

**Git**
- Commit at each milestone: clarity, root mass, tree, underwater moss and hill, framing, fish, speed and loading, QA.
- Add an annotated tag `aquarium-p2.2` at the end.
- Never rewrite history and never move older tags.

**Shared machine**
- Run every build, typecheck, browser test and script through `heavy <command>`, as plain commands with no bash-only syntax.
- Start servers only with `own-start`.
- Never kill processes by name or by port.
- If a check is killed for memory, split it into smaller steps, retry later, and close the pass anyway.

**`NOTES.md`:** add a "2.2" section.

## Checks

Keep all checks to about 30–40 minutes in total. Never re-run a long check for a tiny miss: log it and move on.

1. **Build and errors**
   - `heavy npm run build` and `heavy npx tsc --noEmit` pass.
   - A 60 s scripted run through every view, the orbit limits, Day-lapse, every weather, Calm mode and feeding gives 0 console errors and 0 failed requests.
2. **Speed on both GPUs:** 15 s each in Tank with a ±70° orbit, Glide, Follow, Wide and Day-lapse. Report the median fps, the 95th-percentile frame time and the worst frame after 5 s.
3. **Loading on the Iris:** the first visit on a fresh profile, and a return visit.
4. **`measure_clarity.py`** on the front wide and the three-quarter stills: both must PASS.
5. **Measured shares:** the emersed-mass coverage in Wide (35–55 %) and the tank width in Wide (55–70 %). Also report the 2.1 wall check again.
6. **`waterProof()` and `plantAudit()`** are within their targets.
7. **Eye check with evidence**
   - Save 100 % crops to `qa/crops/` (prefix `p22-`) and answer yes or no in NOTES.md.
   - A crop that shows a defect means "no": fix it, or list it under Doubtful spots.
   - **The questions:**
     1. Front wide: is the water clear and the scape deep and saturated, with no milky back plants, no grey slab under the surface and no grey side panels?
     2. Is the emersed part one organic, mossy root mass with plump moss cushions and no flat strip, no floating log and no sawn end?
     3. Does the tree read as a small bonsai with a dense, cloud-like crown of tiny leaves?
     4. Side by side with the reference in `qa/compare-backdrop.png`, does Wide now carry the same feel: a lush mossy tank, the tank first, no lamp in view?
     5. Are the wood and stones under water mossy, and does the moss hill read as soft moss?
     6. In the studio, do the gourami, panda, rummy-nose and rasbora look like real fish, not plastic?
     7. Is it smooth on the Iris in every view, and is the first visit within 8 s?

## Finish

1. Run `own-cleanup`.
2. Leave the live page running for the user on the new build.
   - Run `own-start --keep python -m http.server {port} --directory dist`. If it is already running, reload it once.
   - Give the URL.
3. In your final reply, give:
   - the URL;
   - a short list of what changed;
   - the speed and loading tables;
   - the clarity, coverage and width numbers;
   - the eye-check yes/no list;
   - a verdict: done, or done with gaps, naming what is not done;
   - "Doubtful spots": at most 10, each with a still, a crop or a URL with a view to check it.

# Green Glass 3: caring for the tank (one full pass)

You continue an existing project. You work alone and autonomously from start to finish. Do not stop to ask questions. When something is unclear, choose the option that feels most like really looking after a planted tank: calm, tactile and satisfying. Note it under "Doubtful spots" in your final reply, and continue. If a step fails, fix it and continue from that step. Do not start over.

## Project

- **Folder:** `D:\Ai\Aquarium\Astra 6.2 aquarium`. It is a git repository with no remote.
- **Base:** tag `aquarium-p2.2`. Never move the earlier tags. Do not add a remote.
- **Read first:**
  - `ref/PROMPT-aquarium-phase1.md`;
  - `ref/PROMPT-aquarium-phase1.2-smooth-lived-in.md`;
  - `ref/PROMPT-aquarium-phase2-room-and-clock.md`;
  - `ref/PROMPT-aquarium-phase2.1-gallery-root-fish.md`: the apartment is gone, and the tank now stands on an old table against a plaster wall;
  - `ref/PROMPT-aquarium-phase2.2-clear-lush-tree.md`: clear water, one mossy root mass with a bonsai tree, a lush scape, a closer Wide view;
  - `NOTES.md`.

  All of their rules still hold unless this prompt changes them.
- **Refresh `ref/`:** copy `D:\Ai\Aquarium\ref\` into `ref/` again, overwriting.
- **Keep everything that works:**
  - the tank, scape, water and fish, the emersed root with its tree, the wall, the table and the pendant;
  - the ±70° orbit limit;
  - the clock, the tank light schedule, the wall light by time and weather, Calm mode and sound;
  - every view and verb, and the capture API;
  - `waterProof()` and `plantAudit()`.

## Step 0: close the phase 2.2 gaps first

Open your "2.2" section in NOTES.md. Fix every eye-check "no", every unmet speed or loading target and every open Doubtful spot that you can fix within about an hour. Commit that work. Log what is still open, then start the care loop.

## What the user wants

The user chose "caring for the aquarium" as the next feature:
- algae grows over time and you clean it off the glass with a scraper by dragging the mouse;
- a siphon for water changes;
- trimming the plants;
- overfeeding makes the water cloudy and feeds the algae;
- the shrimp and snails eat algae.

It is a **cosy toy, not a test**:
- no fish ever dies or gets sick;
- nothing scolds the user;
- there is no fail state;
- the worst case is a messy, overgrown tank that is still pretty and is fun to bring back.

Every action must feel good: visible change, particles, sound, and the fish reacting.

## A. Algae you can actually see

In 1.2 the Algae slider at 0, 35 and 100 looks almost the same in the front wide shot (`stills/algae-0-35-100.png`). The care loop needs algae that you can see and wipe off.

### The scale

| Level | Look | How it reads |
|---|---|---|
| 0 | Just cleaned | Spotless glass, fresh leaves. |
| 35 | Lived-in, the default for a new tank | Reads as real at a glance, not as dirty. |
| 70 | Due for a clean | A clear green-brown film on the back and side panes, visible spot algae on the front glass near the soil, hair algae tufts visible on the wood at the wide shot, brown dust on rocks and sand. |
| 100 | Neglected but still pretty | All of the above, stronger. The front glass has a light even green haze that softens the view. Long hair-algae wisps wave from the wood. Some leaves are dusted brown. |

**Measured on the front wide shot,** over the tank box:
- the mean ΔE76 between level 0 and level 100 is at least 4;
- between 0 and 35 it is at least 1.

### Masks you can edit

Algae lives in per-surface masks that the care tools can change locally: the front, side and back panes, and the wood, rocks and leaves. The glass masks must have at least about 5 mm resolution, so a wiped stripe has clean, soft edges.

## B. The tank state

The tank state holds:
- the algae on each surface (the masks);
- mulm and detritus on the soil;
- dissolved nutrients;
- water clarity;
- the height of each plant;
- leftover food;
- the time since the last water change.

**Saving**
- It is saved in `localStorage` (versioned, every read and write inside try/catch).
- When it cannot be read, the tank starts fresh at level 35.

**Tank time**
- It runs with the clock from phase 2.
- **Live:** when the user comes back, the time they were away is applied, capped at 14 days.
- **Day-lapse:** speeds the state up with the day.
- **Week-lapse,** a new control: plays 7 tank days in 60 s, so the user can watch algae creep and plants grow.

**Simple growth rules**
- Algae grows with the hours of tank light × the nutrients. It grows fastest on the glass and the high wood, and slowest on the shaded front glass near the top.
- Nutrients rise with leftover food and with the time since the last water change. They fall with a water change and with healthy plant growth.
- Leftover food rots: after about 1 tank day it raises the nutrients and makes the water slightly hazy (clarity down) for about a day.
- Mulm collects slowly on the soil, mostly against the front glass and in the gaps of the carpet.
- **Stem plants** grow a node about every 1–2 tank days, up to the surface. There they bend and trail along the surface.
- **Rosettes** add a leaf now and then. Old leaves yellow and melt slowly.

**Debug:** `window.__aq.tank` exposes the state, `setLevel(n)` and `advance(days)`. A "Reset tank" button sits in the settings.

## C. Care tools

Add a **Care** group to the dock with Scraper, Siphon, Trim and Feed. Feed moves into this group from its current place. Each tool:
- has its own cursor or hand-held object in the scene;
- has its own sound;
- is cancelled by Esc or by picking it again.

### 1. Scraper

**Using it:** a magnetic glass cleaner. You drag on the front pane, or on a side pane when the orbit faces it.
- The outer half of the magnet follows the pointer.
- The inner pad, a rounded dark felt block, follows it inside the glass.

**The wiped stripe**
- Each drag wipes a clean stripe about 5 cm wide into the algae mask, with soft edges.
- Fast strokes leave a few thin streaks, so it takes a second pass to make it perfect.

**Feedback**
- Algae flakes peel off as small green specks and drift slowly down through the water.
- Fish and shrimp come and pick at the drifting flakes.
- The sound is a soft squeak whose pitch and loudness follow the drag speed.

**Satisfaction:** cleaning the whole front glass from level 70 takes about 10–15 s of dragging, and the view clears visibly.

### 2. Siphon: the water change

**Siphoning the soil**
- Drag a clear gravel-vacuum tube over the soil. Mulm specks swirl up into the tube and vanish, so the soil under the tube visibly cleans.
- While the siphon runs, the **water level drops**, up to 30 %. All of these follow the new level smoothly:
  - the surface, the mirrors and the caustics;
  - the glass waterline and the outflow;
  - the meniscus ring around the emersed root, and the wet band on the wood;
  - the swim and glide limits.
- Fish come to nibble at the stirred-up bits.

**Refill:** a "Refill" button pours fresh water from a jug onto a small plate, as aquarists do so that the soil does not stir. You see a stream, bubbles and a short cloud of fine particles that settles in about 20 s. The level rises back smoothly.

**After a water change**
- Nutrients drop and clarity returns.
- The fish get livelier and brighter for a while, as real fish do.

### 3. Trim

**Cutting**
- Drag across a stem with the scissors to cut it at that height.
- The cut top floats up, drifts at the surface and turns slowly with the current.

**What to do with the cut tops**
- Drag a floating top into the soil to plant it as a new stem. It starts short and grows with the rules in B.
- Or tap it to take it out.

**Tweezers** (the same tool, a tap on a leaf): pluck a yellow or melting old leaf.

The fish dart away from the scissors, then come back.

### 4. Feed

**Portions:** one tap is one pinch of flakes.

**Eating**
- The fish eat what they can in about a minute.
- Leftovers sink and lie on the soil, where the corydoras and the shrimp clean them up over time.

**Overfeeding:** more than about 3 pinches in a short time leaves visible leftovers. That feeds the rot, the haze and the algae from B.

## D. The clean-up crew

**New: 5 nerite snails**
- **Look:** a domed shell about 1.5–2 cm, olive with black zebra stripes, a soft grey foot gliding on its edge, and two short antennae.
- **Movement:** they crawl slowly on the glass, wood and rocks.
- **Eating:** where they crawl over algae they leave clean, wandering trails in the mask.
- **Eggs:** now and then one leaves a few tiny white egg dots on the wood.
- They join the species drawer, the fish studio and Follow.

**Amano shrimp:** they graze the algae on the wood, moss and leaves, and slowly reduce it locally where they work.

**Otocinclus** (added in 2.1): they rasp the glass and the broad leaves. Where one rests and rasps for a while, it leaves a small clean oval in the algae mask.

## E. The tank card

A small card in the dock or the "i" panel shows:
- the tank day;
- the algae level;
- the water clarity;
- the days since the last water change;
- which plant stand needs a trim.

It also keeps a short, gentle log, for example:
- "Day 6: brown dust on the rocks. Diatoms. The snails love it."
- "Day 9: the Limnophila reached the surface."
- "Day 9: water changed. Everyone looks brighter."

The tone is calm and friendly. No red warnings and no scores.

**A small reward:** after a full care session (glass clean, water changed, trimmed), the next lights-on shows a fresh tank: brighter fish and stronger pearling that afternoon.

## Speed and look principles

- **Cheap techniques:**
  - mask textures updated only where a tool touches them;
  - particles in a single instanced pool;
  - plant growth by revealing the nodes of pre-generated stems, not by regenerating geometry each frame.
- **The water level is one value** that every water system reads.
- **Never cut the look for speed.** The Iris and RTX targets from phase 2 still apply in every view, and while each tool is in use.
- **No hitches:** no shader compile after the fade-in, and no main-thread work over 8 ms.

## Stills for this pass

Copy the phase 2.2 stills to `qa/p22-stills/` first. Capture at 1920 × 1080:
- every phase 2.2 still again;
- `algae-0-35-70-100.png`: four front wide shots side by side;
- `scrape-before-after.png`: the front glass at level 70, before, mid-stroke with flakes and fish, and after a full clean;
- `siphon-mid.png`: the tube on the soil, mulm swirling, the water level lowered;
- `refill-cloud.png`: the pour onto the plate, bubbles and the particle cloud;
- `trim.png`: cut tops floating at the surface;
- `snail-trails.png`: a close-up of a side pane at level 70 with snail trails;
- `weeklapse-strip.png`: six front frames over a 7-day week-lapse with no care.

## Delivery

**Git**
- Commit at each milestone: phase 2.2 gaps, algae visibility and masks, tank state, Scraper, Siphon and water level, Trim and growth, Feed, snails and crew, the tank card, QA.
- Add an annotated tag `aquarium-p3` at the end.
- Never rewrite history and never move older tags.

**Shared machine**
- Run every build, typecheck, browser test and script through `heavy <command>`, as plain commands with no bash-only syntax.
- Start servers only with `own-start`.
- Never kill processes by name or by port.
- If a check is killed for memory, split it into smaller steps, retry later, and close the pass anyway.

**`NOTES.md`:** add a "3" section.

## Checks

Keep all checks to about 30 minutes in total. Never re-run a long check for a tiny miss: log it and move on.

1. **Build and errors**
   - `heavy npm run build` and `heavy npx tsc --noEmit` pass.
   - A 60 s scripted run uses every tool, the week-lapse, a full water change with refill, a trim with replanting, overfeeding and "Reset tank", and gives 0 console errors and 0 failed requests.
2. **Save and load**
   - Set the state, reload, and the tank comes back the same.
   - `advance(10)` gives a visibly overgrown but pretty tank.
3. **Speed on both GPUs**
   - 15 s each: Tank with a slow orbit, the scraper being dragged, the siphon running, and the week-lapse.
   - The phase 2 targets apply.
4. **Algae ΔE:** the 0 to 100 and 0 to 35 targets from A are met. Report the values.
5. **The 2.1 wall check** still meets its targets at level 35, 13:00 clear, and `ref/measure_clarity.py` still PASSes on the front wide still at level 35 with clear water. Metrics v1.1 stay diagnostics only.
6. **Eye check with evidence**
   - Save 100 % crops to `qa/crops/` (prefix `p3-`) and answer yes or no in NOTES.md.
   - **The questions:**
     1. Is the difference between levels 0, 35, 70 and 100 obvious in the front wide shot?
     2. Does a scraper stroke leave a clean, soft-edged stripe, with flakes that drift and fish that come to eat them?
     3. Does the water level drop and rise smoothly, with the surface, mirrors, caustics and waterline all following, and no gaps or glitches?
     4. Do cut tops float, and does replanting one make a new stem in the soil?
     5. Do the snails read as snails, and do their trails show on the algae?
     6. Do the tank card and its log read as calm and friendly?
     7. Does each tool feel good: sound, particles, fish reactions, no lag?

## Finish

1. Run `own-cleanup`.
2. Leave the live page running for the user on the new build.
   - Run `own-start --keep python -m http.server {port} --directory dist`. If it is already running, reload it once.
   - Give the URL.
3. In your final reply, give:
   - the URL;
   - what changed;
   - the phase 2.2 gaps you closed and those still open;
   - the speed table;
   - the algae ΔE values;
   - the eye-check list;
   - a verdict: done, or done with gaps;
   - "Doubtful spots": at most 10, each with a still, a crop or a URL to check it.

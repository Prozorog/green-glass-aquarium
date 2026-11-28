# Green Glass

## 2

**Done with gaps.**

The original tank and cabinet sit beside a tall steel bay window in **Rain over the City**. Slate roofs, wet roof seams, soft foliage silhouettes and rows of lit windows sit on three parallax layers. A turned linen sofa, a throw, a travertine table with a steaming mug and an open book, an oak shelf, and a paper lantern frame the Room camera. The room geometry, surface textures, rain and skyline are drawn in code at runtime. [Rain at 20:00](http://localhost:4101/?view=room&time=20%3A00&weather=rain) · [Native rainy still](stills/room-rain-dusk.png) · [Matched 1.2 and 2 views](qa/before-after-2.png)

The paper shade provides a warm pool on the wood and a grazing reflection in the bay. Its radial depth map bakes from the room furniture during startup. Wide exterior views add contact shadows estimated from scene depth. Stone pores, glazed pottery, grain and cloth fibres use procedural surface detail. The sofa and camera were repositioned to expose the window corner, the mug and the table in the same shot. [Room and overview crops](qa/crops/p2-01-room.png)

### Time, light and controls

- Live follows the computer clock. Solar altitude uses the date and a model latitude of 40° N. Manual time maps the same seasonal curve to keep the 18:30 Golden preset near sunset throughout the year. The wall clock keeps showing the computer time. [Morning](stills/room-morning.png) · [Golden](stills/room-golden.png) · [Day-lapse strip](stills/daylapse-strip.png)
- Time contains Live, the time slider, Day-lapse, weather, tank light, floor lamp brightness and Algae. The tank timer dims through moonlight and offers a one-hour light override when opened while the tank is sleeping. Day-lapse advances 24 hours in 120 seconds and returns to Live. [Moonlight](stills/room-night.png) · [Tank lit at 20:00](stills/tank-glow-night.png)
- Procedural audio includes the pump, outflow, distant city, rain, train and an optional electric-piano loop. Sound preferences survive reload. Calm or F starts the moving shots. Input restores the interface, and Shift+F feeds at the pointer. Calm dissolves while the incoming camera moves, using a gently reprojected frame from the outgoing shot.
- The capture API still accepts numeric simulation seconds via `__aq.setTime()`. It also accepts clock strings such as `__aq.setTime('20:00')` and `__aq.setWeather('rain')`. The archived 1.2 stills are under `qa/p12-stills/`. The repeated compositions use 13:00 clear, including the old still called `night.png`.

### Build and errors

`heavy npm run build` and `heavy npx tsc --noEmit` passed. The 60.034-second Chrome interaction check recorded **0 console errors and 0 failed requests**. It exercised all views, Calm by button and key, Day-lapse, all four weather choices, time presets, tank and lamp controls, Algae, feeding, and sound preferences with the browser's system reduced-motion preference enabled. The separate capture advanced a complete Day-lapse and confirmed its return to Live. Four aquarium HDR readbacks reported zero non-finite pixels. Vite reported the bundle-size warning. [Interaction log](qa/p2-live.json) · [Capture and audit readings](qa/p2-capture.json)

### Speed on both GPUs

Each view ran for 15 seconds in Chrome at 1920 × 1080 CSS pixels. Iris Xe used a 1920 × 1080 drawing buffer and the RTX used 2880 × 1620. Both final performance runs recorded zero console errors and failed requests. Ambient occlusion and the underwater light shafts use the same texture sampler on Lite because their camera-distance ranges are disjoint. [Iris Xe run](qa/p2-speed-iris.json) · [RTX run](qa/p2-speed-rtx.json) · [Frame pacing](qa/crops/p2-10-pacing.png)

| Adapter | View | Median FPS | P95 frame time | Worst frame after 5 s | Worst main-thread frame work |
|---|---|---:|---:|---:|---:|
| Intel Iris Xe | Tank | 48.08 | 27.9 ms | 173.6 ms | 8.3 ms |
| Intel Iris Xe | Glide | 47.85 | 27.9 ms | 34.7 ms | 6.2 ms |
| Intel Iris Xe | Follow | 48.08 | 21.2 ms | 28.1 ms | 5.7 ms |
| Intel Iris Xe | Room | 71.94 | 20.9 ms | 21.2 ms | 8.3 ms |
| Intel Iris Xe | Day-lapse | 48.08 | 21.2 ms | 28.0 ms | 6.5 ms |
| RTX 4070 Laptop | Tank | 144.93 | 13.9 ms | 14.1 ms | 11.5 ms |
| RTX 4070 Laptop | Glide | 142.86 | 13.9 ms | 27.8 ms | 9.9 ms |
| RTX 4070 Laptop | Follow | 144.93 | 7.1 ms | 20.8 ms | 7.6 ms |
| RTX 4070 Laptop | Room | 144.93 | 7.1 ms | 13.8 ms | 8.8 ms |
| RTX 4070 Laptop | Day-lapse | 144.93 | 7.1 ms | 7.3 ms | 7.7 ms |

The RTX met the 60 fps median target across all five views. On Iris Xe, Room met the frame-time targets at 71.94 fps and 20.9 ms P95. The other four views were below the 50 fps median target. Tank and Glide exceeded 25 ms at P95, and the Iris Tank run included a 173.6 ms frame after the first five seconds. The 8 ms main-thread work target was exceeded on Tank and Room on Iris Xe and on Tank, Glide and Room on the RTX.

### Per-pass GPU time

The tables show median milliseconds from `EXT_disjoint_timer_query_webgl2`. An em dash marks a pass that was idle in the sampled window. The Iris Glide scene pass went from 15.633 ms on the first Phase 2 profile to 12.483 ms here. It remains the largest pass in that view. [First Iris profile](qa/p2-profile-base-iris.json)

#### Intel Iris Xe

| Pass | Tank | Glide | Follow | Room | Day-lapse | Calm |
|---|---:|---:|---:|---:|---:|---:|
| wave field | 0.617 | 0.623 | 0.663 | 0.726 | 0.642 | 0.781 |
| room sun shadow | — | — | — | — | 0.662 | — |
| moving shadows | — | — | — | — | — | — |
| scene and room | 9.676 | 12.483 | 9.379 | 7.484 | 10.742 | 8.357 |
| tank mirrors | 1.453 | 1.182 | 2.070 | 1.931 | 1.458 | 1.826 |
| suspended particles | 0.181 | 0.178 | 0.183 | 0.171 | 0.178 | 0.176 |
| light shafts | — | 0.170 | 0.177 | — | — | — |
| room ambient | 0.208 | — | — | 0.192 | 0.205 | 0.212 |
| water and display | 2.063 | 2.179 | 2.250 | 1.524 | 2.183 | 2.003 |
| Calm dissolve | — | — | — | — | — | 0.802 |

#### RTX 4070 Laptop

| Pass | Tank | Glide | Follow | Room | Day-lapse | Calm |
|---|---:|---:|---:|---:|---:|---:|
| wave field | 0.052 | 0.054 | 0.052 | 0.053 | 0.054 | 0.050 |
| room sun shadow | — | — | — | — | 0.047 | — |
| moving shadows | 0.474 | 0.299 | 0.443 | 0.157 | 0.186 | 0.159 |
| scene and room | 4.102 | 3.937 | 3.383 | 2.620 | 4.332 | 2.620 |
| tank mirrors | 1.370 | 2.884 | 1.543 | 1.973 | 1.415 | 1.848 |
| suspended particles | 0.037 | 0.034 | 0.035 | 0.035 | 0.038 | 0.035 |
| light shafts | — | — | — | — | — | — |
| room ambient | 0.118 | — | — | 0.114 | 0.121 | 0.114 |
| water and display | 0.274 | 0.466 | 0.509 | 0.142 | 0.285 | 0.136 |
| Calm dissolve | — | — | — | — | — | 0.055 |

### Wide-shot metrics v1.1

Both photographs passed at 13:00 clear. Moving the shelf to the right restored the neutral midwater background in the three-quarter view. The front luminance standard deviation rose from 0.1587 in 1.2 to 0.1671. [Measurements](qa/p2-look.json) · [Reference comparison](qa/p2-compare-front.png)

| Metric | Target | Front | Three-quarter |
|---|---:|---:|---:|
| Green share | 0.22–0.38 | 0.3031 | 0.3124 |
| Open water share | 0.18–0.42 | 0.2805 | 0.1898 |
| Dark share | 0.21–0.37 | 0.2488 | 0.3347 |
| Mean luminance | 0.26–0.4 | 0.3284 | 0.2915 |
| Luminance SD | 0.16–0.23 | 0.1671 | 0.1797 |
| Green hue | 86–110 | 91.0345 | 90.7895 |
| Green saturation | 0.48–0.74 | 0.6382 | 0.6503 |
| Green value | 0.35–0.53 | 0.4745 | 0.4627 |
| Mean Laplacian | 0.055–0.1 | 0.0673 | 0.0850 |
| Speckle | 0–0.022 | 0.0098 | 0.0201 |
| Water tint, red minus blue | -4–18 | 7 | 7 |

### Water proof

The four bins account for all 2,073,600 pixels. Mean ΔE76 increases with path length and meets every 1.2 bound. [Proof readbacks](qa/p2-capture.json)

| Water path (cm) | Pixels | Mean ΔE76 | Target |
|---|---:|---:|---:|
| 0–10 | 1,271 | 0.866 | ≤1.5 |
| 10–20 | 127,779 | 1.578 | 0.8–3.5 |
| 20–35 | 467,277 | 1.663 | 1.5–5.5 |
| >35 | 1,477,273 | 4.515 | 2.5–9 |

### Plant audit

The worker bends or rejects candidates that cross differently rooted leaf surfaces, then scans the accepted layout again. It samples the procedural leaf masks along the triangle contact and keeps separate traces for the blades of moss tufts and carpet runners. The carpet is one connected planting in the audit. The figures cover retained leaf surfaces at rest. [Plant measurements](qa/p2-capture.json) · [Close-up](qa/crops/p2-09-cross-plant.png)

| Check | Result | Target |
|---|---:|---:|
| Wood and rock intersections | 0 | 0 |
| Glass and water-surface crossings | 0 | 0 |
| Leaves more than 2 mm from their node or crown | 0 | 0 |
| Unrooted stems | 0 | 0 |
| Same-rosette overlap over 3 mm | 0 of 399 (0%) | ≤1% |
| Cross-plant overlap over 3 mm | 0 of 84,945 (0%) | ≤1% |

### Visual checks

| Check | Answer | Evidence |
|---|---|---|
| Room and wide orbit feel like an inhabited apartment at a glance | No. The composition and local shadows are closer to the chosen image. The furniture and city still read as a real-time render. | [Room and overhead orbit](qa/crops/p2-01-room.png) |
| The six times read at a glance | No. The two unlit morning frames are hard to tell apart. | [Day-lapse crop](qa/crops/p2-02-time.png) |
| Golden-hour window and mullion shadows are clear and move smoothly | No. The sun patch moves across the floor and a diagonal frame shadow falls on the wall. The full mullion pattern is faint. | [Golden hour](qa/crops/p2-03-golden.png) · [Moving light](qa/crops/p2-03-moving-sun.png) |
| Lit tank, room glow, ceiling shimmer and city windows at night | Yes. The shelf and floor near the lantern have a separate warm pool. | [Night](qa/crops/p2-04-night.png) · [Ceiling](qa/crops/p2-ceiling-night.png) |
| Beads and rivulets show refraction and rain softens the room light | Yes. | [Rain on the bay](qa/crops/p2-05-rain.png) |
| Cardinals and rasboras rest, corydoras forage and the schools wake on schedule | Yes. | [Fish at night and day](qa/crops/p2-06-rest.png) |
| Afternoon pearling is visible | Yes. The small beads show best on the close carpet. | [Pearling](qa/crops/p2-07-pearling.png) |
| The 13:00 front preserves the appearance of the 1.2 tank | Yes. | [Matched front crops](qa/crops/p2-08-tank.png) |
| All remaining 1.2 visual defects are gone | No. Grazing panes and soil caustics still need work. | [Grazing pane](qa/crops/p2-09-grazing.png) · [Caustics](qa/crops/p2-09-caustics.png) |
| Iris Xe is smooth in every view | No. See the measured view timings. | [Frame pacing](qa/crops/p2-10-pacing.png) |

### 1.2 follow-ups

1. Iris Xe. Moving shadows, light shafts and mirror updates are budgeted separately on Lite. See the speed and pass tables for the remaining misses.
2. Glass catfish. Ribs are thinner and translucent. The body picks up the background and keeps a faint contour. [Side study](qa/crops/p2-09-catfish-study.png) · [Aquarium close-up](qa/crops/p2-glass-catfish-aquarium.png)
3. Cross-plant fronds. The placement audit checks contacts over 3 mm between distinct roots. [Fine and broad leaves](qa/crops/p2-09-cross-plant.png)
4. Limnophila. Whorl counts, angle, curl and lengths vary by node and stem. [Whorl tips](qa/crops/p2-09-whorls.png)
5. Grazing glass. Fresnel and total internal reflection favor one view. Secondary outlines still show at the oblique corner. [Oblique pane](qa/crops/p2-09-grazing.png)
6. Underside mirror. The reflection fades by view angle and fades into an edge band near the seam. [Underside crop](qa/crops/p2-09-underside.png)
7. Caustics. Wood highlights move. Soil highlights are still too subtle to see at a glance. [Motion samples](qa/crops/p2-09-caustics.png)
8. Front contrast. See the 13:00 luminance standard deviation and V1.1 pass in the wide-shot table.

### Doubtful spots

- The room still has computer-rendered fabric and a simplified skyline. [Rain over the City at 20:00](stills/room-rain-dusk.png)
- The morning lighting states at 07:00 and 10:00 look close in a front crop. [Day-lapse](qa/crops/p2-02-time.png)
- The golden wall shows a diagonal frame shadow. The individual mullions are faint. [Golden hour](qa/crops/p2-03-golden.png)
- The grazing glass still shows a secondary outline at the corner. [Grazing crop](qa/crops/p2-09-grazing.png)
- Soil caustics remain subtle. [Motion differences](qa/crops/p2-09-caustics.png)
- The initial frame took 13.27 seconds on Iris Xe and 18.59 seconds on the RTX in the final performance runs. These times include preparing the procedural assets and warming the shaders. [Iris Xe run](qa/p2-speed-iris.json) · [RTX run](qa/p2-speed-rtx.json)
- The Iris Xe Tank run had a 173.6 ms frame and four views missed the median FPS target. [Frame pacing](qa/crops/p2-10-pacing.png)

## 1.2

**Done with gaps.** The Tank view orbits all the way around the cabinet, pans with a right drag or two fingers, and zooms out to the room. The rear now has two hoses, a floor canister, and routed power cables. Light › Algae starts at 35%. The slider controls glass spots and film, mineral deposits, algae on the wood, plant ageing, detritus, and equipment staining. [Live tank](http://localhost:4101/) · [Rear view](stills/orbit-back.png) · [Algae at 0, 35, and 100](stills/algae-0-35-100.png)

Compared with 1.1, the water is clearer, the underside has a darker reflection and meniscus, and the light shafts are easier to see. Swords, crypts, and Java ferns use smooth 16-by-4 meshes with shared geometry in the generator and renderer. The rasbora has overlapping scales and a faint lateral line. The glass catfish has an arched anal fin and separate blending layers for far fins, organs, shell, near fins, and eyes. The 13 previous stills are preserved in `qa/p11-stills/`. [Matched views](qa/before-after-12.png) · [Rasbora](qa/crops/p12-rasbora-flank.png) · [Glass catfish](qa/crops/p12-glasscat-head.png)

### Build and errors

`heavy npm run build` and `heavy npx tsc --noEmit` passed. The 60.007-second interaction run recorded **0 console errors and 0 failed requests**. It covered a 396.83° drag orbit, right-button pan, close zoom, all views and verbs, and Algae 35 → 0 → 100 → 35. The rear-to-swim entry ended with 4.70 cm of camera clearance. The 740-pose Glide audit found 4.19 cm minimum camera clearance and 0.20 cm minimum sampled fish-body clearance. Four HDR readbacks and three follow-up detail readbacks found zero non-finite pixels. Vite reported the large bundle and ANGLE reported shader compiler warnings. [Interaction run](qa/p12-live.json) · [Collision audit](qa/p12-strips.json) · [HDR checks](qa/p12-capture.json) · [Detail recheck](qa/p12-detail.json)

### Speed on both GPUs

The static shadow map bakes during startup. The RTX uses a 640 px moving shadow map for animals and broad leaves. Lite uses animal contact shadows and reprojects the visible mirrors between captures. The Lite top mirror is 384 px and its pane mirrors are 320 px. Both timing runs used 15-second windows per view and started at 1920 × 1080 CSS pixels. The Iris ran at DPR 1 and the RTX at DPR 1.5. The default Chrome launch reported the RTX, so the Iris measurement used the Intel DXGI adapter LUID for the test process. [Default launch](qa/p12-speed-default.json) · [Chromium adapter selection](https://chromium.googlesource.com/chromium/src/%2B/refs/heads/main/ui/gl/gl_display.cc) · [Iris record](qa/p12-speed-iris.json) · [RTX record](qa/p12-speed-rtx.json)

| WebGL adapter | View | Median FPS | P95 frame time | Worst after 5 s | Worst main-thread frame work |
|---|---|---:|---:|---:|---:|
| Intel Iris Xe | Tank | 48.08 | 27.9 ms | 34.8 ms | 6.1 ms |
| Intel Iris Xe | Glide | 36.10 | 41.6 ms | 55.5 ms | 6.4 ms |
| Intel Iris Xe | Follow | 48.08 | 27.9 ms | 28.1 ms | 4.8 ms |
| RTX 4070 Laptop | Tank | 144.93 | 7.2 ms | 14.2 ms | 5.8 ms |
| RTX 4070 Laptop | Glide | 144.93 | 7.2 ms | 14.0 ms | 6.6 ms |
| RTX 4070 Laptop | Follow | 144.93 | 7.1 ms | 7.3 ms | 6.2 ms |

The RTX met its target. The Iris missed the 50 fps and 25 ms targets in all three views. Its worst Glide frame reached 55.5 ms. The Iris first frame took 5.25 s. The timed interaction and speed runs preceded two localized fixes to glass-catfish eye visibility and the outer edge of the underwater mirror. The final build and detail checks cover those fixes. [Frame pacing](qa/crops/p12-08-frame-pacing.png) · [Iris controls panel](qa/crops/p12-iris-controls.png)

### Wide-shot metrics v1.1

The third and final round brought speckle within bounds on both stills. The three-quarter still passed. The front missed the luminance standard deviation minimum by 0.0013. Interior boxes were `80,164,1840,938` and `50,159,1863,1032`. [Readings](qa/p12-look.json) · [Front beside the reference](qa/compare-front.png)

| Metric | Target | Front | Three-quarter |
|---|---:|---:|---:|
| Green share | 0.22–0.38 | 0.3064 | 0.3262 |
| Open-water share | 0.18–0.42 | 0.2515 | 0.2080 |
| Dark share | 0.21–0.37 | 0.2457 | 0.3140 |
| Mean luminance | 0.26–0.40 | 0.3176 | 0.3036 |
| Luminance SD | 0.16–0.23 | **0.1587** | 0.1776 |
| Green hue | 86–110° | 90.97° | 91.48° |
| Green saturation | 0.48–0.74 | 0.6400 | 0.6000 |
| Green value | 0.35–0.53 | 0.4627 | 0.4549 |
| Mean Laplacian | 0.055–0.100 | 0.0691 | 0.0776 |
| Speckle | 0–0.022 | 0.0113 | 0.0140 |
| Water tint, red minus blue | −4 to 18 | 7 | 9 |

### Water proof

The GPU readbacks pass all four bounds and increase with depth. The absorption and scattering coefficients are `(.0030, .0012, .0026)` and `.0025` per cm. The shader scales `#6F766A` by mid-depth light and caps the returned light to preserve shading in occluded surfaces. The caustic frames hold the camera, fish, and plants at the same pose while advancing only the heightfield by 0.3 s per frame. [Final proof](qa/p12-detail.json) · [Three frames and differences](qa/crops/p12-02-caustics.png)

| Water path | Pixels | Mean ΔE76 | Target |
|---|---:|---:|---:|
| 0–10 cm | 1,271 | 0.860 | ≤1.5 |
| 10–20 cm | 127,781 | 1.581 | 0.8–3.5 |
| 20–35 cm | 478,593 | 1.682 | 1.5–5.5 |
| >35 cm | 1,465,955 | 4.428 | 2.5–9 |

### Plant audit

The worker validated 87,768 leaf surfaces, with 366 rosette leaves, and rejected 23,914 candidate placements before producing the final batches. `window.__aq.plantAudit()` returns the measurements. `?debug=plants` highlights retained flagged leaf instances in red. The numeric overlap test covers leaves within a single rosette. The visual sweep also checks overlaps across plants. [Audit data](qa/p12-capture.json) · [Live plant debug view](http://localhost:4101/?debug=plants)

| Check | Count | Target |
|---|---:|---:|
| Wood or rock intersections | 0 | 0 |
| Glass or surface crossings | 0 | 0 |
| Leaf base more than 2 mm from node or crown | 0 | 0 |
| Stem base outside soil or parent shoot | 0 | 0 |
| Same-rosette overlap over 3 mm | 0 of 366 (0.00%) | ≤1% |

### Defect sweep

The sweep saved 16 orbit shots at 45° yaw intervals and pitches of 5° and 35°, plus eight inside shots, all at 1920 × 1080. The minimum camera clearance in the eight inside poses was 3.92 cm. The log groups recurring issues across views, with **3 fixed and 4 open**. The oversized studio eye overlap was corrected separately. [Sweep index](qa/p12-sweep.json) · [Native stills](qa/sweep/) · [Studio check](qa/crops/p12-glasscat-head.png)

| Shot | Defect | Fix or remaining issue |
|---|---|---|
| [Orbit 090/05](qa/sweep/orbit-090-05.png) and [270/05](qa/sweep/orbit-270-05.png) | Bark texture stretched across wood ends | Fixed with independent UVs on the closed end faces |
| [Inside 02](qa/sweep/inside-02.png) and [04](qa/sweep/inside-04.png) | Flat branch joins read as hollow | Fixed by tapering the branch roots into the parent wood |
| [Orbit 135/05](qa/sweep/orbit-135-05.png) and [225/05](qa/sweep/orbit-225-05.png) | Glass film ended in a straight line across the soil | Fixed by fading the coating with the local substrate height |
| [Inside 07](qa/sweep/inside-07.png) | Vertical smearing along the underside mirror edge | The projection edge fades now. Thin streaks remain at the top of the image |
| [Inside 08](qa/crops/p12-mixed-leaf-overlap.png) | Fine Limnophila fronds overlap a broad leaf | Open. Cross-plant contacts between fine fronds and broad leaves still occur |
| [Inside 06](qa/sweep/inside-06.png) | Feather whorls still repeat closely in a dense stand | Open. Clump spacing improved, with recurring silhouettes at short range |
| [Orbit 315/35](qa/crops/p12-pane-ghost.png) | Grazing pane shows a conspicuous second outline | Open. Reflected and transmitted leaves and rocks can both show strongly |

### Eye check

| # | Question | Answer | Evidence |
|---:|---|:---:|---|
| 1 | Clear near water, deeper greens, and immediately readable shafts and caustics inside? | **No** | The water is clearer and the shafts read. Caustics are still subtle on dark bark. [Water crops](qa/crops/p12-01-water.png) |
| 2 | Obvious moving caustics on both soil and wood in Tank? | **No** | The wave-only diff confirms movement on both. Shimmer is faint on the soil. [Frames and differences](qa/crops/p12-02-caustics.png) |
| 3 | Dark rippled mirror band with a bright meniscus and subdued reflections? | Yes | The sides reflect the plant tops and the central band stays darker. [Rim and reference](qa/crops/p12-03-rim.png) |
| 4 | Full orbit with finished back, sides, and top? | Yes | Dragging passed 360°. The rear frame shows the plumbing and the top shows glints. [Orbit crops](qa/crops/p12-04-orbit.png) |
| 5 | Lived-in at Algae 35, with weathering in the close-ups? | Yes | Glass spots, thin film, wood tufts and old leaves are visible in the near views. [Glass and plants](qa/crops/p12-05-ageing.png) · [Wood tufts](qa/crops/p12-hair-wood.png) |
| 6 | All inspected leaves smoothly curved, attached and free of intersections? | **No** | Broad leaves have smoother geometry. The close view shows a contact across plant types. [Native crops](qa/crops/p12-06-leaf-placement.png) |
| 7 | Stem stands free of chevrons at every distance? | **No** | Spacing and angles are irregular, with recurring feather shapes visible near one crown. [Stands](qa/crops/p12-07-stem-stands.png) · [Close Limnophila](qa/crops/p12-close-limnophila.png) |
| 8 | Smooth on Iris Xe, with no visible hitches or stepping? | **No** | Glide still exceeds the pacing limit. [Timing comparison](qa/crops/p12-08-frame-pacing.png) |

### Doubtful spots

- Glide on the Iris Xe still hitches occasionally. [Frame pacing](qa/crops/p12-08-frame-pacing.png)
- The front is slightly under the reference contrast threshold. [Front still](stills/front-wide.png)
- Fine fronds can visibly cross broad leaves, and at short range some feather tiers still repeat. [Overlap](qa/crops/p12-mixed-leaf-overlap.png) · [Feather tiers](qa/crops/p12-close-limnophila.png)
- Wet grazing angles can leave double outlines or thin mirror-edge streaks. [Pane crop](qa/crops/p12-pane-ghost.png) · [Underside sweep](qa/sweep/inside-07.png)
- The caustic motion is measurable and subtle in the wood and soil crops. [Wave-only sequence](qa/crops/p12-02-caustics.png)

---

## 1.1

**Done with gaps.** The water now absorbs and scatters light over a measured path in centimetres. A shared animated heightfield drives Snell refraction, surface mirrors, caustics, ten light shafts, and feed, tap and bubble ripples. Two thousand soft particles drift through the filter current. The front, side and back panes reflect at grazing angles. Wet-side refraction samples the room at the exit angle. The entrance pane uses screen-space refraction. [Live tank](http://localhost:4101/) · [Four before-and-after views](qa/before-after.png)

The LED casts canopy shadows. Rotala and Limnophila replace the paired stems, the moss grows as separate tufts, and two gnarled root plates anchor the scape above rounded aquasoil. All six animals have new eye and skin treatments. The corydoras has a blunt head, scutes and fin spines. The glass catfish has a translucent shell around its organs, and the shrimp has jointed legs and coverage-filtered antennae. The population and controls are those of phase one. [Current fish studio](http://localhost:4101/?studio=fish&sheet=1)

The original eight stills are preserved byte-for-byte in [qa/p1-stills](qa/p1-stills/). The [current stills](stills/) include the eight original compositions and the five new optical exposures. [Surface underside](stills/surface-under.png) · [Side glass](stills/side-glass.png) · [Shafts and motes](stills/rays-motes.png)

### Build and errors

The static build and TypeScript check passed. The interaction tour exercised every view and verb for 60.014 seconds, with **0 console errors and 0 failed requests**. The first frame was ready after 4.31 s in that run. The final captures also recorded zero console errors and zero failed requests. [Interaction log](qa/live.json)

The original school shot returned 383 non-finite HDR pixels. Removing the fish reduced the count to zero. Isolating the fin membranes reproduced it, and disabling either clearcoat or iridescence left it unchanged. The fin generator now evaluates normals inside its parametric domain, including at pinched edges. Four final 1920 × 1080 HDR readbacks returned zero invalid pixels. [Phase-one isolation](qa/p1-dot-diagnosis.json) · [Final readbacks](qa/water.json)

### Speed

WebGL reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002860) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Each 1920 × 1080 timing window lasted 15 seconds on the RTX. These measurements include the final scute, organ and antenna geometry. Draw counts vary with the mirror and shadow refresh schedule. [Samples](qa/speed.json)

| View | Frames | Median FPS | P95 frame time | Triangles in sampled frame | Draw calls |
|---|---:|---:|---:|---:|---:|
| Tank | 2,158 | 144.93 | 7.10 ms | 2,573,654 | 68 |
| Glide | 2,160 | 144.93 | 7.10 ms | 5,803,218 | 85 |
| Follow | 2,162 | 144.93 | 7.10 ms | 2,914,892 | 44 |

The 74-second collision tour checked 740 poses. Minimum camera clearance was 4.19 cm and minimum sampled fish body/fin clearance was 0.20 cm. Animation phases advanced for all animals in all three strips. [Tour data](qa/strips.json) · [Live strips](qa/live/)

### Wide-shot metrics v1.1

Both stills passed all eleven bounds. Projected interior boxes were `80 164 1840 938` and `50 159 1863 1032`. [Measurements](qa/look.json) · [Front beside the reference](qa/compare-front.png)

| Metric | Target | Front | Three-quarter |
|---|---:|---:|---:|
| Green share | 0.22–0.38 | 0.3348 | 0.3454 |
| Open-water share | 0.18–0.42 | 0.3118 | 0.2311 |
| Dark share | 0.21–0.37 | 0.2217 | 0.2822 |
| Mean luminance | 0.26–0.40 | 0.3625 | 0.3299 |
| Luminance SD | 0.16–0.23 | 0.1748 | 0.1829 |
| Green hue | 86–110° | 91.20° | 91.94° |
| Green saturation | 0.48–0.74 | 0.5747 | 0.5507 |
| Green value | 0.35–0.53 | 0.4784 | 0.4627 |
| Mean Laplacian | 0.055–0.100 | 0.0774 | 0.0797 |
| Speckle | 0–0.022 | 0.0126 | 0.0137 |
| Water tint, red minus blue | −4 to 18 | 9 | 10 |

### Water proof

In [capture mode](http://localhost:4101/?capture=1), `window.__aq.waterProof()` resets to the four-second school composition. It reads two sRGB render targets with identical geometry, time, optics, particles and illumination, toggling only absorption and in-scatter. Each pixel is converted to CIE Lab D65. The GPU assigns its bin from the clipped depth-buffer ray. The four bins account for all 2,073,600 pixels and increase monotonically. The separate dry/wet photographs toggle every water effect. [Proof data](qa/water.json) · [Water off](stills/water-off.png) · [Water on](stills/water-on.png)

| Water path (cm) | Pixels | Mean ΔE76 | Target |
|---|---:|---:|---:|
| 0–10 | 1,271 | 1.01 | ≤3 |
| 10–20 | 127,781 | 2.16 | 2–8 |
| 20–35 | 513,440 | 6.55 | 4–13 |
| >35 | 1,431,108 | 7.47 | 5–18 |

### Fish checklist

The columns cover side and top profiles, feathered markings, translucent animated fins and rays, iris/pupil/highlight, visible strokes or faceting at native size, and head-to-tail motion. For shrimp, the fin and motion checks cover its fan, articulated legs and abdominal flex.

| Species and sheet | Profile | Markings | Fins | Eye | Clean at 100% | Motion |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| [Cardinal tetra](qa/fish/cardinal-tetra.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Harlequin rasbora](qa/fish/harlequin-rasbora.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Glass catfish](qa/fish/glass-catfish.png) | Yes | Yes | Yes | Yes | **No** | Yes |
| [Honey gourami](qa/fish/honey-gourami.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Corydoras](qa/fish/corydoras.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Amano shrimp](qa/fish/amano-shrimp.png) | Yes | Yes | Yes | Yes | Yes | Yes |

### Eye check and doubtful spots

| # | Question | Answer | Evidence |
|---:|---|:---:|---|
| 1 | Inside, do all four water cues read immediately? | **No** | Motes and depth softening read clearly. Shafts and caustics are faint against the dark bark in the still. [Crop](qa/crops/p11-01-water-depth.png) |
| 2 | Rippling underside, Snell’s window and distorted LED? | Yes | The light refracts inside the window and the planting reflects outside it. [Crop](qa/crops/p11-02-snell-window.png) |
| 3 | Continuous dark mirrored band at the front rim? | **No** | Some bright plant tips break into isolated flecks near both ends. [Crop](qa/crops/p11-03-waterline.png) |
| 4 | Does the corner mirror the scape, including from inside? | Yes | The two panels show the outer corner and the inner grazing angle. [Crop](qa/crops/p11-04-side-glass.png) |
| 5 | Does the front keep the clean-water reference look? | Yes | The matched exposures share their camera and simulation time. [Crop](qa/crops/p11-05-clear-water.png) |
| 6 | Curved leaves, two stem types, varied greens and backlighting? | Yes | Rotala has narrow whorls and Limnophila has feathered tiers. [Crop](qa/crops/p11-06-living-plants.png) |
| 7 | Soft moss tufts draping over wood and rising from seams? | Yes | The substrate shows between individual tufts. [Crop](qa/crops/p11-07-moss.png) |
| 8 | Thick, gnarled wood with a root flare? | Yes | Both main trunks run low and diagonally. [Crop](qa/crops/p11-08-driftwood.png) |
| 9 | Does every fish escape a molded appearance up close? | **No** | The corydoras has a flatter belly and visible spines. The rasbora flank remains too smooth, and the glass catfish retains an angular fin overlap. [Crop](qa/crops/p11-09-fish.png) |
| 10 | Four inside frames free of the black-square defect? | Yes | Every HDR frame had zero non-finite RGB pixels. [Crop](qa/crops/p11-10-four-inside-frames.png) |

The closest reflected foliage can also look softer than the directly viewed leaves. The pane mirrors are 512 px and update every third frame. [Grazing-angle crop](qa/crops/p11-04-side-glass.png)

---

## Phase 1 archive

The figures below were recorded for `aquarium-p1`. That tag retains the phase-one fish sheets, live strips and crops. Current files under `qa/` are the 1.1 evidence.


**Phase 1 · done with gaps.** A seeded, 90 × 45 × 45 cm planted aquarium with two driftwood islands, six animal species and three camera modes. The static build runs offline from a local web server. Geometry, material maps and sound are generated in code. Supplied photographs appear only in the reference comparisons. [Open the aquarium](http://localhost:4101/) · [Open the fish studio](http://localhost:4101/?studio=fish&species=cardinal-tetra)

The species table and dock specify 22 cardinal tetras, 12 harlequin rasboras, 7 glass catfish, 4 honey gouramis, 6 corydoras and 6 Amano shrimp. I used those counts, which total 57. The opening description says 49.

## Files

| Folder | Contents |
|---|---|
| `src/`, `src/animals/` | TypeScript scene, generation workers, cameras, controls, behaviour and six procedural animal models |
| `dist/` | Built page, local bundles, workers and studio reference crops |
| `ref/frames/`, `ref/fish/` | Supplied recording frames and comparison crops. The brief and supplied measurement script are in `ref/` |
| `stills/` | Eight 1920 × 1080 photographs |
| `qa/` | Browser logs, numeric results and the [front-view comparison](qa/compare-front.png) |
| `qa/fish/`, `qa/live/`, `qa/crops/` | Six studio sheets, three native-resolution motion strips and ten visual checks |
| `tools/` | Playwright captures and evidence assembly. Intermediate captures are in `qa/.work/`. Installed packages are in `node_modules/` |

## Controls

| Action | Control |
|---|---|
| Tank | Drag to orbit and scroll to zoom. The slow orbit resumes after 20 seconds idle. |
| Follow | Click an animal or choose one in the inhabitants drawer. Left and right arrows cycle individuals. |
| Swim in | Drag to look, use WASD or arrows to move, Q to sink and E to rise. Scroll adjusts speed. On touch, use two fingers to move. Glide starts the automatic tour. |
| Feed and tap | Choose Feed and click the water, or press F at the pointer. Click empty glass for a tap. |
| Light and sound | Choose Day, Evening, Night or the ten-minute Auto cycle. Sound opens volume and mute. The first interaction enables audio. |
| Return | Esc closes the open panel or returns to Tank. |

For a repeatable photograph, open [capture mode](http://localhost:4101/?capture=1) and call `window.__aq.setTime(seconds)`. `window.__aq.tankBox()` returns the projected interior rectangle. The [fish sheets](http://localhost:4101/?studio=fish&sheet=1) include side, three-quarter, top, front, head and reference views.

## Performance and motion

Both `heavy npm run build` and `heavy npx tsc --noEmit` passed. The 60.004-second interaction run exercised every view and verb with **0 console errors and 0 failed requests**. ANGLE issued a shader constant-rounding warning. The first aquarium frame was ready in **3.07 s** on the speed run. [Interaction log](qa/live.json) · [Speed samples](qa/speed.json)

WebGL reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002860) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Chrome ran at 1920 × 1080. Each timing window was 15 seconds. Triangles and draw calls are from one submitted frame in each view. The first and last QA captures were about 25 minutes apart, including time spent correcting the scene.

| View | Frames sampled | Median FPS | P95 frame time | Triangles | Draw calls |
|---|---:|---:|---:|---:|---:|
| Tank | 2,161 | 144.93 | 7.10 ms | 1,370,526 | 70 |
| Glide | 2,160 | 144.93 | 7.10 ms | 1,632,430 | 61 |

Full-density instance counts are 5,750 aquasoil granules, 8,810 leaves on 128 background stems, 135 sword leaves, 464 crypt leaves, 84 fern leaves, 14,697 moss tufts, 7,565 carpet runners, 57 animals and 44 bubbles. Each moss tuft contains three shoots and each carpet runner carries six leaves. The automatic Iris Xe Lite preset is implemented. Hardware measurements cover the RTX.

| Live-strip question | Result |
|---|---|
| Did the camera enter a solid or expose the room through a solid? | No |
| Did a fish pass through wood, rock or glass? | No |
| Did a fish slide with a rigid body? | No |

The 74-second Glide audit sampled 740 poses. Minimum camera clearance was 4.191 cm. Minimum body/fin clearance, in species order, was 0.292, 0.303, 0.286, 0.233 and 0.200 cm. Shrimp walk in contact with their support and were checked separately from free-swimming fish. Animation phase advanced for every animal in every strip. [Six feed frames at 1 s](qa/live/feed.png) · [Eight Glide frames at 2 s](qa/live/glide.png) · [Four Follow frames at 1 s](qa/live/follow.png) · [Tour measurements](qa/strips.json)

## Wide-shot metrics

Both photographs passed all 11 supplied bounds. The projected interior boxes in pixels were `80 164 1840 938` for the front and `50 159 1863 1032` for three-quarter. [Full readings](qa/look.json)

| Metric | Target | Front | Three-quarter |
|---|---:|---:|---:|
| Green share | 0.22–0.38 | 0.3064 | 0.2981 |
| Open-water share | 0.18–0.42 | 0.3523 | 0.3176 |
| Dark share | 0.17–0.37 | 0.1912 | 0.2366 |
| Mean luminance | 0.26–0.40 | 0.3212 | 0.3198 |
| Luminance SD | 0.14–0.23 | 0.1423 | 0.1624 |
| Green hue | 86–110° | 94.47° | 93.96° |
| Green saturation | 0.48–0.74 | 0.7213 | 0.7040 |
| Green value | 0.35–0.53 | 0.4000 | 0.4157 |
| Mean Laplacian | 0.055–0.100 | 0.0839 | 0.0869 |
| Speckle | 0–0.022 | 0.0146 | 0.0180 |
| Water tint, red minus blue | −4 to 18 | 11 | 10 |

## Animal checklist

The columns cover side and top silhouette, feathered signature marks, translucent moving fins with rays, pupil/iris/highlight, absence of visible strokes or faceting at 100%, and head-to-tail motion. The shrimp equivalents are its shell profile, tail fan, articulated legs and abdominal flex during a swimming hop.

| Species and sheet | Silhouette | Markings | Fins | Eye | Clean at 100% | Motion |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| [Cardinal tetra](qa/fish/cardinal-tetra.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Harlequin rasbora](qa/fish/harlequin-rasbora.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Glass catfish](qa/fish/glass-catfish.png) | Yes | Yes | Yes | Yes | **No** | Yes |
| [Honey gourami](qa/fish/honey-gourami.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Corydoras](qa/fish/corydoras.png) | Yes | Yes | Yes | Yes | Yes | Yes |
| [Amano shrimp](qa/fish/amano-shrimp.png) | Yes | Yes | Yes | Yes | **No** | Yes |

## Eye check

| # | Question | Answer | Native crop |
|---:|---|:---:|---|
| 1 | Lush, lit twin islands with an open water band? | Yes | [Planting](qa/crops/01-planted-islands.png) |
| 2 | Clear, neutral water and an uninterrupted view of the room wall? | Yes | [Open water](qa/crops/02-open-water.png) |
| 3 | Moss as fluffy and layered as the reference in close-up? | **No** | [Moss on wood](qa/crops/03-moss.png) |
| 4 | Dark, grooved wood with broken tips? | Yes | [Bark](qa/crops/04-bark.png) |
| 5 | Angular slate with distinct facets? | Yes | [Slate](qa/crops/05-slate.png) |
| 6 | Rounded leaves on carpet runners with soil gaps? | Yes | [Carpet](qa/crops/06-carpet.png) |
| 7 | All six species identifiable in Follow? | Yes | [Six native Follow crops](qa/crops/07-follow-species.png) |
| 8 | Subtle, soft caustics? | Yes | [One surface three seconds apart](qa/crops/08-caustic-light.png) |
| 9 | Moonlit tank with visible fish? | Yes | [Night](qa/crops/09-moonlight.png) |
| 10 | One dock with working hover, press and Esc? | Yes | [Dock states](qa/crops/10-controls.png) |

## Doubtful spots

- The nearest moss shows a hard edge under the fine fronds where it meets the branch. [Moss close-up](qa/crops/03-moss.png)
- Transparent surfaces overlap visibly under the glass catfish head and beside the ribs. [Head panel](qa/fish/glass-catfish.png)
- The thinnest oblique Amano antennae break into pixels at 100%. [Shrimp sheet](qa/fish/amano-shrimp.png)
- The camera can look through the side glass onto a broad area of oak floor. The effect is most conspicuous in the fourth Follow frame. [Follow strip](qa/live/follow.png)
- I placed the carpet camera low outside the front glass to include the soil cross-section and foraging corydoras in the same frame as in the supplied reference. [Carpet photograph](stills/carpet-close.png)

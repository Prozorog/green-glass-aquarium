# Green Glass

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

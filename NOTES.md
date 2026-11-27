# Green Glass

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

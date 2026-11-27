# CDUT main campus · perimeter register

The seven crossings use the exterior-photo and Baidu Street View dossier for **成都主校区**. The historical 1956 gate and internal garden, stadium and hospital gates are not additional perimeter gates. Coordinates below are pixels on the dossier’s 2048 × 1792 z17 sheet; bearings are clockwise from north, looking **out of** campus. Building details are a photo interpretation, not as-built measurements.

[View the seven-gate contact sheet of the finished model](verification/10-cdut-perimeter-register.png) · [West Gate in daylight](verification/08-cdut-gates-west-middle-1440.png) · [East Gate in twilight](verification/09-cdut-gates-east-south-1440.png)

| Atlas record | Crossing | Centre; bearing | Exterior evidence | Model cue |
|---|---|---|---|---|
| Fig. 04 | 西大门 | 178, 1084; 256° | `01_west_gate_front_wiki`, `01_west_gate_monolith_stone` | Independent north/south piers, bilingual friezes, red vertical inscription on a pale stone and ivy sauropod |
| Fig. 31 | 中门 · 北2门 | 374, 789; 315° | `03_middle_gate_n2_signwall`, `03_middle_gate_n2_sv2023` | Six-course inscribed NE wall, unlettered SW wall, two separately lit pedestrian pavilions |
| Fig. 32 | 东大门 | 1522, 205; 23° | `04_east_gate_close_sv`, `04_east_gate_boulevard_sv2023` | Two cantilevered pavilion roofs, inner blade walls, median booth and twin-arm lamps |
| Fig. 33 | 后校门 · 北3门 | 872, 601; 270° | `06_north_gate3_backgate_sv`, `06_north_gate3_backgate_sign` | Whitewashed walls and dark coping, iron leaves, striped boom and blue bridgehead plaque |
| Fig. 34 | 南门 | 1422, 1196; 166° | `07_south_gate_sv` | Compact west-side watch room, dark fence and turnstiles south of the dorms |
| Perimeter detail | 北1门 | 556, 590; 315° | `05_north_gate1_gas_sv2019` | Low piers, pickets and barrier beside the petrol station |
| Perimeter detail | 西南1门 | 375, 1316; 225° | `08_southwest_gate1_sv` | Double iron grille between masonry piers and grey brick walls |

**Reading the drawings.** Existing figure numbers and stored visits are preserved. In the blueprint, ochre stone footprints indicate the gate fabric and an open chevron points towards the street. The two secondary crossings have names on hover, without increasing the landmark count. In the 3D exhibit the short paved connections interpolate from the gate survey to the ends of the clipped OSM roads. The cutaway strata continue underneath projecting plazas.

**Implementation.** `cdut-gates.ts` defines architecture in one local coordinate frame per entrance. The exterior axons, roof plans, planting exclusions and 3D renderer consume that schedule. Signage is drawn locally into one texture atlas; no imagery from the dossier is shipped. The eight non-shadow-casting point lights remain resident in both moods. Visit-state uniforms and four flag instance buffers are sized from the guide rather than from a fixed maximum of 30.

**Repeatable checks.** Run `node scripts/check-plan.mjs` for the 34 labels, and `node scripts/check-gates.mjs` for set-out, building clearance, guide links and distinct figure plates. [Chrome measurements](verification/metrics.json) include before/after overview counts, instrumented shader compilation and link counts, downward flag-seat hits, and renderer resource counters after disposal.

To replay the GPU assertions, start the production preview with `VITE_BASE=/cdut-3d/ npm run preview`, then run `node scripts/check-render.mjs http://localhost:4173/cdut-3d/`. It uses real Google Chrome and an installed Playwright; if Playwright lives in another workspace, set `PLAYWRIGHT_MODULE` to the absolute path to its `index.mjs`. Both the baseline and the upgrade use the same DPR cap and 2048-pixel directional shadow map.

### Photo provenance

The reference set distinguishes dates and viewpoints: the West Gate panorama is from September 2022 (`09019200122209171948064377Q`); the middle gate from March 2023 (`0901920012230331154153810AV`); the east boulevard from April 2023 (`0901920012230403081221486AV`); and the petrol-station entrance from April 2019 (`09019200121904091049051282D`). The south-gate study follows the older exterior photograph; the later avenue view shows construction fencing. These are architectural studies, not live access or opening-hours guidance.

The dossier’s [middle-gate sign wall](https://lbsugc.cdn.bcebos.com/images/B66271d78b5bde46b3.jpeg), [west-gate monolith and topiary](https://image.maigoo.com/upload/images/20170718/09111549806_750x499.jpg_1024_1024.jpg), and [back-gate enamel plaque](https://taojin-his.cdn.bcebos.com/b3fb43166d224f4a088c452207f790529822d1ed.jpg) supplied the lettering and material studies.

For close inspection the orthographic camera approaches each threshold from the street side. Its distance is scaled to the gate, independently of magnification: this keeps a west-bank building from standing between the visitor and the small canal bridgehead gate. The gate audit also checks both West Gate pier centres, the open space above the three main driveways and that modeled parts stay inside their planting exclusions.

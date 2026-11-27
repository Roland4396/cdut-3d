# Chengdu campus maquette — implementation and audit

> Historical 30-landmark baseline. For the subsequent seven-gate, 34-landmark upgrade, see the [perimeter register](docs/gate-survey.md) and [current browser results](docs/verification/metrics.json).

## Before → after

**Before:** the checkout contained dependencies, Vite/TypeScript configuration, a stylesheet, a mood preference helper and three rendering utilities. The baseline `npm run build` passed type checking but failed in Vite: **“Could not resolve entry module \"index.html\".”** There was no mountable application or renderer. Baseline draw calls, shader counts and screenshot measurements are therefore **not applicable**, not zero.

**After:** the standalone Vue exhibit builds successfully with `vue-tsc --noEmit && vite build`. The production bundle was also built with `VITE_BASE=/cdut-3d/` and exercised through Vite preview at **/cdut-3d/**, not through the development server. All application assets, including fonts and the survey, are local. Vite's advisory about the upstream Three.js vendor chunk exceeding 500 kB uncompressed remains; it does not indicate a TypeScript or build error.

## What is implemented

| Module | Responsibility |
|---|---|
| `scripts/import-survey.py`, `src/data/cdut-survey.json`, `cdut-layout.ts` | Offline z17 survey conversion; exact 38-point perimeter, lake/island, assembled relation rings and holes, 196 oriented buildings with traced outlines, road clipping and canal banks. |
| `cdut-zone-kit.ts`, `cdut-lighting.ts`, `cdut-mass-plan.ts` | Spatially batched polygon triangles and shared instanced solids; pigment/window/water shaders; relief-preserving state changes; roof construction, porticoes, solar equipment and pavilion kits. |
| `cdut-zones-west.ts` | Freestanding gate piers and bilingual inscriptions, triangle lawn, heritage halls, lake and island pavilion, stilted four-tier water library with two open courts, administrative courtyard and ninth teaching hall with a high-level bridge. |
| `cdut-zones-canal.ts` | Six individually folded museum stones, recessed glass, perforated strata, cantilevered gallery and mirror pool; sloped canal banks, four bridge assemblies and the theatre drum. |
| `cdut-zones-east.ts`, `cdut-venues.ts` | Arc library with fins, signed portico and glass dome; traced teaching wings; tiled double-eave pavilion; open, eight-column laboratory space frame; two tracks, pitches, court markings, bleachers and west gym. |
| `cdut-campus.ts`, `cdut-planting.ts`, `cdut-clearance.ts` | Striated presentation plinth, reference-derived landscape parcels, all residential precincts and canteens, deterministic planting and clearance audit. |
| `cdut-guide.ts`, `summit-scene.ts` | Thirty landmarks in groups of 6 / 11 / 5 / 8; orbit, pick and fly-to controls; nine views; persistent daylight/twilight and local visit state. Seven resident point lights, none casting shadows; one static 2048 × 2048 sun atlas. |
| `App.vue`, `CdutPlanSlice.vue`, `cdut-plan-labels.ts`, `cdut-artwork.ts`, `CdutCampusArt.vue` | Responsive field folio, procedural axonometric studies and unavailable-WebGL fallback; north-up, zoomable blueprint with multi-building highlighting and a live linked 3D inset. |
| `.github/workflows/deploy-pages.yml` | Pages build and deployment configuration only. No publication action was taken. |

## Measured renderer results

Google Chrome **154.0.8037.57**, launched via `/usr/bin/google-chrome`, WebGL2 / ANGLE SwiftShader, production build, fixed desktop overview. Draw calls and triangles are per steady frame, **after** the one-time shadow bake. Compile/link totals were independently instrumented at the WebGL API.

| Mode / state | Calls | Triangles | Programs | Geometries | Textures |
|---|---:|---:|---:|---:|---:|
| Normal, fresh overview | 98 | 170,116 | 6 | 98 | 7 |
| Normal, all visits recorded (flags deliberately hidden) | 98 | 170,116 | 6 | 98 | 7 |
| Footprint, all plaster | 98 | 170,116 | 6 | 98 | 7 |
| Footprint, all 30 brass flags | 102 | 174,556 | 6 | 102 | 7 |
| Released, after exercising the flags | — | — | — | **0** | **0** |

- **Flag increment: exactly 4 calls** for the four instanced parts, irrespective of the number of visited landmarks. Poles are seated on the model by downward intersection with the tagged architecture.
- **Mode and flag changes: 0 new shader compilations, 0 new links.** The initial 12 shader compilations and 6 program links remained unchanged. Original pigment, celadon and plaster are selected through shared uniforms; materials are not cloned or replaced per visit.
- **Plaster round trip:** captured the WebGL drawing buffer, colored the museum and marked the water library celadon, then reset both. The resulting all-plaster frame was pixel-identical to the original.
- **Planting:** 104 trees, 210 shrubs, 0 collisions in the post-placement footprint/road/bank/boundary/neighbor audit. No dynamic tree or point-light shadows were introduced; planting is included in the static sun bake.
- **Blueprint geometry:** the standalone Node check measured 30 label boxes, 0 label–label overlaps, 0 label–dot collisions, and 0 clips at whole-plan extent. Re-run with `node scripts/check-plan.mjs`.
- Native pixel ratio is capped at 2, not reduced for software rendering. These draw-call results are not a claim about frame rate on every device.

## Interpretation and handoff

The museum, teaching complexes, shores and ordinary surveyed footprints are tied to CDUT data, rather than another campus layout. The field reports support architectural interpretation, not a claim of as-built survey precision for every pilaster. In particular, three canal crossings are tagged bridge roads; the fourth museum-side footbridge is inferred. Some residential precinct assignments are inferred from the photo notes. The model uses the stipulated vertical exaggeration rather than pretending that a zoomable display has a fixed physical print scale.

The brief listed seven filenames while calling for six captures. All seven views are specified in the evidence index below. The requested scratch destination lies outside the repo-only modification boundary, so the audit artifacts are kept under **docs/verification/**. No commit or push was run.

## Browser and screenshot evidence

- Desktop **1440 × 900** and mobile **390 × 844**: **0 CSS pixels of horizontal overflow**. The mobile screenshot is **780 × 1688 device pixels** at native DPR 2.
- No console errors, uncaught page errors, failed requests or HTTP errors in the checked flows. The mobile folio opened and closed, and a separate WebGL2-unavailable load retained the vector model.
- The blueprint label click changed both the field record and 3D destination. Blueprint zoom/reset worked. The sandbox example was produced via the catalog controls, not by recoloring a screenshot: **8 lit, 4 planned, 18 plaster**. Visit state survived a reload.
- [Machine-readable Chrome measurements](docs/verification/metrics.json) · [Node label geometry result](docs/verification/labels.json).

| Capture | Evidence |
|---|---|
| [01 · Day overview](docs/verification/01-cdut-day-overview-1440.png) | Full survey model, open field folio |
| [02 · Chengdu twilight](docs/verification/02-cdut-twilight-fullscreen-1440.png) | Fullscreen, folio collapsed, illuminated precincts |
| [03 · Natural history museum](docs/verification/03-cdut-closeup-museum-1440.png) | Folded stone volumes, Dino Box gallery and canal |
| [04 · Yan Lake](docs/verification/04-cdut-closeup-yanhu-waterlib-1440.png) | Piloti, open courts, pavilion, bridges and red-brick neighbors |
| [05 · East Ring plan](docs/verification/05-cdut-plan-eastring-1440.png) | Blueprint, library selection and synchronized live inset |
| [06 · Visit journal](docs/verification/06-cdut-sandbox-clay-1440.png) | Plaster, celadon and restored color together |
| [07 · Mobile](docs/verification/07-cdut-mobile-390.png) | Portrait framing, full campus perimeter and mobile controls |

# Sculpture studio · verification

The comparison starts with the approved sculpted working tree, not the earlier shader-recolor editions. **All eight steady draw-call budgets passed**, with the original pixel-ratio cap and antialiasing.

| Edition | Draws before → after | Budget | Submitted triangles before → after | First visit before → after (ms) |
|---|---:|---:|---:|---:|
| maquette | 71 → **30** | 71 | 179,558 | 724 → 821 |
| lego | 16 → **12** | 15 | 446,716 | 818 → 969 |
| holo | 153 → **30** | 30 | 213,761 → 210,032 | 679 → 375 |
| papercut | 151 → **65** | 95 | 164,550 | 708 → 654 |
| shanshui | 131 → **67** | 95 | 236,310 | 906 → 931 |
| anime | 69 → **28** | 92 | 398,754 | 285 → 322 |
| snow | 188 → **60** | 95 | 615,223 | 224 → 325 |
| autumn | 131 → **55** | 95 | 374,220 | 150 → 162 |

An unchanged triangle count is shown once. Holo now omits redundant reverse passes for planar or additive marks; its core depth pass and Fresnel glass are separate. First visits are single local observations, including lazy import and CPU assembly after the change. Maquette timing is context acquisition to first GL draw. These are not frame times.

### Production JavaScript

| Chunk | Before: raw / gzip (kB) | After: raw / gzip (kB) |
|---|---:|---:|
| index | 190.60 / 72.93 | 190.77 / 73.02 |
| summit-scene | 305.91 / 108.87 | 97.83 / 35.74 |
| vendor-three | 578.62 / 146.51 | 578.63 / 146.52 |
| vendor-gsap | 70.88 / 27.87 | 70.88 / 27.87 |
| **Maquette boot total** | 1146.01 / 356.18 | 938.11 / 283.14 |
| cdut-world-lego | — | 30.19 / 11.23 |
| cdut-world-holo | — | 34.59 / 12.55 |
| cdut-world-papercut | — | 31.99 / 12.34 |
| cdut-world-shanshui | — | 31.69 / 13.38 |
| cdut-world-anime | — | 26.39 / 9.87 |
| cdut-world-snow | — | 30.81 / 11.23 |
| cdut-world-autumn | — | 25.58 / 10.23 |
| cdut-world-shared | — | 2.65 / 1.36 |
| cdut-world-batch | — | 2.80 / 1.33 |
| cdut-surface-sampler | — | 1.84 / 1.02 |

No sculpture or sampler chunk appeared in the cold maquette network trace. The sampler runs once per LEGO/snow construction and clears its spatial bins even if the builder throws. Stale imports cannot build, change lighting, start a wave, or install a world after disposal.

### Rendering and interaction

- Warm cycle, before → after: **0 → 0** shader compiles, program links and new geometry buffers. First-use compilation is expected. Teardown (Three geometries / textures / programs): **0 / 1 / 3 → 0 / 0 / 0**. All tracked GL handles were non-live after context loss; raw create/delete counters are included separately.
- Batching keeps all **16,268 LEGO bricks/wedges and 5,587 studs**. Campus meshes retain spatial culling in four districts. Paper stock keeps separate printed faces/edges; the snowmen and pavilion batch by material and shadow state. The geese use three articulated instance draws. HUD lines, colored symbols and opacity pulses share batches without combining the depth-sensitive glass passes.
- In every edition a real canvas pointer click on the Natural Museum advanced its Clay visit state. All 34 blueprint selections updated the 3D camera; all seven gates were present. All 34 flags seated without misses. Plaster and celadon pixels differed, with an identical fingerprint on returning to plaster. LEGO replay advanced from its start through an intermediate pose to 1.
- Desktop and mobile: **0 → 0 px** horizontal overflow, **0 → 0** dock intersections across 16 states per viewport. Snow’s plaque clears the desktop dock (projected bezel vs dock: 23.2 px vertically; 26.9 px horizontally; positive means separated on that axis).
- Browser console/page errors across the render cycle: **1 → 0**. Fixed the Holo fragment shader’s invalid projection-matrix reference. Original gate/plan checks and the production typecheck/build passed.

**SwiftShader limit:** At 1440 × 900 with normal live animation and Chrome’s separate GPU/compositor, the median interval between the sampled frame submissions during capture was 6,559 → 14,077 ms. The two live screenshots took 17.7 and 13.1 s before, versus 18.9 and 8.6 s after. The interval sample includes readback and is not a steady FPS measurement. These captures completed, but this cadence does not meet a smooth-animation target.

Under the resource harness’s additional single-process GPU / disabled GPU compositing flags, a continuous-animation screenshot took 32,397 ms. Frame-stepped gallery timings are recorded separately.

At the end of the first complete GPU cycle, Three held 376 → 250 geometries and 57 → 70 linked programs. More specialized programs are paid for on first use, never on a measured revisit. First activation took longer in this sample for lego, shanshui, anime, snow, autumn; the smaller boot download shifts work to first visits.

The delayed-import tests switched LEGO back to maquette without building anything, selected LEGO → Holo → LEGO with just one LEGO build, and disposed during a pending snow import without reviving the renderer. World update routines reuse Three math objects for colors, transforms and poses.

Unmodified legacy render audit: exit 124. The synchronous render audit did not finish within its 130 s resource limit; no passing result is claimed.

[Full measurements and methodology](style-studio-metrics.json) · [Eight real-Chrome gallery plates](11-cdut-style-gallery.png). The legacy synchronous cold-cycle test was not weakened; it tests the old recolor contract, not lazy sculptural worlds.

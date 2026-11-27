// Photo register and measured z17 set-out. Local u runs right across the
// exterior elevation; v points out of campus. Dimensions are survey pixels
// (1.0272 m/px). The same schedule supplies model, roof plan and folio plates.
import { at, rad, rectangle, type P, type Ring } from './cdut-layout'
export type GateId =
  | 'westGate'
  | 'middleGate'
  | 'eastGate'
  | 'backGate'
  | 'southGate'
  | 'northGate1'
  | 'southwestGate1'
export type Vertex = [u: number, height: number, v: number]
type Block = {
  kind: 'box'
  u: number
  v: number
  y: number
  w: number
  h: number
  d: number
  c: string
  glow: boolean
  plan: boolean
}
type Bar = { kind: 'bar'; a: Vertex; b: Vertex; width: number; c: string }
type Facet = { kind: 'face'; pts: Vertex[]; c: string }
type Mark = { kind: 'mark'; u: number; v: number; y: number; w: number; h: number; key: string }
export type Part = Block | Bar | Facet | Mark
export interface Gate {
  id: GateId
  name: string
  point: P
  bearing: number
  width: number
  depth: number
  parts: Part[]
  source: string
}
function gate(
  id: GateId,
  name: string,
  point: P,
  bearing: number,
  width: number,
  depth: number,
  source: string,
): Gate {
  return { id, name, point, bearing, width, depth, parts: [], source }
}
export const gates = [
  gate(
    'westGate',
    '西大门',
    [178, 1084],
    256,
    84,
    19,
    '01_west_gate_front_wiki / 01_west_gate_monolith_stone',
  ),
  gate(
    'middleGate',
    '中门 · 北2门',
    [374, 789],
    315,
    54,
    16,
    '03_middle_gate_n2_signwall / 03_middle_gate_n2_sv2023',
  ),
  gate(
    'eastGate',
    '东大门',
    [1522, 205],
    23,
    37,
    18,
    '04_east_gate_close_sv / 04_east_gate_boulevard_sv2023',
  ),
  gate(
    'backGate',
    '后校门 · 北3门',
    [872, 601],
    270,
    24,
    10,
    '06_north_gate3_backgate_sv / 06_north_gate3_backgate_sign',
  ),
  gate('southGate', '南门', [1422, 1196], 166, 22, 10, '07_south_gate_sv'),
  gate('northGate1', '北1门', [556, 590], 315, 22, 8, '05_north_gate1_gas_sv2019'),
  gate('southwestGate1', '西南1门', [375, 1316], 225, 18, 8, '08_southwest_gate1_sv'),
]
export const gateById = Object.fromEntries(gates.map((g) => [g.id, g])) as Partial<Record<string, Gate>>
export const angle = (g: Gate) => rad(g.bearing - 180)
export const gatePoint = (g: Gate, u: number, v: number) => at(...g.point, angle(g), u, v)
export const gateApron = (g: Gate) => rectangle(...g.point, g.width, g.depth, angle(g))
export const gateGrade = 2.85
const iron = '#303b39',
  steel = '#8b9a96',
  light = '#fff1d0',
  dark = '#656663',
  granite = '#b9bab5'
function detail(g: Gate) {
  const box = (
    u: number,
    v: number,
    y: number,
    w: number,
    h: number,
    d: number,
    c: string,
    plan = false,
    glow = false,
  ) => g.parts.push({ kind: 'box', u, v, y, w, h, d, c, plan, glow })
  const bar = (a: Vertex, b: Vertex, width: number, c: string) =>
    g.parts.push({ kind: 'bar', a, b, width, c })
  const face = (pts: Vertex[], c: string) => g.parts.push({ kind: 'face', pts, c })
  const mark = (u: number, v: number, y: number, w: number, h: number, key: string) =>
    g.parts.push({ kind: 'mark', u, v, y, w, h, key })
  const grille = (u: number, v: number, w: number, h: number, base = 0) => {
    const n = Math.ceil(w / 0.4)
    for (let i = 0; i <= n; i++) box(u - w / 2 + (i * w) / n, v, base, 0.096, h, 0.12, iron)
    for (const y of [0.22, h - 0.27]) box(u, v, base + y, w, 0.1, 0.16, iron)
  }
  const booth = (u: number, v: number, w: number, d: number, h: number, blue = false) => {
    const frame = blue ? '#486b86' : '#646b68'
    box(u, v, 0.02, w, 0.9, d, blue ? '#e4e6e8' : '#a8a79f', true)
    box(u, v, 0.92, w - 0.1, h - 1.32, d - 0.1, '#536868')
    box(u - w * 0.24, v + d / 2 - 0.043, 1.07, w * 0.38, h - 1.72, 0.026, '#617570', false, true)
    for (const x of [-1, 0, 1])
      for (const z of [-1, 1])
        box(u + x * (w / 2 - 0.1), v + z * (d / 2 - 0.08), 0.9, 0.14, h - 1.3, 0.16, frame)
    for (const x of [-1, 1]) box(u + x * (w / 2 - 0.08), v, 0.9, 0.16, h - 1.3, 0.14, frame)
    box(u, v, h - 0.44, w + 0.32, 0.24, d + 0.32, frame)
    box(u, v, h - 0.2, w + 0.55, 0.2, d + 0.55, blue ? '#32638b' : '#92958e', true)
  }
  const turnstiles = (u: number, v: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const x = u + (i - (n - 1) / 2) * 1.25
      box(x, v, 0, 0.33, 1.03, 1.58, steel)
      box(x, v, 1.03, 0.35, 0.09, 1.62, '#586b69')
      box(x, v + 0.4, 1.12, 0.21, 0.02, 0.31, '#80b59e')
      bar([x, 0.83, v], [x + 0.52, 0.52, v + 0.22], 0.075, steel)
    }
  }
  const accordion = (s: number, start: number, end: number, v: number) => {
    box((s * (start + end)) / 2, v, 0.015, end - start, 0.045, 0.32, steel)
    // Park the folded leaves by the pier, leaving both traffic lanes legible.
    for (let i = 0; i < 6; i++) {
      const a = s * (end - i * 0.36),
        b = a - s * 0.36
      bar([a, 0.16, v], [b, 1.08, v], 0.095, steel)
      bar([a, 1.08, v], [b, 0.16, v], 0.095, steel)
      box(a, v, 0.08, 0.1, 1.12, 0.19, steel)
    }
  }
  const boom = (u: number, v: number, w: number, s = 1) => {
    box(u, v, 0, 0.52, 1.15, 0.53, dark)
    box(u + (s * w) / 2, v, 1.02, w, 0.17, 0.14, '#ece8dc')
    for (let i = 0.48; i < w - 0.2; i += 0.79) box(u + s * i, v, 1.01, 0.31, 0.19, 0.16, '#b54e43')
  }
  function panel(u: number, w: number, inscribed: boolean) {
    box(u, 0, 0, w + 0.35, 0.33, 1.55, '#606460', true)
    box(u, 0, 0.33, w + 0.14, 0.24, 1.32, '#898b84')
    box(u, 0, 0.57, w, 4, 1.13, '#868984')
    const palette = ['#bfc2bd', '#b9bcb8', '#c4c6c0', '#bcbeb9']
    for (let row = 0; row < 6; row++)
      for (let j = 0; j < 6; j++)
        box(
          u + ((j - 2.5) * w) / 6,
          0,
          0.57 + (row * 2) / 3,
          w / 6 - 0.038,
          0.631,
          1.18,
          palette[(row * 5 + j * 3) % 4],
        )
    box(u, 0, 4.57, w + 0.16, 0.17, 1.34, '#afb1ab', true)
    if (inscribed) mark(u, 0.602, 2.95, w * 0.93, 1.61, 'middle')
  }
  switch (g.id) {
    case 'westGate': {
      for (const s of [-1, 1]) {
        // Survey fixes the two pier centres independently of the frieze heading.
        const a = angle(g),
          u = s * (3 * Math.cos(a) + 12 * Math.sin(a)),
          v = s * (-3 * Math.sin(a) + 12 * Math.cos(a))
        box(u, v, 0, 6.5, 1.87, 4.85, '#484a48', true)
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < 3; i++) box(u + (i - 1) * 2.2, v, j * 0.375, 2.16, 0.34, 4.98, '#5e5d5b')
        box(u, v, 1.87, 6.68, 0.25, 5.08, '#8b8880')
        box(u, v, 2.12, 5.94, 5.54, 4.39, '#c9beb0')
        for (const x of [-1, 1])
          for (const z of [-1, 1]) box(u + x * 2.68, v + z * 1.99, 2.12, 0.67, 5.54, 0.64, '#c0c1c3')
        box(u, v + 2.22, 2.55, 0.88, 4.12, 0.1, '#898a7f')
        box(u, v + 2.28, 2.67, 0.65, 3.9, 0.06, '#445554')
        box(u - s * 2.98, v, 3.36, 0.09, 1.5, 1.22, '#4a5958')
        box(u, v, 7.66, 6.69, 0.32, 4.99, '#938e84')
        box(u, v, 7.98, 6.22, 1.42, 4.62, '#c7bdab')
        box(u, v, 9.4, 6.7, 0.3, 5.01, '#a6a194')
        box(u, v, 9.7, 7.02, 0.31, 5.24, '#d4cebf', true)
        mark(u, v + 2.323, 8.71, 5.85, 1.25, s < 0 ? 'westCN' : 'westEN')
        // The pedestrian grille links the outer pier to the one-storey wing.
        grille(s * 18.8, -0.45, 6.3, 2.24)
        box(s * 31.2, -0.8, 0, 18.2, 3.68, 4.4, '#bcb2a6', true)
        box(s * 31.2, -0.8, 3.68, 18.58, 0.38, 4.85, '#c9c3b7', true)
        box(s * 31.2, 1.45, 0, 18.25, 0.55, 0.12, '#797873')
        for (let i = 0; i < 5; i++) box(s * (24.4 + i * 3.4), 1.46, 1.15, 0.82, 1.62, 0.11, '#5a6260')
        accordion(s, 1.45, 9, 1.4)
      }
      box(0, -0.55, 0, 3.21, 0.14, 5.2, '#afafa6', true)
      booth(0, -0.5, 2.45, 3.75, 2.86, true)
      for (let i = -6; i <= 6; i++) box(i * 1.32, 6.6, 0.015, 0.65, 0.035, 2.61, '#e9e6d9')
      // Asymmetric limestone flake. Its broad exterior face carries the red
      // brush inscription; the blue sauropod seal sits on the paler shoulder.
      const u = 18.6,
        v = 5.1
      const blob = (x: number, z: number, r: number, d: number, y: number, h: number, c: string) => {
        const rings = [0, 0.32, 0.78, 1].map((t, j) =>
          Array.from({ length: 9 }, (_, i): Vertex => {
            const a = (i * Math.PI * 2) / 9,
              s = [0.7, 1, 0.76, 0.27][j]
            return [x + Math.cos(a) * r * s, y + t * h, z + Math.sin(a) * d * s]
          }),
        )
        for (let j = 1; j < rings.length; j++)
          for (let i = 0; i < 9; i++) {
            const l = (i + 1) % 9
            face([rings[j - 1][i], rings[j - 1][l], rings[j][l], rings[j][i]], c)
          }
        face(rings[3], c)
      }
      blob(u - 1.15, v, 4.05, 2.0, 0, 0.52, '#8a9b68')
      const rim = [
        [-1, 0.64],
        [0.54, 0.64],
        [1.02, 0.35],
        [0.91, -0.48],
        [0.16, -0.76],
        [-0.88, -0.55],
      ]
      const stone = [0, 0.18, 0.83, 1].map((t, j) =>
        rim.map(
          ([x, z], i): Vertex => [
            u + x * [1.14, 1.23, 1.11, 0.86][j] - 0.13 * t,
            0.39 + t * 4.25 + (j === 3 ? [-0.16, 0.07, 0.18, 0.24, -0.04, -0.31][i] : 0),
            v + z * (i < 2 ? 1 : [0.92, 1.1, 0.86, 0.72][j]),
          ],
        ),
      )
      const buff = ['#d3c7a2', '#e0d4ae', '#c7bb97', '#d6caa5', '#beb494', '#ccbf9b']
      for (let j = 1; j < 4; j++)
        for (let i = 0; i < 6; i++) {
          const n = (i + 1) % 6
          face([stone[j - 1][i], stone[j - 1][n], stone[j][n]], buff[i])
          face([stone[j - 1][i], stone[j][n], stone[j][i]], i === 0 ? buff[0] : buff[(i + j) % 6])
        }
      face(stone[3], '#e2d8bb')
      mark(u - 0.22, v + 0.66, 2.54, 1.29, 3.67, 'monolith')
      blob(u - 2.65, v, 1.24, 0.54, 0.55, 1.23, '#698548')
      for (const x of [-3.3, -2.1]) box(u + x, v, 0.33, 0.28, 0.58, 0.36, '#697a49')
      bar([u - 3.46, 1.34, v], [u - 4, 2.31, v], 0.31, '#728b4e')
      blob(u - 4, v, 0.42, 0.29, 2.05, 0.54, '#70884c')
      bar([u - 1.62, 1.23, v], [u - 1.03, 1.05, v - 0.37], 0.23, '#748d52')
      break
    }
    case 'middleGate':
    case 'eastGate': {
      const east = g.id === 'eastGate',
        span = east ? 8.0 : 8.4
      if (!east) {
        panel(-21.15, 10.3, true)
        panel(20.15, 8.3, false)
      }
      for (const s of [-1, 1]) {
        const x = s * (east ? 11.8 : 11.6),
          c = east ? '#9c9a94' : '#b4b6b0'
        box(x, 0, 0, span + 0.25, 0.12, 5.1, '#cccac0', true)
        for (const col of [-1, 1])
          for (const z of [-1.63, 1.63]) {
            if (east && col === -s) continue
            const p = x + col * (span / 2 - 0.78)
            box(p, z, 0.12, 0.57, 3.76, 0.57, c)
            if (!east && z > 0) {
              box(p, z + 0.3, 1.62, 0.29, 1.43, 0.1, dark)
              box(p, z + 0.36, 1.7, 0.19, 1.27, 0.045, light, false, true)
            }
          }
        if (east) {
          box(x - s * 2.83, 0, 0.12, 0.82, 3.76, 3.62, c, true)
          for (let j = 1; j <= 4; j++) box(x - s * 2.83, 0, 0.12 + j * 0.76, 0.83, 0.036, 3.63, '#868681')
          mark(x - s * 2.83, 1.83, 2.42, 0.62, 0.4, 'east')
        }
        box(x, 0, 3.88, span, 0.2, 4.67, '#737671')
        box(x, 0, 4.08, span + 0.14, 0.6, 4.81, c, true)
        box(x, 0, 4.68, span + 0.18, 0.09, 4.85, '#c6c5bc')
        if (east) {
          // Recess the warm linear lens into the street-facing soffit return:
          // it remains visible from the oblique exhibit camera, below the fascia.
          box(x, 2.33, 3.885, span * 0.79, 0.075, 0.065, light, false, true)
          box(x, 1.8, 3.84, span * 0.69, 0.042, 0.21, light, false, true)
        }
        turnstiles(x, 0, 3)
        accordion(s, 1.64, 7, -0.75)
        if (!east) box(s * 5.95, -1.08, 0, 1.04, 2.07, 1.1, '#a0a19b', true)
        if (east) {
          box(s * 15.3, -5.9, 0, 4.8, 0.58, 2.38, '#a8a8a0', true)
          box(s * 15.3, -5.9, 0.58, 4.34, 0.24, 1.92, '#81916c')
          const u = s * 16.8,
            z = 1.7
          box(u, z, 0, 0.38, 0.57, 0.38, iron)
          box(u, z, 0.57, 0.19, 5.96, 0.19, iron)
          for (const j of [-1, 1]) {
            bar([u, 6.29, z], [u + j * 0.95, 6.94, z], 0.12, iron)
            box(u + j * 0.95, z, 6.84, 0.6, 0.15, 0.3, iron)
            box(u + j * 0.95, z, 6.68, 0.5, 0.16, 0.27, light, false, true)
          }
          for (let i = 0; i < 5; i++) {
            const u = s * (8.1 + i * 1.42),
              v = 4.3
            const r = Array.from({ length: 8 }, (_, j) => [
              Math.cos((j * Math.PI) / 4) * 0.25,
              Math.sin((j * Math.PI) / 4) * 0.25,
            ])
            for (let j = 0; j < 8; j++) {
              const [x, z] = r[j],
                [xx, zz] = r[(j + 1) % 8]
              face(
                [
                  [u + x, 0, v + z],
                  [u + xx, 0, v + zz],
                  [u + xx, 0.64, v + zz],
                  [u + x, 0.64, v + z],
                ],
                '#989991',
              )
              face(
                [
                  [u + x, 0.64, v + z],
                  [u + xx, 0.64, v + zz],
                  [u, 0.72, v],
                ],
                '#b8b8ae',
              )
            }
          }
        }
      }
      box(0, 0, 0, 3.49, 0.17, 7.44, '#b4b4a8', true)
      booth(0, -0.25, 2.66, 3.95, 3.36)
      if (east) for (const s of [-1, 1]) boom(1.54 * s, -2, 3.74, s)
      break
    }
    case 'backGate':
    case 'southGate':
    case 'northGate1':
    case 'southwestGate1': {
      const back = g.id === 'backGate',
        south = g.id === 'southGate',
        gas = g.id === 'northGate1'
      const opening = back ? 9.8 : south ? 7.8 : gas ? 10.3 : 7.1,
        h = back ? 3 : south ? 2.65 : 2.46
      const c = back ? '#a9a79a' : south ? '#666b67' : gas ? '#a9a697' : '#9e9284'
      for (const s of [-1, 1]) {
        const x = s * (opening / 2 + 0.45),
          outer = g.width / 2 - 0.35,
          span = outer - (opening / 2 + 0.9),
          u = s * (outer - span / 2)
        box(x, 0, 0, 0.9, h, 1.04, c, true)
        box(x, 0, h, 0.99, 0.14, 1.15, back ? c : '#85857b')
        if (south || gas) {
          box(u, 0, 0, span, 0.36, 0.62, '#a6a69a', true)
          grille(u, 0, span, h - 0.71, 0.36)
        } else {
          box(u, 0, 0, span, h - 0.66, 0.74, back ? '#dcdad0' : '#989c96', true)
          for (let j = 1; j < 7; j++)
            box(u, 0, (j * (h - 0.66)) / 7, span, 0.035, 0.76, back ? '#c5c5b8' : '#818782')
          box(u, 0, h - 0.66, span + 0.1, 0.17, 0.98, back ? '#676862' : '#7d817b')
          grille(s * opening * 0.251, -0.24, opening * 0.492, h - 0.73, 0.12)
        }
      }
      if (back) {
        box(0.4, 2.4, 0, 1.25, 0.15, 1.8, '#c6c4b8', true)
        boom(0.4, 2.4, 3.92, -1)
      } else if (south) {
        booth(-5.85, 1.96, 2.22, 2.56, 2.86)
        turnstiles(1.9, 0.3, 2)
      } else if (gas) boom(-opening / 2 + 0.4, 0.89, 6.36)
      if (back || south || gas) {
        const w = back ? 1.18 : 1.06,
          x = opening / 2 + 0.45
        box(x, 0.55, 1.3, w, 0.63, 0.1, '#e2e1ce')
        mark(x, 0.608, 1.615, w - 0.05, 0.58, back ? 'back' : south ? 'south' : 'north')
      }
      break
    }
  }
}
gates.forEach(detail)
export function roofPlan(g: Gate) {
  return g.parts
    .filter((p): p is Block => p.kind === 'box' && p.plan)
    .map((p) => rectangle(...gatePoint(g, p.u, p.v), p.w, p.d, angle(g)))
}

// The clipped OSM street ends don't all reach the photo survey threshold.
// Narrow paved fans meet those existing centre-lines; no roads are relocated.
const tieIns: Record<GateId, [P, number]> = {
  westGate: [[205, 1078.4], 14],
  middleGate: [[388, 807.1], 7.5],
  eastGate: [[1508.3, 224.4], 7.5],
  backGate: [[889, 609.8], 7.5],
  southGate: [[1414.8, 1185.6], 8],
  northGate1: [[562.5, 595.9], 5.5],
  southwestGate1: [[383, 1292.4], 5.5],
}
export const laneWidth: Record<GateId, number> = {
  westGate: 19,
  middleGate: 14.2,
  eastGate: 15.2,
  backGate: 9.8,
  southGate: 7.8,
  northGate1: 10.3,
  southwestGate1: 7.1,
}
export function gateApproach(g: Gate): Ring {
  const [end, width] = tieIns[g.id],
    half = laneWidth[g.id] / 2
  return [
    gatePoint(g, -half, -g.depth / 2),
    gatePoint(g, half, -g.depth / 2),
    at(...end, angle(g), width / 2, 0),
    at(...end, angle(g), -width / 2, 0),
  ]
}

// Western lip of the back-gate plaza to the east face of the existing bridge deck.
export const bridgeLanding: Ring = [
  [867, 596.1],
  [867, 605.9],
  [860.55, 614.5],
  [861.65, 604.4],
]

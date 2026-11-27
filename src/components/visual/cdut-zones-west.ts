import {
  survey,
  rel,
  at,
  rad,
  center,
  rectangle,
  circle,
  triangle,
  type Building,
  type P,
  type Ring,
} from './cdut-layout'
import { Kit, grade, scaleRing, xyz } from './cdut-zone-kit'
import { pavilion, ridged, stair, buildingShell } from './cdut-mass-plan'

export function heritage(k: Kit, b: Building) {
  const { cx: x, cy: z, w, d } = b,
    a = rad(b.deg),
    h = 40,
    brick = '#B05540'
  k.solid(b.pts, grade, 8, '#8D826D')
  k.solid(b.pts, 8, h, brick, brick, [], 3, 7)
  const front = at(x, z, a, 0, d * 0.45)
  if (b.name === '核工楼') {
    k.strip(b.pts, h + 1, 1.8, '#756D66', true)
  } else {
    ridged(k, x, z, w, d * 0.71, a, h, 10, '#BC5B4A')
    for (const u of [-0.38, 0.38]) {
      const p = at(x, z, a, u * w, 0)
      ridged(k, ...p, w * 0.18, d, a, h, 6.8, '#AA5746')
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < Math.floor(w / 8); i++) {
      const p = at(x, z, a, ((i + 0.5) * w) / Math.floor(w / 8) - w / 2, side * d * 0.35)
      k.box(...p, 8, 1.8, h - 8, 1.5, '#DDD5C5', a)
    }
  const pw = Math.min(21, w * 0.42)
  k.box(...front, 22, pw + 3, 3, 8, '#B8A799', a)
  for (let i = 0; i < 4; i++) {
    const p = at(...front, a, (i / 3 - 0.5) * pw, 3)
    k.box(...p, 5, 1.65, 17, 1.65, '#DDD5C5', a)
  }
  for (let i = -1; i <= 1; i++) {
    const p = at(...front, a, i * pw * 0.31, -2)
    k.box(...p, 5, pw * 0.24, 9, 1.1, '#7E221A', a)
    const r = Array.from({ length: 10 }, (_, j) => ({
      u: Math.cos((Math.PI * j) / 9) * pw * 0.12,
      y: 14 + Math.sin((Math.PI * j) / 9) * pw * 0.15,
    }))
    for (let j = 1; j < r.length; j++)
      k.tri(
        xyz(p, 14),
        xyz(at(...p, a, r[j - 1].u, 0), r[j - 1].y),
        xyz(at(...p, a, r[j].u, 0), r[j].y),
        '#7E221A',
      )
  }
  stair(k, ...front, a, pw + 4, 3)
}
function waterLibrary(k: Kit) {
  k.owner = 'waterLib'
  const b = rel(16663795),
    c: P = [b.cx, b.cy],
    r = b.outer
  for (let i = 0; i < r.length; i++) {
    const a = r[i],
      p = r[(i + 1) % r.length],
      n = Math.ceil(Math.hypot(a[0] - p[0], a[1] - p[1]) / 10)
    for (let j = 0; j < n; j++) {
      const t = j / n
      const q: P = [
        0.96 * (a[0] + (p[0] - a[0]) * t) + 0.04 * c[0],
        0.96 * (a[1] + (p[1] - a[1]) * t) + 0.04 * c[1],
      ]
      k.box(...q, 1, 2.2, 16, 2.2, '#DAD8D0', -0.36)
    }
  }
  k.box(495, 964, 2, 8, 14, 6, '#87473C', -0.36)
  for (let i = 0; i < 4; i++) {
    const y = 16 + i * 13.3,
      out = scaleRing(r, c, [0.96, 1, 1.035, 1.012][i]),
      holes = b.holes
    k.solid(out, y, y + 4.8, '#CEC9BC', '#E0DACB', holes)
    k.solid(scaleRing(out, c, 0.992), y + 4.8, y + 12.2, '#3E626A', '#CCC8B8', holes, 1, 4, 4)
    k.solid(out, y + 12.2, y + 13.3, '#DAD6CA', i === 3 ? '#9C9C8D' : '#CEC9BC', holes)
  }
  k.box(488, 971, 69.2, 7, 4, 9, '#CBC9BC', -0.35)
  k.rod([489, 73, 971], [489, 85, 971], 0.55, '#8A8D87')
}
function lake(k: Kit) {
  k.owner = 'yanLake'
  k.cap(survey.lake, 2.5, '#3F6B54', [], 6)
  k.strip(survey.lake, 3.7, 2.8, '#8D897B', true)
  k.solid(survey.island, 2.8, 5.2, '#827E71', '#83956C')
  pavilion(k, [609, 928], 6, 9.4, false)
  k.box(610, 949, 5, 4, 1.4, 30, '#CEC7B7', 0.1)
  for (let i = 0; i < 7; i++)
    for (const u of [-2, 2]) k.box(610 + u, 937 + i * 4, 6, 1.05, 3.3, 1.05, '#BCBAAE')
  const road: P[] = Array.from({ length: 17 }, (_, i) => [
    614 + i * 2.2,
    918 - i * 1.65 + 3.5 * Math.sin((i / 16) * Math.PI * 2),
  ])
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1],
      b = road[i],
      h = (j: number) => 5 + 4.5 * Math.sin((Math.PI * j) / 16)
    k.rod(xyz(a, h(i - 1)), xyz(b, h(i)), 2.8, '#CECABE')
    for (const s of [-1, 1]) {
      k.rod([a[0] + s * 1.3, h(i - 1) + 3, a[1]], [b[0] + s * 1.3, h(i) + 3, b[1]], 0.65, '#C9C4B6')
      if (i % 2 === 0) k.box(b[0] + s * 1.3, b[1], h(i), 0.8, 3.5, 0.8, '#DCD7C9')
    }
  }
}
function gate(k: Kit) {
  k.owner = 'westGate'
  const a = rad(69)
  for (const [i, p] of (
    [
      [177, 1078],
      [184, 1098],
    ] as P[]
  ).entries()) {
    k.box(...p, 2, 8, 6, 9, '#5F5E5B', a)
    k.box(...p, 8, 6.2, 19, 7.4, '#BEB3A4', a)
    for (const s of [-1, 1]) {
      const t = at(...p, a, 2.7 * s, 0)
      k.box(...t, 8, 1, 20, 7.7, '#CFCDC4', a)
    }
    const t = at(...p, a, 0, 3.77)
    k.box(...t, 9, 1.15, 17, 0.4, '#445554', a)
    k.box(...p, 27, 9, 3.5, 10, '#ADA89E', a)
    k.box(...p, 30.5, 10.5, 1.5, 11, '#C4BEB4', a)
    const q = at(...p, a, 0, 5.05)
    k.sign(
      ...q,
      28.8,
      8.6,
      2.6,
      a,
      i ? 'CHENGDU UNIVERSITY OF TECHNOLOGY' : '成都理工大学',
      '#AAA194',
      '#E9CE8F',
    )
  }
  for (const p of [
    [169, 1060],
    [190, 1116],
  ])
    k.box(p[0], p[1], grade, 23, 5.5, 4, '#AEA295', a)
  k.box(180.5, 1088, grade, 3.4, 4, 3.5, '#DDDCD4', a)
  k.box(180.5, 1088, 5.5, 4.4, 1, 4.5, '#46627D', a)
  k.owner = 'eastLawn'
  k.cap(triangle, 3, '#85A366')
  k.strip(triangle, 3.5, 1.7, '#C1B9A7', true)
  k.box(346, 1025, 3, 9, 2, 7, '#666553')
  k.box(346, 1025, 5, 7.4, 7, 5.4, '#3B412E')
  k.sign(346, 1027.8, 8, 7, 3.8, 0, '穷究于理，成就于工', '#3B412E', '#D4BD70')
  for (let i = 0; i < 3; i++) {
    const x = 343.7 + i * 1.9,
      h = 24 - i * 2.7
    k.rod([x, 12, 1025], [x + 1, h, 1025], 1.2, '#9EA3A3')
    k.rod([x + 0.8, h - 3, 1025], [x + 4, h + 2.8, 1024], 0.65, '#B7BFBD')
    k.cyl(x + 1, 1025, h, 0.95, 1.45, 0.95, '#B7BFBD')
  }
}
function ninth(k: Kit) {
  k.owner = 'ninthTeach'
  const b = rel(6787245),
    r = b.outer,
    H = 66
  // Join the southern court to the exterior below the high-level bridge.
  const c = b.holes.find((p) => center(p)[1] > 1180)!,
    other = b.holes.filter((p) => p !== c)
  const a = r.findIndex((p) => Math.abs(p[0] - 493.5) < 0.01),
    ci = c.findIndex((p) => Math.abs(p[0] - 498.7) < 0.01)
  const seq = Array.from({ length: c.length }, (_, i) => c[(ci + i) % c.length])
  const opened = [...r.slice(0, a + 1), ...seq, ...r.slice(a + 1)]
  buildingShell(k, opened, other, 52, 4, '#B69684', '#D8D1C3')
  k.solid(r, 52, H, '#BAA08F', '#C6BCAE', b.holes, 1, 6.2, 2)
  for (let i = 0; i < r.length; i++) {
    const p = r[i],
      q = r[(i + 1) % r.length],
      l = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (l < 16 || i === a) continue
    for (let j = 0; j < l / 8; j++) {
      const t = j / Math.ceil(l / 8)
      k.box(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 3, 1.25, H - 3, 1.25, '#E2DDD3')
    }
  }
  const front: P = [476, 1129],
    angle = rad(-20)
  k.box(...front, 29, 29, 3, 10, '#D3CCBE', angle)
  for (let j = 0; j < 5; j++) {
    const p = at(...front, angle, (j - 2) * 6, -3)
    k.cyl(...p, 3, 1.65, 26, 1.65, '#EAE8E2')
  }
  for (const [id, h] of [
    [18439252, 25],
    [18439253, 19],
  ]) {
    const b = rel(id)
    buildingShell(k, b.outer, b.holes, h, 2, '#C8AD97', '#DBD3C4', 2)
  }
}
export function west(k: Kit) {
  lake(k)
  waterLibrary(k)
  gate(k)
  ninth(k)
  k.owner = 'adminWings'
  for (let i = 0; i < 3; i++) {
    const p = at(464, 987, -0.33, i * 5, 0)
    k.box(...p, 3, 4.8, 1 + i, 12 - i * 2, '#AAA99A', -0.33)
    k.box(...p, 4.05 + i, 4, 0.3, 11 - i * 2, '#648780', -0.33)
  }
  k.cyl(480, 986, 2, 6.5, 2.6, 6.5, '#B8B6B0')
  k.cyl(480, 986, 4.6, 3, 5.8, 2.7, '#796E57', 'cone')
  k.cyl(480, 986, 10, 1.7, 1.8, 1.7, '#887D65', 'oct')
}

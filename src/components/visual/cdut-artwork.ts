import {
  survey,
  museum,
  relationOwner,
  buildingOwner,
  type P,
  type Ring,
  center,
  circle,
  triangle,
} from './cdut-layout'
import { byId } from './cdut-guide'
export const pts = (p: Ring) => p.map((q) => q.join(',')).join(' ')
export const path = (r: Ring) => 'M' + r.map((p) => p.join(' ')).join('L') + 'Z'
export const masses = [
  ...survey.buildings.map((b) => ({
    id: buildingOwner(b),
    r: b.pts,
    holes: [] as Ring[],
    h: (+b.lv || 4) * 10,
    cx: b.cx,
    cy: b.cy,
  })),
  ...survey.relations
    .filter((r) => r.id !== 17922125)
    .map((r) => ({
      id: relationOwner(r.id),
      r: r.outer,
      holes: r.holes,
      h: r.id >= 17922126 && r.id <= 17922131 ? 67 + (r.id % 4) * 8 : 52,
      cx: r.cx,
      cy: r.cy,
    })),
]
export type Face = { p: string; fill: string; cut?: string }
const pr = (x: number, y: number, z: number): P => [0.88 * x - 0.59 * z, 0.3 * x + 0.44 * z - y]
function hex(n: number) {
  return n.toString(16).padStart(2, '0')
}
const tone = (n: number) => '#' + hex(211 - n) + hex(220 - n) + hex(195 - n)
export function plates(id: string, full = false) {
  const v = byId[id]
  let set = full ? masses : masses.filter((m) => m.id === id)
  if (!full && ['westTrack', 'camphorTrack', 'ginkgoCourts', 'songlinDorm'].includes(id)) {
    const courts = survey.leisure.filter((l) =>
      id === 'westTrack'
        ? l.id === 1252702044
        : id === 'camphorTrack'
          ? l.id === 1252702042
          : id === 'ginkgoCourts'
            ? l.sport === 'tennis' || l.name === '银杏篮球场'
            : l.sport === 'basketball' && l.cx > 1380,
    )
    set = [...set, ...courts.map((l) => ({ id, r: l.pts, holes: [], h: 2, cx: l.cx, cy: l.cy }))]
  }
  if (!set.length && !full) {
    const r =
      id === 'yanLake'
        ? survey.lake
        : id === 'eastLawn'
          ? triangle
          : id === 'lingnan'
            ? circle(...v.point, 12, 8)
            : circle(...v.point, 39)
    set = [{ id, r, holes: [], h: 3, cx: v.point[0], cy: v.point[1] }]
  }
  const faces: Face[] = [],
    extent: P[] = []
  const face = (p: Ring, fill: string) => {
    extent.push(...p)
    faces.push({ p: pts(p), fill })
  }
  function solid(r: Ring, h: number, base: number, rock: boolean, fill?: string, holes: Ring[] = []) {
    const c = center(r),
      lo = r.map((p) =>
        pr(c[0] + (p[0] - c[0]) * (rock ? 0.83 : 1), base, c[1] + (p[1] - c[1]) * (rock ? 0.83 : 1)),
      )
    const hi = r.map((p) => pr(p[0], h + (rock ? (p[1] - c[1]) * 0.22 : 0), p[1]))
    const edges = r
      .map((_, i) => i)
      .sort((a, b) => r[a][0] * 0.3 + r[a][1] * 0.44 - r[b][0] * 0.3 - r[b][1] * 0.44)
    for (const i of edges) {
      const j = (i + 1) % r.length,
        g = Math.round(22 + 13 * Math.cos(Math.atan2(r[j][1] - r[i][1], r[j][0] - r[i][0]) + 0.8))
      face([lo[i], lo[j], hi[j], hi[i]], full ? ['#B9B5A3', '#ABA995', '#B9B6A4'][i % 3] : tone(g + 13))
      if (!full && !rock) {
        for (let level = 1; level < 4; level++) {
          const t = level / 4
          const interp = (i: number, f: number): P => [
            lo[i][0] + (hi[i][0] - lo[i][0]) * f,
            lo[i][1] + (hi[i][1] - lo[i][1]) * f,
          ]
          face([interp(i, t), interp(j, t), interp(j, t + 0.08), interp(i, t + 0.08)], '#69887D')
        }
      }
    }
    if (rock) {
      const tip = pr(c[0] - 3, h * 1.25, c[1] - 3)
      for (let i = 0; i < r.length; i++)
        face([hi[i], hi[(i + 1) % r.length], tip], full ? '#EAE9DE' : tone([0, 12, 22, 5][i % 4]))
    } else {
      face(hi, fill || (full ? '#D4CCB5' : '#D7DECB'))
      if (holes.length)
        faces[faces.length - 1].cut =
          path(hi) + holes.map((r) => path(r.map((p) => pr(p[0], h, p[1])))).join('')
    }
  }
  if (full) {
    solid(survey.perimeter, 0, -24, false, '#BAC1A0')
    face(
      survey.canal.map((p) => pr(p[0], 1, p[1])),
      '#769D8F',
    )
    face(
      survey.lake.map((p) => pr(p[0], 1, p[1])),
      '#74988A',
    )
  } else if (id === 'museum') {
    const p = survey.relations.find((r) => r.id === 17922125)!
    solid(p.outer, 8, 0, false, '#9CB2A0')
  }
  for (const m of [...set].sort((a, b) => 0.3 * (a.cx - b.cx) + 0.44 * (a.cy - b.cy))) {
    const rock = museum.some((r) => r.outer === m.r)
    const cleft = survey.relations.find((r) => r.id === 17922124)!.outer === m.r
    solid(
      m.r,
      cleft ? 12 : full ? m.h * 0.68 : m.h * (rock ? 0.56 : 0.67),
      rock ? 5 : 0,
      rock,
      cleft ? '#75958A' : undefined,
      m.holes,
    )
  }
  if (!full && (id === 'lingnan' || id === 'yanLake')) {
    const [x, z] = v.point,
      n = id === 'lingnan' ? 8 : 6,
      r = id === 'lingnan' ? 10 : 7
    solid(circle(x, z, r * 1.2, n), 4, 0, false)
    for (const q of circle(x, z, r * 0.75, n)) solid(circle(...q, 0.7, 4), 14, 4, false)
    solid(circle(x, z, r, n), 15, 14, false)
    const ring = circle(x, z, r, n)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      face([pr(ring[i][0], 15, ring[i][1]), pr(ring[j][0], 15, ring[j][1]), pr(x, 22, z)], '#739184')
    }
    if (id === 'lingnan') {
      solid(circle(x, z, r * 0.5, n), 21, 16, false)
      const roof = circle(x, z, r * 0.68, n)
      for (let i = 0; i < n; i++)
        face(
          [
            pr(roof[i][0], 21, roof[i][1]),
            pr(roof[(i + 1) % n][0], 21, roof[(i + 1) % n][1]),
            pr(x, 28, z),
          ],
          '#809D8E',
        )
    }
  }
  const xs = extent.map((p) => p[0]),
    ys = extent.map((p) => p[1]),
    x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x,
    h = Math.max(...ys) - y
  return { faces, viewBox: [x - w * 0.075, y - h * 0.1, w * 1.15, h * 1.2].join(' ') }
}

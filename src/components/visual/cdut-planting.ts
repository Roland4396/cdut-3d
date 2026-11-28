import { survey, triangle, roadWidth, bridges, circle, rectangle, type Ring, type P } from './cdut-layout'
import { gateApron, gateApproach, bridgeLanding, gates, gatePoint, gateById } from './cdut-gates'
import { insidePolygon, lineClearance } from './cdut-clearance'
import { Kit, hash } from './cdut-zone-kit'
interface Obstacle {
  r: Ring
  bounds: number[]
  near: ReturnType<typeof lineClearance>
  pad: number
  solid: boolean
}
function obstacle(r: Ring, pad = 0, solid = true): Obstacle {
  const xs = r.map((p) => p[0]),
    ys = r.map((p) => p[1])
  return {
    r,
    bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    near: lineClearance(r, solid),
    pad,
    solid,
  }
}
const obstacles: Obstacle[] = [
  ...survey.buildings.map((b) => obstacle(b.pts, 4.3)),
  ...survey.relations.map((b) => obstacle(b.outer, 6)),
  ...survey.roads.map((r) => obstacle(r.pts, roadWidth(r) / 2 + 1.7, false)),
  ...bridges.map((r) => obstacle(r.pts, 7, false)),
  ...survey.leisure.filter((b) => b.kind !== 'park').map((b) => obstacle(b.pts, 7)),
  ...[survey.lake, survey.canal, ...survey.waters.map((w) => w.pts)].map((r) => obstacle(r, 5.2)),
  ...[
    triangle,
    circle(1334, 621, 21),
    circle(1306, 589, 15),
    bridgeLanding,
    ...gates.map(gateApron),
    ...gates.map(gateApproach),
    rectangle(469, 987, 36, 18),
  ].map((r) => obstacle(r, 2)),
]
const edge = lineClearance(survey.perimeter, true)
export type Plant = { x: number; z: number; r: number; tree: boolean; i: number }
function clear(x: number, z: number, r: number) {
  if (!insidePolygon(x, z, survey.perimeter) || edge(x, z, r + 2)) return false
  return !obstacles.some(({ bounds: b, near, pad, r: poly, solid }) => {
    const d = r + pad
    return (
      x >= b[0] - d &&
      x <= b[2] + d &&
      z >= b[1] - d &&
      z <= b[3] + d &&
      (near(x, z, d) || (solid && insidePolygon(x, z, poly)))
    )
  })
}
export function plant(k: Kit) {
  const items: Plant[] = []
  // The southwest photograph shows the service gate in the shade of camphors.
  // Reserve its inner verge before random sampling, never the swing/plaza itself.
  const [sx, sz] = gatePoint(gateById.southwestGate1!, 13, -12)
  if (clear(sx, sz, 6.6)) items.push({ x: sx, z: sz, r: 6.6, tree: true, i: 103 })
  let s = 1956
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const [count, tree] of [
    [104, true],
    [210, false],
  ] as const) {
    const quota = count - items.filter((p) => p.tree === tree).length
    let placed = 0
    for (let i = 0; placed < quota && i < 100000; i++) {
      const r = tree ? 8.4 + rnd() * 5.8 : 2.8 + rnd() * 1.8
      const x = 162 + rnd() * 1635,
        z = 185 + rnd() * 1310
      // Give avenues and the lake precinct first choice; leave real open lawns open.
      if (tree && placed < 15 && !(x > 350 && x < 830 && z > 760 && z < 1020)) continue
      if (tree && placed < 48 && z < 520) continue
      if (!clear(x, z, r) || items.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 2)) continue
      items.push({ x, z, r, tree, i: placed++ })
    }
  }
  k.layer = 1
  for (const { x, z, r, tree, i } of items) {
    k.owner = ''
    const h = tree ? r * 2.4 : 1 + r * 0.8,
      c = tree
        ? i % 8 === 0
          ? '#BDA753'
          : ['#758E64', '#6E8966', '#82996C', '#4F7359', '#89986B'][i % 5]
        : '#82936D'
    if (tree) {
      k.cyl(x, z, 0.95, 1.55, h * 0.72, 1.55, '#867764', 'oct')
      k.cyl(x, z, 0.95, 1.65, 3.3, 1.65, '#CDC9B5', 'oct')
    }
    k.stamp(
      'leaf',
      x,
      z,
      tree ? 2 + h * 0.87 : 0.93 + r * 0.53,
      r * 1.72,
      r * (tree ? 2 : 1.1),
      r * 1.64,
      c,
      hash(i) * 3,
    )
    if (tree) {
      const a = hash(i * 13) * 6.28,
        dx = Math.cos(a) * r,
        dz = Math.sin(a) * r
      k.stamp('leaf', x + dx * 0.4, z + dz * 0.4, 2 + h * 0.73, r * 1.1, r * 1.25, r * 1.03, c, a)
      if (i % 8 !== 0)
        k.stamp('leaf', x - dx * 0.39, z - dz * 0.39, 2 + h * 0.69, r * 0.98, r * 1.1, r * 0.98, c)
    }
  }
  k.layer = 0
  // Separate post-generation audit: do not use the number of rejected samples.
  const collisions = items.filter(
    (p, i) =>
      !clear(p.x, p.z, p.r) ||
      items.slice(i + 1).some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r + 2),
  ).length
  return {
    trees: items.filter((p) => p.tree).length,
    shrubs: items.filter((p) => !p.tree).length,
    collisions,
    items,
  }
}

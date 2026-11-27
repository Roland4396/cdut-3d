// Independent survey checks: envelope vs neighbours (not just centre vs centre),
// plus the set-out, linked records, and unique non-empty folio drawings.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const load = (name) => server.ssrLoadModule('/src/components/visual/cdut-' + name + '.ts')
  const { gates, gateApron, gateApproach, gatePoint, bridgeLanding, roofPlan } = await load('gates')
  const { survey, buildingOwner } = await load('layout')
  const { footprintsIntersect } = await load('clearance')
  const { byId, venues } = await load('guide')
  const { plates } = await load('artwork')
  assert.deepEqual(
    gates.map((g) => [...g.point, g.bearing]),
    [
      [178, 1084, 256],
      [374, 789, 315],
      [1522, 205, 23],
      [872, 601, 270],
      [1422, 1196, 166],
      [556, 590, 315],
      [375, 1316, 225],
    ],
  )
  const neighbours = [
    ...survey.buildings.filter((b) => buildingOwner(b) !== 'westGate').map((b) => b.pts),
    ...survey.relations.map((b) => b.outer),
  ]
  const collisions = gates.flatMap((g) =>
    neighbours
      .filter((r) => [gateApron(g), gateApproach(g)].some((poly) => footprintsIntersect(r, poly)))
      .map(() => g.id),
  )
  assert.deepEqual(collisions, [])
  assert.ok(!neighbours.some((r) => footprintsIntersect(r, bridgeLanding)))
  // Keep the road open above each median booth. A future "portal" spanning
  // these three entrances would contradict every exterior elevation.
  for (const g of gates.slice(0, 3))
    assert.ok(
      !g.parts.some((p) => p.kind === 'box' && p.y > 3.5 && Math.abs(p.u) < p.w / 2 && p.w > 8),
      g.id,
    )
  const west = gates[0]
  assert.deepEqual(
    west.parts
      .filter((p) => p.kind === 'box' && p.c === '#c9beb0')
      .map((p) => gatePoint(west, p.u, p.v).map(Math.round)),
    [
      [175, 1072],
      [181, 1096],
    ],
  )
  // Everything the renderer places must actually fit our planting exclusion.
  for (const g of gates)
    for (const p of g.parts) {
      const uv =
        p.kind === 'box'
          ? [[Math.abs(p.u) + p.w / 2, Math.abs(p.v) + p.d / 2]]
          : p.kind === 'face'
            ? p.pts.map((v) => [v[0], v[2]])
            : p.kind === 'bar'
              ? [p.a, p.b].map((v) => [v[0], v[2]])
              : [[Math.abs(p.u) + p.w / 2, p.v]]
      assert.ok(
        uv.every(([u, v]) => Math.abs(u) <= g.width / 2 && Math.abs(v) <= g.depth / 2),
        g.id,
      )
    }
  for (const g of gates) {
    assert.ok(roofPlan(g).length >= 2, g.id)
    if (byId[g.id]) {
      assert.equal(byId[g.id].group, 0)
      assert.deepEqual(byId[g.id].point, g.point)
    }
  }
  const figures = venues.map((v) => plates(v.id))
  assert.equal(new Set(figures.map((p) => JSON.stringify(p.faces))).size, 34)
  assert.ok(
    figures.every((p) => p.faces.length > 1 && p.viewBox.split(' ').every((x) => Number.isFinite(+x))),
  )
  console.log(
    JSON.stringify({
      gates: gates.length,
      landmarkGates: gates.filter((g) => byId[g.id]).length,
      buildingCollisions: collisions.length,
      uniquePlates: figures.length,
    }),
  )
} finally {
  await server.close()
}

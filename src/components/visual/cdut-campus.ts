import { Kit, scaleRing } from './cdut-zone-kit'
import { survey, buildingOwner, roadWidth, ringLawn, rad, at, type Ring } from './cdut-layout'
import { regular, ridged } from './cdut-mass-plan'
import { west, heritage } from './cdut-zones-west'
import { east } from './cdut-zones-east'
import { canalZone } from './cdut-zones-canal'
import { sport } from './cdut-venues'
import { buildGates } from './cdut-gate-model'
import { plant } from './cdut-planting'
export function buildCampus() {
  const k = new Kit(),
    r = survey.perimeter
  // Cut specimen: a dark bed, ochre seam, pale strata and an inlaid turf surface.
  k.layer = 2
  k.solid(r, -31, -26, '#514D41')
  k.solid(r, -26, -23, '#B59461')
  k.solid(r, -23, -11, '#BAA993')
  k.solid(r, -11, -9, '#D9C4A0')
  k.solid(r, -9, -3, '#B8A688')
  k.walls(r, -3, 1, '#9B987A')
  k.layer = 3
  k.cap(r, 1, '#AEBF99')
  // Turf panels follow the inside edge of the two surveyed concentric streets.
  const outer = survey.roads.find((r) => r.id === 263178804)!.pts,
    ring = survey.roads.find((r) => r.id === 506338671)!.pts
  const arboretum: Ring = [...outer.slice(46), ...ring.slice(42, 51).reverse(), [1486.7, 235]]
  k.cap(scaleRing(arboretum, [1297, 336], 0.977), 1.33, '#94AE81')
  const garden: Ring = [
    ...outer.slice(39, 47),
    [1411.7, 448.2],
    ...survey.roads.find((r) => r.id === 1221583680)!.pts,
  ]
  k.cap(scaleRing(garden, [1511, 349], 0.97), 1.35, '#A2B889')
  k.layer = 4
  for (const b of survey.buildings.filter((b) => buildingOwner(b) !== 'westGate'))
    k.cap(scaleRing(b.pts, [b.cx, b.cy], 1.065), 1.7, '#C7C3B0')
  k.layer = 3
  for (const p of survey.leisure.filter((p) => p.kind === 'park' && p.cx > 1000 && p.cy > 200))
    k.cap(p.pts, 1.85, '#A5B68F')
  k.layer = 5
  for (const w of survey.waters.filter((w) => w.id !== 1257157026)) k.cap(w.pts, 2.4, '#678B7C', [], 6)
  k.layer = 3
  k.owner = 'ringLawn'
  k.cap(ringLawn, 2.0, '#92AD77')
  k.layer = 4
  for (const r of survey.roads) {
    k.owner = ''
    if (r.bridge) continue
    const w = roadWidth(r)
    k.strip(r.pts, 2.22, w + 2, r.kind === 'footway' ? '#CEC8B7' : '#D4CCB8')
    k.strip(r.pts, 2.54, w, r.kind === 'footway' ? '#CDC3AB' : '#ADAFA2')
  }
  k.layer = 0
  for (const b of survey.buildings) {
    k.owner = buildingOwner(b)
    if (
      ['westGate', 'sklgp', 'lingnan'].includes(k.owner) ||
      [41232839, 931890625, 583129766, 1300524454, 1300524456, 1343625842].includes(b.id)
    )
      continue
    if (k.owner === 'soviet') {
      heritage(k, b)
      continue
    }
    if (k.owner === 'dongfengCanal') {
      k.solid(b.pts, 2, 15, '#C86D48', '#8F5944', [], 1, 6)
      ridged(k, b.cx, b.cy, b.w, b.d, rad(b.deg), 15, 5, b.id % 4 ? '#626560' : '#557F86')
      continue
    }
    regular(k, b)
  }
  buildGates(k)
  west(k)
  canalZone(k)
  east(k)
  sport(k)
  const planting = plant(k)
  k.finish()
  return { k, planting }
}

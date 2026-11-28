// Museum-Grade $499 LEGO Architecture Collector's Edition MOC Generator for CDUT.
// Builds discrete stacked 3D LEGO bricks, solid masonry corners, vertical museum glass
// fissures, pitched LEGO slope roofs, sparkling translucent 1x1 water tiles with arch
// footbridges, authentic sports ovals/courts, iconic micro-sculptures (West Gate +
// bright-green LEGO Dinosaur, Ruxu Pagoda, Lingnan Pavilion, East Library rotunda),
// varied LEGO botanical trees & flower studs, and a double-stepped glossy black
// collector's base with a 35°-tilted high-contrast printed nameplate tile.
import * as T from 'three'
import { compactMaterialGroups } from './cdut-world-batch'
import {
  survey,
  museum,
  bridges,
  rel,
  at,
  rad,
  rectangle,
  triangle,
  ringLawn,
  type P,
  type Ring,
} from './cdut-layout'
import { byId } from './cdut-guide'
import { gateById, gatePoint, angle as gateAngle } from './cdut-gates'
import { insidePolygon } from './cdut-clearance'
import { V, color, hash, scaleRing, type Kit } from './cdut-zone-kit'
import { stadiumOval } from './cdut-venues'
import type { SurfaceSampler, SurfaceHit } from './cdut-surface-sampler'
import type { Plant } from './cdut-planting'
import type { WorldHandle } from './cdut-world-shared'

// Authentic LEGO ABS plastic palette (linearized via THREE.Color)
const LEGO = {
  darkRed: color('#9C281E'),
  red: color('#C91A09'),
  terracotta: color('#B84A2C'),
  medNougat: color('#D09168'),
  tan: color('#E4CD9E'),
  lightTan: color('#EDE0C4'),
  darkTan: color('#C2B28A'),
  warmYellow: color('#E8BE48'),
  brightGold: color('#F4C834'),
  white: color('#F2F3F2'),
  warmWhite: color('#E7E5DC'),
  lightGrey: color('#B0B5B8'),
  darkGrey: color('#63676B'),
  slateRoof: color('#535B63'),
  sandBlue: color('#607A9E'),
  medBlue: color('#3B82C4'),
  transDarkBlue: color('#1C4A6B'),
  transBlueLit: color('#2A6082'),
  waterDeep: color('#0B70B8'),
  waterMid: color('#1494E8'),
  waterLight: color('#36BDF8'),
  waterSparkle: color('#7EDBFF'),
  waterBed: color('#083858'),
  emeraldRoof: color('#1B6B4F'),
  darkGreen: color('#184632'),
  classicGreen: color('#237841'),
  brightGreen: color('#4B9F4A'),
  limeGreen: color('#7AC74F'),
  turfA: color('#247B42'),
  turfB: color('#2E914B'),
  turfC: color('#4EA34A'),
  trackRed: color('#A63928'),
  trackDark: color('#8C2D20'),
  courtBlue: color('#2F7BBF'),
  courtTeal: color('#24876C'),
  courtOrange: color('#DE742B'),
  courtApron: color('#C95B34'),
  roadDark: color('#595E63'),
  roadLight: color('#6B7076'),
  plazaLight: color('#C4C7C9'),
  plazaTan: color('#D8CEB8'),
  brown: color('#582A12'),
  darkBrown: color('#4A2816'),
  black: color('#13161B'),
  blackRim: color('#1E232B'),
  flowerYellow: color('#F4D03F'),
  flowerPink: color('#F48FB1'),
  flowerRed: color('#DC2B35'),
  flowerWhite: color('#F7F8F5'),
  flowerOrange: color('#FA9732'),
}

const ARCH_PALETTE = [
  LEGO.darkRed,
  LEGO.terracotta,
  LEGO.medNougat,
  LEGO.tan,
  LEGO.lightTan,
  LEGO.darkTan,
  LEGO.warmYellow,
  LEGO.white,
  LEGO.warmWhite,
  LEGO.lightGrey,
  LEGO.darkGrey,
  LEGO.sandBlue,
  LEGO.brown,
]

interface BrickSpec {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  col: T.Color
  owner: number
  rotY?: number
  lit?: boolean
}

interface StudSpec {
  x: number
  y: number
  z: number
  r: number
  h: number
  col: T.Color
  owner: number
}

interface SlopeSpec {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  rotY: number
  col: T.Color
  owner: number
}

interface GridCell {
  valid: boolean
  gx: number
  gz: number
  sx: number
  sz: number
  noise: number
  hit: SurfaceHit | null
  kind: 'empty' | 'water' | 'arch' | 'road' | 'plaza' | 'turf' | 'track' | 'soccer' | 'court'
  owner: number
  courses: number
  height: number
  slope: number
  dx: number
  dz: number
  museumPart: number // -1 = none, 0..5 = rock pavilion, 6 = glass cleft, 7 = east gallery
  courtColor?: T.Color
  soccerStripe?: number
  flowerZone?: boolean
}

interface BBox {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

function ringBBox(r: Ring, pad = 0): BBox {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of r) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad }
}

function inBBox(x: number, z: number, b: BBox) {
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ
}

/** Watertight unit LEGO 1x1 roof slope wedge descending toward local +Z. */
function createSlopeGeometry(): T.BufferGeometry {
  // High back wall at z=-0.5 (y=-0.5..+0.5), flat top strip z=-0.5..-0.24,
  // sloped plane down to front lip at z=+0.5 (y=-0.22), base y=-0.5.
  const zTop = -0.24
  const yLip = -0.22
  const pos: number[] = []
  const uv: number[] = []

  const quad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d)
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1)
  }

  // Bottom face (-Y)
  quad([-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5])
  // Back wall (-Z)
  quad([0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5])
  // Front vertical lip (+Z)
  quad([-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, yLip, 0.5], [-0.5, yLip, 0.5])
  // Flat narrow top crest (+Y)
  quad([-0.5, 0.5, zTop], [0.5, 0.5, zTop], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5])
  // Main diagonal slope (+Y/+Z)
  quad([-0.5, yLip, 0.5], [0.5, yLip, 0.5], [0.5, 0.5, zTop], [-0.5, 0.5, zTop])

  // Right side (+X) — split pentagon into bottom rect + upper quad
  quad([0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, yLip, -0.5], [0.5, yLip, 0.5])
  quad([0.5, yLip, 0.5], [0.5, yLip, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, zTop])

  // Left side (-X)
  quad([-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, yLip, 0.5], [-0.5, yLip, -0.5])
  quad([-0.5, yLip, -0.5], [-0.5, yLip, 0.5], [-0.5, 0.5, zTop], [-0.5, 0.5, -0.5])

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}

/** Match sampled building color to authentic LEGO ABS plastic tones by landmark identity. */
function nearestLegoArchColor(
  r: number,
  g: number,
  b: number,
  owner: number,
  ids: Record<string, number>,
): T.Color {
  if (owner === ids.museum) return LEGO.tan
  if (owner === ids.soviet) return LEGO.darkRed
  if (owner === ids.waterLib) return LEGO.warmWhite
  if (owner === ids.eastLib) return LEGO.lightTan
  if (owner === ids.sixthTeach) return LEGO.warmYellow
  if (owner === ids.camphorDorm) return LEGO.warmYellow
  if (owner === ids.ginkgoDorm) return LEGO.medNougat
  if (owner === ids.furongDorm) return LEGO.medNougat
  if (owner === ids.ninthTeach) return LEGO.medNougat
  if (owner === ids.sklgp) return LEGO.darkBrown
  if (owner === ids.media) return LEGO.darkGrey
  if (owner === ids.artsDrum) return LEGO.warmWhite
  if (owner === ids.adminWings) return LEGO.lightTan
  if (owner === ids.dongfengCanal) return LEGO.terracotta

  // Boost saturation slightly before matching generic campus buildings to crisp LEGO plastic
  const luma = r * 0.299 + g * 0.587 + b * 0.114
  const sr = Math.min(1, Math.max(0, luma + (r - luma) * 1.42))
  const sg = Math.min(1, Math.max(0, luma + (g - luma) * 1.42))
  const sb = Math.min(1, Math.max(0, luma + (b - luma) * 1.42))
  let best = LEGO.lightTan
  let bestDist = Infinity
  for (const c of ARCH_PALETTE) {
    const dr = c.r - sr
    const dg = c.g - sg
    const db = c.b - sb
    const d = dr * dr * 1.15 + dg * dg + db * db * 0.9
    if (d < bestDist) {
      bestDist = d
      best = c
    }
  }
  return best
}

export function buildLegoWorld(
  k: Kit,
  sampler: SurfaceSampler,
  plants: Plant[],
  depth: T.MeshDepthMaterial,
): WorldHandle {
  const group = new T.Group()
  group.name = 'lego-world'
  const textures: T.Texture[] = []

  // Resolve exact owner indices from cdut-guide (never hardcode!)
  const ID = {
    museum: byId.museum?.index ?? 1,
    yanLake: byId.yanLake?.index ?? 2,
    waterLib: byId.waterLib?.index ?? 3,
    westGate: byId.westGate?.index ?? 4,
    lingnan: byId.lingnan?.index ?? 5,
    dongfengCanal: byId.dongfengCanal?.index ?? 6,
    eastLib: byId.eastLib?.index ?? 7,
    eastFirstTeach: byId.eastFirstTeach?.index ?? 8,
    soviet: byId.soviet?.index ?? 9,
    sixthTeach: byId.sixthTeach?.index ?? 10,
    adminWings: byId.adminWings?.index ?? 11,
    ninthTeach: byId.ninthTeach?.index ?? 12,
    sklgp: byId.sklgp?.index ?? 13,
    artsDrum: byId.artsDrum?.index ?? 14,
    media: byId.media?.index ?? 15,
    business: byId.business?.index ?? 16,
    ecology: byId.ecology?.index ?? 17,
    eastLawn: byId.eastLawn?.index ?? 18,
    westTrack: byId.westTrack?.index ?? 19,
    camphorTrack: byId.camphorTrack?.index ?? 20,
    ginkgoCourts: byId.ginkgoCourts?.index ?? 21,
    ringLawn: byId.ringLawn?.index ?? 22,
    camphorDorm: byId.camphorDorm?.index ?? 23,
    gongtongDorm: byId.gongtongDorm?.index ?? 24,
    songlinDorm: byId.songlinDorm?.index ?? 25,
    ginkgoDorm: byId.ginkgoDorm?.index ?? 26,
    furongDorm: byId.furongDorm?.index ?? 27,
    banyanDorm: byId.banyanDorm?.index ?? 28,
    southDorm: byId.southDorm?.index ?? 29,
    northDorm: byId.northDorm?.index ?? 30,
  }

  // LEGO modular geometry constants (~128 x 102 stud museum-grade collector baseplate)
  const PITCH = 0.118
  const BRICK_W = PITCH * 0.94 // Crisp 3D ABS gap between neighboring bricks
  const PLATE_H = 0.032
  const COURSE_H = 0.078
  const STUD_R = PITCH * 0.31
  const STUD_H = 0.025

  // Vertical Y stack — plinth top sits strictly at -0.006, water cleanly above it!
  const PLINTH_TOP_Y = -0.006
  const BASE_TOP_Y = 0.012
  const WATER_BED_Y = 0.014
  const WATER_TILE_Y = 0.031 // spans 0.017..0.045 (well above plinth -0.006, recessed below turf/roads!)
  const ROAD_TOP_Y = 0.058
  const TURF_TOP_Y = 0.056
  const SPORT_TOP_Y = 0.064

  const bricks: BrickSpec[] = []
  const studs: StudSpec[] = []
  const slopes: SlopeSpec[] = []
  const tiles: BrickSpec[] = [] // Smooth glossy ABS tiles (roads, plazas, sports, black rim, parapet trim)
  const waterTiles: BrickSpec[] = [] // Glossy translucent-look cyan/azure water tiles

  // =========================================================================
  // 1. Precompute Spatial Regions (Water, Museum, Sports, Parks, Sculptures)
  // =========================================================================
  const lakeBox = ringBBox(survey.lake, 2)
  const canalBox = ringBBox(survey.canal, 2)
  const islandBox = ringBBox(survey.island, 2)
  const museumPool = survey.waters.find((w) => w.id === 1257157026)
  const museumPoolBox = museumPool ? ringBBox(museumPool.pts, 2) : null
  const otherWaters = survey.waters
    .filter((w) => w.id !== 1257157026)
    .map((w) => ({ pts: w.pts, box: ringBBox(w.pts, 2) }))

  const museumRocks = museum.map((r, idx) => ({
    idx,
    outer: r.outer,
    box: ringBBox(r.outer, 2),
  }))
  const museumCleft = rel(17922124)
  const museumCleftBox = ringBBox(museumCleft.outer, 2)

  // Stadium running tracks & soccer pitches from survey.leisure
  interface TrackDef {
    west: boolean
    owner: number
    cx: number
    cy: number
    w: number
    d: number
    a: number
    cos: number
    sin: number
    outerOval: Ring
    outerBox: BBox
    innerOval: Ring
    pitchRect: Ring
    pitchW: number
    pitchD: number
  }
  const tracks: TrackDef[] = []
  interface CourtDef {
    owner: number
    apron: Ring
    apronBox: BBox
    subCourts: {
      cx: number
      cy: number
      w: number
      d: number
      a: number
      cos: number
      sin: number
      rect: Ring
      box: BBox
      col: T.Color
      sport: string
    }[]
  }
  const courts: CourtDef[] = []

  for (const e of survey.leisure) {
    if (e.id === 1252702042 || e.id === 1252702044) {
      const west = e.cx < 800
      const a = rad(e.deg)
      const outerOval = stadiumOval(e.cx, e.cy, e.w + 9, e.d + 9, a)
      const innerOval = stadiumOval(e.cx, e.cy, e.w - 6, e.d - 6, a)
      const pitchW = west ? 106 : 101
      const pitchD = 61
      const pitchRect = rectangle(e.cx, e.cy, pitchW, pitchD, a)
      tracks.push({
        west,
        owner: west ? ID.westTrack : ID.camphorTrack,
        cx: e.cx,
        cy: e.cy,
        w: e.w,
        d: e.d,
        a,
        cos: Math.cos(-a),
        sin: Math.sin(-a),
        outerOval,
        outerBox: ringBBox(outerOval, 2),
        innerOval,
        pitchRect,
        pitchW,
        pitchD,
      })
      continue
    }
    if (e.kind !== 'pitch' || e.sport === 'soccer') continue
    const owner = e.cx > 1380 ? ID.songlinDorm : e.cy > 1240 ? ID.ginkgoCourts : 0
    const a = rad(e.deg)
    const courtCol =
      e.sport === 'tennis'
        ? LEGO.courtTeal
        : e.sport === 'volleyball' || e.sport === 'futsal'
          ? LEGO.courtOrange
          : LEGO.courtBlue
    const subCourts: CourtDef['subCourts'] = []
    if ([273001821, 273001822, 276950829].includes(e.id)) {
      const n = e.id === 273001821 ? 3 : 2
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < 2; j++) {
          const [pcx, pcy] = at(
            e.cx,
            e.cy,
            a,
            ((i + 0.5 - n / 2) * e.w * 0.9) / n,
            (j - 0.5) * e.d * 0.41,
          )
          const sw = (e.w * 0.82) / n
          const sd = e.d * 0.36
          const rect = rectangle(pcx, pcy, sw, sd, a)
          subCourts.push({
            cx: pcx,
            cy: pcy,
            w: sw,
            d: sd,
            a,
            cos: Math.cos(-a),
            sin: Math.sin(-a),
            rect,
            box: ringBBox(rect, 1),
            col: courtCol,
            sport: e.sport,
          })
        }
      }
    } else {
      const sw = e.w * 0.9
      const sd = e.d * 0.9
      const rect = rectangle(e.cx, e.cy, sw, sd, a)
      subCourts.push({
        cx: e.cx,
        cy: e.cy,
        w: sw,
        d: sd,
        a,
        cos: Math.cos(-a),
        sin: Math.sin(-a),
        rect,
        box: ringBBox(rect, 1),
        col: courtCol,
        sport: e.sport,
      })
    }
    courts.push({
      owner,
      apron: e.pts,
      apronBox: ringBBox(e.pts, 2),
      subCourts,
    })
  }

  // Park / flowerbed polygons
  const flowerPolys = [
    triangle,
    ringLawn,
    ...survey.leisure.filter((p) => p.kind === 'park').map((p) => p.pts),
  ].map((pts) => ({ pts, box: ringBBox(pts, 2) }))

  // West Gate exclusion box so bespoke LEGO West Gate + Dinosaur sculpture reads clean
  const westGate = gateById.westGate!
  const wgAngle = gateAngle(westGate)
  const wgCos = Math.cos(-wgAngle)
  const wgSin = Math.sin(-wgAngle)
  const inWestGateClear = (sx: number, sz: number) => {
    const dx = sx - westGate.point[0]
    const dz = sz - westGate.point[1]
    const lu = dx * wgCos - dz * wgSin
    const lv = dx * wgSin + dz * wgCos
    return Math.abs(lu) < 46 && lv > -24 && lv < 16
  }

  // Check if a survey point is underneath a canal or lake bridge span (keep water flowing!)
  const isSurveyWater = (sx: number, sz: number): boolean => {
    if (inBBox(sx, sz, islandBox) && insidePolygon(sx, sz, survey.island)) return false
    if (inBBox(sx, sz, lakeBox) && insidePolygon(sx, sz, survey.lake)) return true
    if (inBBox(sx, sz, canalBox)) {
      if (
        insidePolygon(sx, sz, survey.canal) ||
        insidePolygon(sx + 3.2, sz, survey.canal) ||
        insidePolygon(sx - 3.2, sz, survey.canal)
      ) {
        return true
      }
    }
    if (museumPoolBox && inBBox(sx, sz, museumPoolBox) && insidePolygon(sx, sz, museumPool!.pts))
      return true
    for (const w of otherWaters) {
      if (inBBox(sx, sz, w.box) && insidePolygon(sx, sz, w.pts)) return true
    }
    return false
  }

  // =========================================================================
  // 2. Sample Entire Campus Into a Structured 2D Stud Grid
  // =========================================================================
  const xMin = -7.45
  const xMax = 7.55
  const zMin = -6.0
  const zMax = 5.95
  const nx = Math.floor((xMax - xMin) / PITCH) + 1
  const nz = Math.floor((zMax - zMin) / PITCH) + 1
  const grid: GridCell[] = new Array(nx * nz)

  const cellIdx = (ix: number, iz: number) => ix + iz * nx
  const getCell = (ix: number, iz: number): GridCell | null =>
    ix >= 0 && ix < nx && iz >= 0 && iz < nz ? grid[ix + iz * nx] : null

  for (let iz = 0; iz < nz; iz++) {
    const gz = zMin + iz * PITCH
    const sz = gz * 115 + 840
    for (let ix = 0; ix < nx; ix++) {
      const gx = xMin + ix * PITCH
      const sx = gx * 115 + 980
      const noise = hash(ix * 13.71 + iz * 29.37)

      const cell: GridCell = {
        valid: false,
        gx,
        gz,
        sx,
        sz,
        noise,
        hit: null,
        kind: 'empty',
        owner: 0,
        courses: 0,
        height: 0,
        slope: 0,
        dx: 0,
        dz: 0,
        museumPart: -1,
      }
      grid[cellIdx(ix, iz)] = cell

      if (!insidePolygon(sx, sz, survey.perimeter)) continue
      const hit = sampler.sample(gx, gz)
      if (!hit) continue

      cell.valid = true
      cell.hit = hit
      cell.owner = hit.owner
      cell.height = hit.height
      cell.dx = hit.dx
      cell.dz = hit.dz
      cell.slope = Math.hypot(hit.dx, hit.dz)

      // Bespoke micro-sculpture zones take precedence over coarse voxel blobs
      const nearRuxu = Math.hypot(sx - 609, sz - 928) < 14
      const nearLingnan = Math.hypot(sx - 1305.7, sz - 588.5) < 15.5
      const nearYouth = Math.hypot(sx - 346, sz - 1025) < 8
      const nearWestGate = inWestGateClear(sx, sz)

      // 1) WATER first (including water directly underneath canal & lake footbridges!)
      //    Keep Water Library (owner === waterLib) perched OVER Yan Lake!
      const isWaterLibBuilding = hit.layer === 0 && hit.owner === ID.waterLib && hit.height > 0.1
      if (!isWaterLibBuilding && (hit.layer === 5 || hit.kind === 6 || isSurveyWater(sx, sz))) {
        cell.kind = 'water'
        cell.owner =
          museumPoolBox && inBBox(sx, sz, museumPoolBox) && insidePolygon(sx, sz, museumPool!.pts)
            ? ID.museum
            : inBBox(sx, sz, lakeBox) && insidePolygon(sx, sz, survey.lake)
              ? ID.yanLake
              : ID.dongfengCanal
        continue
      }

      // Clear bespoke pavilion / gate / youth sculpture sites down to plaza/turf base
      if (nearRuxu) {
        cell.kind = 'turf'
        cell.owner = ID.yanLake
        cell.flowerZone = true
        continue
      }
      if (nearLingnan) {
        cell.kind = 'plaza'
        cell.owner = ID.lingnan
        continue
      }
      if (nearYouth) {
        cell.kind = 'turf'
        cell.owner = ID.eastLawn
        cell.flowerZone = true
        continue
      }
      if (nearWestGate && hit.layer === 0) {
        cell.kind = 'plaza'
        cell.owner = ID.westGate
        continue
      }

      // 2) ARCHITECTURE (layer === 0 and clearly above ground grade)
      if (hit.layer === 0 && hit.height > 0.056) {
        // Clip East Library dome cap slightly so our bespoke LEGO glass rotunda dome seats seamlessly
        let effHeight = hit.height
        if (hit.owner === ID.eastLib && Math.hypot(sx - 1424, sz - 719) < 16) {
          effHeight = Math.min(effHeight, 90 / 115)
        }
        cell.kind = 'arch'
        cell.height = effHeight
        const totalH = Math.max(COURSE_H, effHeight - BASE_TOP_Y)
        cell.courses = Math.max(1, Math.min(18, Math.round(totalH / COURSE_H)))

        // Tag Natural History Museum sub-components
        if (hit.owner === ID.museum) {
          if (inBBox(sx, sz, museumCleftBox) && insidePolygon(sx, sz, museumCleft.outer)) {
            cell.museumPart = 6 // Central dark glass canyon
          } else {
            for (const rk of museumRocks) {
              if (inBBox(sx, sz, rk.box) && insidePolygon(sx, sz, rk.outer)) {
                cell.museumPart = rk.idx
                break
              }
            }
            if (cell.museumPart === -1 && sx > 778 && sx < 808 && sz > 450 && sz < 518) {
              cell.museumPart = 7 // Cantilevered east glazed gallery
            }
          }
        }
        continue
      }

      // 3) SPORTS COMPLEXES (tracks, soccer pitches, basketball/tennis/volleyball courts)
      let matchedSport = false
      for (const tr of tracks) {
        if (!inBBox(sx, sz, tr.outerBox)) continue
        if (!insidePolygon(sx, sz, tr.outerOval)) continue
        cell.owner = tr.owner
        if (insidePolygon(sx, sz, tr.pitchRect)) {
          cell.kind = 'soccer'
          const dx = sx - tr.cx
          const dz = sz - tr.cy
          const lu = dx * tr.cos - dz * tr.sin
          const stripe = Math.floor(((lu + tr.pitchW * 0.5) / tr.pitchW) * 10)
          cell.soccerStripe = stripe & 1
        } else if (insidePolygon(sx, sz, tr.innerOval)) {
          cell.kind = 'soccer'
          cell.soccerStripe = 0
        } else {
          cell.kind = 'track'
        }
        matchedSport = true
        break
      }
      if (matchedSport) continue

      for (const ct of courts) {
        if (!inBBox(sx, sz, ct.apronBox)) continue
        if (!insidePolygon(sx, sz, ct.apron)) continue
        cell.kind = 'court'
        cell.owner = ct.owner || hit.owner
        cell.courtColor = LEGO.courtApron
        for (const sc of ct.subCourts) {
          if (inBBox(sx, sz, sc.box) && insidePolygon(sx, sz, sc.rect)) {
            cell.courtColor = sc.col
            break
          }
        }
        matchedSport = true
        break
      }
      if (matchedSport) continue

      // Qiuzhen Square circular plaza around Lingnan Pavilion
      if (Math.hypot(sx - 1334, sz - 621) < 20) {
        cell.kind = 'plaza'
        cell.owner = ID.lingnan
        continue
      }

      // 4) ROADS & PLAZAS
      if (hit.layer === 4) {
        const isRoad = hit.r + hit.g + hit.b < 2.18
        cell.kind = isRoad ? 'road' : 'plaza'
        continue
      }

      // 5) TURF & PARKS
      cell.kind = 'turf'
      for (const fp of flowerPolys) {
        if (inBBox(sx, sz, fp.box) && insidePolygon(sx, sz, fp.pts)) {
          cell.flowerZone = true
          break
        }
      }
    }
  }

  // =========================================================================
  // 3. Emit Ground, Water, Sports & Architectural Bricks (Neighbor-Aware!)
  // =========================================================================
  let roofStuds = 0
  let groundStuds = 0

  const museumRockShades = [
    LEGO.tan,
    LEGO.lightTan,
    LEGO.tan,
    LEGO.lightTan,
    LEGO.tan,
    LEGO.darkTan,
  ]

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const cell = grid[cellIdx(ix, iz)]
      if (!cell.valid) continue
      const { gx, gz, noise, owner } = cell

      // --- A) SPARKLING TRANSLUCENT WATER TILES ---
      if (cell.kind === 'water') {
        // Deep-teal recessed LEGO baseplate under every water tile
        bricks.push({
          x: gx,
          y: WATER_BED_Y,
          z: gz,
          sx: PITCH * 0.99,
          sy: 0.012,
          sz: PITCH * 0.99,
          col: LEGO.waterBed,
          owner,
        })
        // Check if shoreline water tile (shallower bright cyan edge!)
        const isShore =
          getCell(ix + 1, iz)?.kind !== 'water' ||
          getCell(ix - 1, iz)?.kind !== 'water' ||
          getCell(ix, iz + 1)?.kind !== 'water' ||
          getCell(ix, iz - 1)?.kind !== 'water'
        let wCol = LEGO.waterMid
        if (isShore) {
          wCol = noise > 0.35 ? LEGO.waterLight : LEGO.waterMid
        } else if (noise > 0.88) {
          wCol = LEGO.waterSparkle
        } else if (noise > 0.45) {
          wCol = LEGO.waterMid
        } else {
          wCol = LEGO.waterDeep
        }
        waterTiles.push({
          x: gx,
          y: WATER_TILE_Y,
          z: gz,
          sx: PITCH * 0.92,
          sy: 0.028,
          sz: PITCH * 0.92,
          col: wCol,
          owner,
        })
        continue
      }

      // --- B) ROADS & PLAZAS (Smooth studless LEGO tiles) ---
      if (cell.kind === 'road' || cell.kind === 'plaza') {
        const isLingnanRing =
          owner === ID.lingnan && Math.abs(Math.hypot(cell.sx - 1334, cell.sz - 621) - 13) < 2.6
        const tCol =
          cell.kind === 'road'
            ? noise > 0.55
              ? LEGO.roadDark
              : LEGO.roadLight
            : isLingnanRing
              ? LEGO.plazaTan
              : LEGO.plazaLight
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (ROAD_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.93,
          sy: ROAD_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.93,
          col: tCol,
          owner,
        })
        continue
      }

      // --- C) AUTHENTIC LEGO SPORTS COMPLEXES (Tracks, Soccer, Basketball/Tennis) ---
      if (cell.kind === 'track') {
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (SPORT_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.93,
          sy: SPORT_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.93,
          col: (ix + iz) % 2 === 0 ? LEGO.trackRed : LEGO.trackDark,
          owner,
        })
        // Crisp white running lane tick studs along track edge
        const nearInner =
          getCell(ix + 1, iz)?.kind === 'soccer' ||
          getCell(ix - 1, iz)?.kind === 'soccer' ||
          getCell(ix, iz + 1)?.kind === 'soccer' ||
          getCell(ix, iz - 1)?.kind === 'soccer'
        if (nearInner && (ix + iz) % 2 === 0) {
          studs.push({
            x: gx,
            y: SPORT_TOP_Y + STUD_H * 0.36,
            z: gz,
            r: STUD_R * 0.72,
            h: STUD_H * 0.72,
            col: LEGO.white,
            owner,
          })
        }
        continue
      }

      if (cell.kind === 'soccer') {
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (SPORT_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.935,
          sy: SPORT_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.935,
          col: cell.soccerStripe ? LEGO.brightGreen : LEGO.limeGreen,
          owner,
        })
        continue
      }

      if (cell.kind === 'court') {
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (SPORT_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.93,
          sy: SPORT_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.93,
          col: cell.courtColor ?? LEGO.courtBlue,
          owner,
        })
        continue
      }

      // --- D) TURF & PARKS (Classic studded green LEGO baseplate + flowers) ---
      if (cell.kind === 'turf') {
        const nearWater =
          getCell(ix + 1, iz)?.kind === 'water' ||
          getCell(ix - 1, iz)?.kind === 'water' ||
          getCell(ix, iz + 1)?.kind === 'water' ||
          getCell(ix, iz - 1)?.kind === 'water'
        if (nearWater) {
          // Crisp LEGO stone embankment curb along Yan Lake & Dongfeng Canal
          bricks.push({
            x: gx,
            y: BASE_TOP_Y + (TURF_TOP_Y - BASE_TOP_Y) * 0.52,
            z: gz,
            sx: BRICK_W,
            sy: TURF_TOP_Y - BASE_TOP_Y + 0.004,
            sz: BRICK_W,
            col: noise > 0.5 ? LEGO.plazaTan : LEGO.lightGrey,
            owner,
          })
          studs.push({
            x: gx,
            y: TURF_TOP_Y + 0.004 + STUD_H * 0.42,
            z: gz,
            r: STUD_R * 0.88,
            h: STUD_H * 0.84,
            col: LEGO.plazaTan,
            owner,
          })
          groundStuds++
          continue
        }
        const grassCol = noise < 0.38 ? LEGO.turfA : noise < 0.8 ? LEGO.turfB : LEGO.turfC
        bricks.push({
          x: gx,
          y: BASE_TOP_Y + (TURF_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: BRICK_W,
          sy: TURF_TOP_Y - BASE_TOP_Y,
          sz: BRICK_W,
          col: grassCol,
          owner,
        })
        // Occasional tiny colorful 1x1 LEGO flower studs in park flowerbeds!
        const isFlower = cell.flowerZone && noise > 0.86
        const flowerPalette = [
          LEGO.flowerYellow,
          LEGO.flowerPink,
          LEGO.flowerRed,
          LEGO.flowerWhite,
          LEGO.flowerOrange,
        ]
        const studCol = isFlower
          ? flowerPalette[Math.floor(hash(ix * 31 + iz * 17) * flowerPalette.length)]
          : grassCol
        studs.push({
          x: gx,
          y: TURF_TOP_Y + STUD_H * 0.48,
          z: gz,
          r: isFlower ? STUD_R * 0.98 : STUD_R * 0.93,
          h: isFlower ? STUD_H * 1.15 : STUD_H * 0.92,
          col: studCol,
          owner,
        })
        groundStuds++
        continue
      }

      // --- E) AUTHENTIC MULTI-PART LEGO ARCHITECTURE BUILDINGS ---
      if (cell.kind === 'arch' && cell.hit) {
        const hit = cell.hit
        const courses = cell.courses
        const nE = getCell(ix + 1, iz)
        const nW = getCell(ix - 1, iz)
        const nS = getCell(ix, iz + 1)
        const nN = getCell(ix, iz - 1)

        const isArchAt = (nb: GridCell | null, minCourse: number) =>
          nb !== null && nb.kind === 'arch' && nb.courses >= minCourse

        // Perimeter & corner checks at building mid-body height
        const midC = Math.max(1, Math.min(courses, 2))
        const openE = !isArchAt(nE, midC)
        const openW = !isArchAt(nW, midC)
        const openS = !isArchAt(nS, midC)
        const openN = !isArchAt(nN, midC)
        const isExterior = openE || openW || openS || openN
        const isCorner = (openE || openW) && (openS || openN)

        // Check roof edge for crisp parapet/cornice trim
        const roofOpenE = !isArchAt(nE, courses)
        const roofOpenW = !isArchAt(nW, courses)
        const roofOpenS = !isArchAt(nS, courses)
        const roofOpenN = !isArchAt(nN, courses)
        const isRoofEdge = roofOpenE || roofOpenW || roofOpenS || roofOpenN

        // === SPECIAL 1: CHENGDU NATURAL HISTORY MUSEUM (6 Angular Granite Rock Pavilions!) ===
        if (owner === ID.museum) {
          // Central Glass Canyon or Cantilevered Glazed East Gallery
          if (cell.museumPart === 6 || cell.museumPart === 7) {
            const isGallery = cell.museumPart === 7
            const startCourse = isGallery ? Math.max(0, Math.min(courses - 2, 4)) : 0
            for (let c = startCourse; c < courses; c++) {
              const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
              const isFrame = c === startCourse || c === courses - 1 || (ix + iz) % 3 === 0
              const lit = !isFrame && hash(ix * 19 + iz * 37 + c * 7) > 0.35
              bricks.push({
                x: gx,
                y: cy,
                z: gz,
                sx: PITCH * (isFrame ? 0.94 : 0.88),
                sy: COURSE_H * 0.92,
                sz: PITCH * (isFrame ? 0.94 : 0.88),
                col: isFrame ? LEGO.lightGrey : lit ? LEGO.transBlueLit : LEGO.transDarkBlue,
                owner,
                lit,
              })
            }
            const topY = BASE_TOP_Y + courses * COURSE_H
            bricks.push({
              x: gx,
              y: topY + PLATE_H * 0.38,
              z: gz,
              sx: PITCH * 0.92,
              sy: PLATE_H * 0.72,
              sz: PITCH * 0.92,
              col: LEGO.lightGrey,
              owner,
            })
            continue
          }

          // The 6 Interlocking Angular Granite Rock Pavilions (NO horizontal zebra stripes!)
          const baseRockCol =
            cell.museumPart >= 0 ? museumRockShades[cell.museumPart % museumRockShades.length] : LEGO.tan
          // Fine stepped rock height: solid stacked brick courses + fine PLATE_H crown tiers!
          const wallTop = Math.max(BASE_TOP_Y + COURSE_H, cell.height - PLATE_H * 2.1)
          const rockCourses = Math.max(1, Math.min(16, Math.floor((wallTop - BASE_TOP_Y) / COURSE_H)))
          // Vertical dark-trans-blue glass fissure slits on select non-corner perimeter columns!
          const isVerticalFissure =
            isExterior &&
            !isCorner &&
            rockCourses >= 5 &&
            (ix * 5 + iz * 3 + Math.max(0, cell.museumPart)) % 6 === 0

          for (let c = 0; c < rockCourses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isFissureCourse = isVerticalFissure && c >= 1 && c <= rockCourses - 2
            const isStrata = !isFissureCourse && c > 0 && c % 4 === 0
            const lit = isFissureCourse && hash(ix * 23 + iz * 11 + c * 5) > 0.32
            bricks.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isFissureCourse ? 0.86 : 0.945),
              sy: COURSE_H * 0.92,
              sz: PITCH * (isFissureCourse ? 0.86 : 0.945),
              col: isFissureCourse
                ? lit
                  ? LEGO.transBlueLit
                  : LEGO.transDarkBlue
                : isStrata
                  ? LEGO.darkTan
                  : baseRockCol,
              owner,
              lit,
            })
          }

          // Stepped slanted roof-tier plates & LEGO slope wedges capturing angular rock crowns!
          let curY = BASE_TOP_Y + rockCourses * COURSE_H
          const remain = Math.max(0, cell.height - curY)
          const crownPlates = Math.max(1, Math.min(5, Math.round(remain / PLATE_H)))
          for (let p = 0; p < crownPlates; p++) {
            const isTopPlate = p === crownPlates - 1
            const plateCol = isTopPlate ? LEGO.lightTan : p % 2 === 0 ? baseRockCol : LEGO.darkTan
            if (isTopPlate && cell.slope > 0.24) {
              slopes.push({
                x: gx,
                y: curY + PLATE_H * 0.72,
                z: gz,
                sx: PITCH * 0.93,
                sy: PLATE_H * 1.44,
                sz: PITCH * 0.93,
                rotY: Math.atan2(-cell.dx, -cell.dz),
                col: plateCol,
                owner,
              })
              curY += PLATE_H * 1.44
            } else {
              bricks.push({
                x: gx,
                y: curY + PLATE_H * 0.5,
                z: gz,
                sx: PITCH * 0.935,
                sy: PLATE_H * 0.92,
                sz: PITCH * 0.935,
                col: plateCol,
                owner,
              })
              curY += PLATE_H
            }
          }
          if (cell.slope <= 0.24) {
            studs.push({
              x: gx,
              y: curY + STUD_H * 0.48,
              z: gz,
              r: STUD_R,
              h: STUD_H,
              col: LEGO.lightTan,
              owner,
            })
            roofStuds++
          }
          continue
        }

        // === SPECIAL 2: SOVIET HERITAGE HALLS (Dark Red Brick + Cream Cornice + Pitched Slope Roofs!) ===
        if (owner === ID.soviet) {
          const eaveY = 40 / 115 // 0.348
          const hasPitchedRoof = cell.height > eaveY + 0.015
          const wallTopY = hasPitchedRoof ? eaveY : cell.height
          const wallCourses = Math.max(2, Math.round((wallTopY - BASE_TOP_Y) / COURSE_H))

          for (let c = 0; c < wallCourses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isPlinth = c === 0
            const isCornice = c === wallCourses - 1
            // Recessed checkerboard window bays ONLY on non-corner mid-wall facade bricks
            const isWindowBay =
              !isPlinth &&
              !isCornice &&
              isExterior &&
              !isCorner &&
              (ix + iz) % 2 === 0
            const lit = isWindowBay && hash(ix * 41 + iz * 17 + c * 13) > 0.36
            const bCol = isPlinth
              ? LEGO.darkTan
              : isCornice
                ? LEGO.lightTan
                : isWindowBay
                  ? lit
                    ? LEGO.transBlueLit
                    : LEGO.transDarkBlue
                  : c % 2 === 0
                    ? LEGO.darkRed
                    : LEGO.terracotta
            bricks.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isWindowBay ? 0.87 : isCornice ? 0.97 : 0.945),
              sy: COURSE_H * 0.91,
              sz: PITCH * (isWindowBay ? 0.87 : isCornice ? 0.97 : 0.945),
              col: bCol,
              owner,
              lit,
            })
          }

          let curY = BASE_TOP_Y + wallCourses * COURSE_H
          if (hasPitchedRoof) {
            // Stepped pitched LEGO Slate-Grey / Dark-Red slope roof!
            const roofRise = Math.max(PLATE_H, cell.height - curY)
            const steps = Math.max(1, Math.min(4, Math.round(roofRise / PLATE_H)))
            const roofBaseCol = cell.sx > 650 ? LEGO.slateRoof : LEGO.darkRed
            for (let s = 0; s < steps; s++) {
              const isTopStep = s === steps - 1
              if (isTopStep && cell.slope > 0.14) {
                slopes.push({
                  x: gx,
                  y: curY + PLATE_H * 0.68,
                  z: gz,
                  sx: PITCH * 0.94,
                  sy: PLATE_H * 1.36,
                  sz: PITCH * 0.94,
                  rotY: Math.atan2(-cell.dx, -cell.dz),
                  col: roofBaseCol,
                  owner,
                })
                curY += PLATE_H * 1.36
              } else {
                bricks.push({
                  x: gx,
                  y: curY + PLATE_H * 0.5,
                  z: gz,
                  sx: PITCH * 0.94,
                  sy: PLATE_H * 0.92,
                  sz: PITCH * 0.94,
                  col: roofBaseCol,
                  owner,
                })
                curY += PLATE_H
              }
            }
            if (cell.slope <= 0.14) {
              // Crisp cream/grey ridge cap tile along roof peak (on k.instanceMaterial for uBuild & clay!)
              bricks.push({
                x: gx,
                y: curY + PLATE_H * 0.35,
                z: gz,
                sx: PITCH * 0.88,
                sy: PLATE_H * 0.65,
                sz: PITCH * 0.88,
                col: LEGO.lightTan,
                owner,
              })
            }
          } else {
            // Flat-roofed Heritage Hall (核工楼): crisp grey cornice cap + real 3D roof studs!
            if (isRoofEdge) {
              bricks.push({
                x: gx,
                y: curY + PLATE_H * 0.42,
                z: gz,
                sx: PITCH * 0.95,
                sy: PLATE_H * 0.85,
                sz: PITCH * 0.95,
                col: LEGO.darkGrey,
                owner,
              })
              curY += PLATE_H * 0.85
            }
            studs.push({
              x: gx,
              y: curY + STUD_H * 0.48,
              z: gz,
              r: STUD_R,
              h: STUD_H,
              col: isRoofEdge ? LEGO.darkGrey : LEGO.slateRoof,
              owner,
            })
            roofStuds++
          }
          continue
        }

        // === SPECIAL 3: STANDARD & MODERN ARCHITECTURAL BUILDINGS ===
        // Solid vertical masonry corners + rhythmic recessed window bays + crisp roof parapet!
        const bCol = nearestLegoArchColor(hit.r, hit.g, hit.b, owner, ID)
        const isWestBleacher = owner === ID.westTrack && cell.height < 0.24
        const isSlopedDome =
          cell.slope > 0.18 &&
          ((owner === ID.westTrack && !isWestBleacher) ||
            owner === ID.artsDrum ||
            owner === ID.dongfengCanal)
        const isDorm =
          owner === ID.camphorDorm ||
          owner === ID.gongtongDorm ||
          owner === ID.songlinDorm ||
          owner === ID.ginkgoDorm ||
          owner === ID.furongDorm ||
          owner === ID.banyanDorm ||
          owner === ID.southDorm ||
          owner === ID.northDorm

        // Distinct architectural roof & cornice palette per landmark
        let roofCol = LEGO.lightGrey
        let trimCol = LEGO.warmWhite
        if (owner === ID.eastLib) {
          roofCol = LEGO.brown
          trimCol = LEGO.lightTan
        } else if (owner === ID.waterLib) {
          roofCol = LEGO.lightGrey
          trimCol = LEGO.white
        } else if (owner === ID.westTrack) {
          roofCol = isWestBleacher
            ? [LEGO.medBlue, LEGO.warmYellow, LEGO.courtTeal, LEGO.white][(ix + iz) % 4]
            : LEGO.sandBlue
          trimCol = LEGO.white
        } else if (owner === ID.dongfengCanal) {
          roofCol = LEGO.slateRoof
          trimCol = LEGO.tan
        } else if (owner === ID.sixthTeach) {
          roofCol = LEGO.darkTan
          trimCol = LEGO.warmWhite
        } else if (owner === ID.sklgp) {
          roofCol = LEGO.warmWhite
          trimCol = LEGO.white
        } else if (isDorm) {
          roofCol = LEGO.darkTan
          trimCol = LEGO.lightTan
        } else {
          roofCol = bCol.clone().multiplyScalar(0.86)
          trimCol = LEGO.lightTan
        }

        // Detect Water Library overhanging stilt base (keeps ground open-feel near lake)
        const isWaterLib = owner === ID.waterLib

        for (let c = 0; c < courses; c++) {
          const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
          const isGround = c === 0
          const isTop = c === courses - 1

          // Rhythmic architectural window bays: NEVER on corners, NEVER on top/bottom!
          // Water Library & East Library have sleeker ribbon glazing with crisp vertical stone piers.
          let isWindowBay = false
          if (
            courses >= 3 &&
            !isGround &&
            !isTop &&
            isExterior &&
            !isCorner &&
            !isSlopedDome &&
            !isWestBleacher
          ) {
            if (owner === ID.waterLib || owner === ID.eastLib) {
              isWindowBay = c % 2 === 1 && (ix + iz) % 3 !== 0
            } else {
              // Checkerboard / bay-mullion pattern: keeps strong vertical masonry columns between windows!
              isWindowBay = c % 2 === 1 && (ix + iz) % 2 === 0
            }
          }

          const lit = isWindowBay && hash(ix * 31 + iz * 19 + c * 11) > 0.35

          let col = bCol
          let scale = 0.945
          if (isWaterLib && isGround) {
            col = LEGO.white
            scale = isCorner ? 0.85 : 0.72 // Stilted white pier colonnade over Yan Lake!
          } else if (isWestBleacher && isTop) {
            col = roofCol
            scale = 0.95
          } else if (isWindowBay) {
            col = lit ? LEGO.transBlueLit : LEGO.transDarkBlue
            scale = 0.865
          } else if (isTop) {
            col = isRoofEdge ? trimCol : roofCol
            scale = isRoofEdge ? 0.96 : 0.94
          } else if (isGround && courses >= 4) {
            col = owner === ID.sklgp ? LEGO.darkBrown : LEGO.darkTan
          }

          bricks.push({
            x: gx,
            y: cy,
            z: gz,
            sx: PITCH * scale,
            sy: COURSE_H * 0.915,
            sz: PITCH * scale,
            col,
            owner,
            lit,
          })
        }

        const topY = BASE_TOP_Y + courses * COURSE_H
        if (isSlopedDome) {
          // Stepped domed / pitched LEGO roof slope cap (West Gym, Arts Drum, Canal Warehouses)
          slopes.push({
            x: gx,
            y: topY + PLATE_H * 0.65,
            z: gz,
            sx: PITCH * 0.93,
            sy: PLATE_H * 1.3,
            sz: PITCH * 0.93,
            rotY: Math.atan2(-cell.dx, -cell.dz),
            col: roofCol,
            owner,
          })
        } else if (isRoofEdge) {
          // Crisp contrasting LEGO Architecture cornice plate + authentic roof stud (alternating smooth parapet tiles!)
          bricks.push({
            x: gx,
            y: topY + PLATE_H * 0.42,
            z: gz,
            sx: PITCH * 0.95,
            sy: PLATE_H * 0.84,
            sz: PITCH * 0.95,
            col: trimCol,
            owner,
          })
          // Keep rich tactile LEGO studs along cornice caps (skip ~35% on corners for smooth 1x1 corner parapet tile look!)
          if (!isCorner || (ix + iz) % 2 === 0) {
            studs.push({
              x: gx,
              y: topY + PLATE_H * 0.84 + STUD_H * 0.48,
              z: gz,
              r: STUD_R * 0.94,
              h: STUD_H * 0.94,
              col: trimCol,
              owner,
            })
            roofStuds++
          }
        } else {
          // Interior flat roof: real 3D cylindrical LEGO studs + occasional dark-blue dorm solar panels!
          const isSolar = isDorm && (ix + iz) % 4 === 0 && noise > 0.45
          if (isSolar) {
            bricks.push({
              x: gx,
              y: topY + PLATE_H * 0.45,
              z: gz,
              sx: PITCH * 0.82,
              sy: PLATE_H * 0.78,
              sz: PITCH * 0.82,
              col: LEGO.transDarkBlue,
              owner,
            })
          } else {
            studs.push({
              x: gx,
              y: topY + STUD_H * 0.5,
              z: gz,
              r: STUD_R,
              h: STUD_H,
              col: roofCol,
              owner,
            })
            roofStuds++
          }
        }
      }
    }
  }

  // =========================================================================
  // 4. Crisp White Sports Line Studs, Soccer Goals & Basketball Hoops
  // =========================================================================
  for (const tr of tracks) {
    // Crisp white 1x1 touchline studs around soccer pitch perimeter & halfway line
    const halfW = tr.pitchW * 0.48
    const halfD = tr.pitchD * 0.48
    const pushTrackStud = (u: number, v: number) => {
      const [sx, sz] = at(tr.cx, tr.cy, tr.a, u, v)
      const wp = V([sx, 0, sz])
      studs.push({
        x: wp.x,
        y: SPORT_TOP_Y + STUD_H * 0.36,
        z: wp.z,
        r: STUD_R * 0.62,
        h: STUD_H * 0.72,
        col: LEGO.white,
        owner: tr.owner,
      })
    }
    for (let i = -4; i <= 4; i++) {
      pushTrackStud((i / 4) * halfW, -halfD)
      pushTrackStud((i / 4) * halfW, halfD)
    }
    for (let j = -2; j <= 2; j++) {
      pushTrackStud(-halfW, (j / 2) * halfD)
      pushTrackStud(halfW, (j / 2) * halfD)
      pushTrackStud(0, (j / 2) * halfD)
    }
    // Tiny white LEGO soccer goals at both ends!
    for (const side of [-1, 1]) {
      const [gx0, gz0] = at(tr.cx, tr.cy, tr.a, side * (halfW + 1), 0)
      const gp = V([gx0, 0, gz0])
      // Crossbar
      bricks.push({
        x: gp.x,
        y: SPORT_TOP_Y + 0.055,
        z: gp.z,
        sx: 0.022,
        sy: 0.018,
        sz: 0.11,
        col: LEGO.white,
        owner: tr.owner,
        rotY: -tr.a,
      })
      for (const post of [-0.048, 0.048]) {
        const [px, pz] = at(tr.cx, tr.cy, tr.a, side * (halfW + 1), post * 115)
        const pp = V([px, 0, pz])
        bricks.push({
          x: pp.x,
          y: SPORT_TOP_Y + 0.028,
          z: pp.z,
          sx: 0.02,
          sy: 0.056,
          sz: 0.02,
          col: LEGO.white,
          owner: tr.owner,
          rotY: -tr.a,
        })
      }
    }
  }

  // Crisp white court center-line studs & mini basketball hoops
  for (const ct of courts) {
    for (const sc of ct.subCourts) {
      const wp = V([sc.cx, 0, sc.cy])
      // Center white stud marking center court
      studs.push({
        x: wp.x,
        y: SPORT_TOP_Y + STUD_H * 0.34,
        z: wp.z,
        r: STUD_R * 0.58,
        h: STUD_H * 0.68,
        col: LEGO.white,
        owner: ct.owner,
      })
      if (sc.sport === 'basketball' && Math.max(sc.w, sc.d) > 22) {
        const horiz = sc.w >= sc.d
        const halfSpan = (horiz ? sc.w : sc.d) * 0.44
        for (const end of [-1, 1]) {
          const [hx, hz] = at(
            sc.cx,
            sc.cy,
            sc.a,
            horiz ? end * halfSpan : 0,
            horiz ? 0 : end * halfSpan,
          )
          const hp = V([hx, 0, hz])
          bricks.push({
            x: hp.x,
            y: SPORT_TOP_Y + 0.032,
            z: hp.z,
            sx: 0.018,
            sy: 0.064,
            sz: 0.018,
            col: LEGO.white,
            owner: ct.owner,
            rotY: -sc.a,
          })
          bricks.push({
            x: hp.x,
            y: SPORT_TOP_Y + 0.064,
            z: hp.z,
            sx: horiz ? 0.014 : 0.045,
            sy: 0.028,
            sz: horiz ? 0.045 : 0.014,
            col: LEGO.courtOrange,
            owner: ct.owner,
            rotY: -sc.a,
          })
        }
      }
    }
  }

  // =========================================================================
  // 5. Crisp White/Tan Stepped LEGO Arch Footbridges (Canal & Yan Lake!)
  // =========================================================================
  function addLegoArchBridge(
    aPt: P,
    bPt: P,
    widthWorld: number,
    archHeight: number,
    owner: number,
    signatureFins = false,
  ) {
    const aW = V([aPt[0], 0, aPt[1]])
    const bW = V([bPt[0], 0, bPt[1]])
    const dx = bW.x - aW.x
    const dz = bW.z - aW.z
    const len = Math.hypot(dx, dz) + 0.08
    const dir = Math.atan2(dz, dx)
    const rotY = -dir
    const steps = Math.max(7, Math.min(13, Math.round(len / 0.068)))
    const segLen = len / steps
    const deckBaseY = TURF_TOP_Y + 0.008

    // Tan masonry abutment piers at both bridge ends
    for (const end of [0, 1]) {
      const ex = aW.x + dx * end
      const ez = aW.z + dz * end
      for (const side of [-1, 1]) {
        const px = ex - Math.sin(dir) * side * (widthWorld * 0.52)
        const pz = ez + Math.cos(dir) * side * (widthWorld * 0.52)
        bricks.push({
          x: px,
          y: BASE_TOP_Y + 0.056,
          z: pz,
          sx: 0.052,
          sy: 0.112,
          sz: 0.052,
          col: LEGO.tan,
          owner,
          rotY,
        })
        studs.push({
          x: px,
          y: BASE_TOP_Y + 0.112 + STUD_H * 0.42,
          z: pz,
          r: STUD_R * 0.55,
          h: STUD_H * 0.84,
          col: LEGO.brightGold,
          owner,
        })
      }
    }

    // Stepped arched deck plates + tiny white brick railings
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      const lift = Math.sin(t * Math.PI) * archHeight
      const y = deckBaseY + lift
      const cx = aW.x + dx * t
      const cz = aW.z + dz * t
      // Smooth warm-white/tan stepped deck tile
      bricks.push({
        x: cx,
        y,
        z: cz,
        sx: segLen * 1.06,
        sy: PLATE_H * 0.85,
        sz: widthWorld,
        col: i % 2 === 0 ? LEGO.warmWhite : LEGO.lightTan,
        owner,
        rotY,
      })
      // Subtle arch support belly brick near abutments
      if (t < 0.24 || t > 0.76) {
        bricks.push({
          x: cx,
          y: BASE_TOP_Y + (y - BASE_TOP_Y) * 0.5,
          z: cz,
          sx: segLen * 0.9,
          sy: Math.max(0.02, y - BASE_TOP_Y),
          sz: widthWorld * 0.86,
          col: LEGO.lightGrey,
          owner,
          rotY,
        })
      }
      // Tiny white LEGO brick railings & posts on both sides
      for (const side of [-1, 1]) {
        const rx = cx - Math.sin(dir) * side * (widthWorld * 0.46)
        const rz = cz + Math.cos(dir) * side * (widthWorld * 0.46)
        // Top continuous white handrail brick
        bricks.push({
          x: rx,
          y: y + PLATE_H * 1.25,
          z: rz,
          sx: segLen * 1.04,
          sy: 0.016,
          sz: 0.018,
          col: LEGO.white,
          owner,
          rotY,
        })
        // Baluster posts (dense white vertical fins on signature Dongfeng Canal bridge!)
        if (signatureFins || i % 2 === 0) {
          bricks.push({
            x: rx,
            y: y + PLATE_H * 0.72,
            z: rz,
            sx: signatureFins ? 0.022 : 0.018,
            sy: PLATE_H * 1.05,
            sz: 0.018,
            col: LEGO.white,
            owner,
            rotY,
          })
        }
      }
    }
  }

  // All 4 Dongfeng Canal Bridges from cdut-layout.ts
  for (const br of bridges) {
    const aPt = br.pts[0]
    const bPt = br.pts[br.pts.length - 1]
    const isSignature = br.id === 271976591
    const isFoot = br.id === -1
    addLegoArchBridge(
      aPt,
      bPt,
      isSignature ? 0.145 : isFoot ? 0.088 : 0.115,
      isSignature ? 0.068 : 0.056,
      ID.dongfengCanal,
      isSignature,
    )
  }

  // Two iconic Yan Lake Island Bridges connecting Ruxu Pavilion Island to the shore
  addLegoArchBridge([610, 935], [610, 964], 0.082, 0.042, ID.yanLake, false)
  addLegoArchBridge([616, 919], [649, 892], 0.078, 0.064, ID.yanLake, false)

  // =========================================================================
  // 6. Bespoke Iconic LEGO Micro-Sculptures!
  // =========================================================================

  // --- 6A) WEST GATE PORTAL + CHARMING BRIGHT-GREEN LEGO DINOSAUR TOPIARY ---
  {
    const o = ID.westGate
    const rotY = -wgAngle
    const wgWorld = (u: number, v: number) => {
      const [sx, sz] = gatePoint(westGate, u, v)
      return V([sx, 0, sz])
    }
    const pushWgBrick = (
      u: number,
      v: number,
      yBase: number,
      w: number,
      h: number,
      d: number,
      col: T.Color,
      lit = false,
    ) => {
      const p = wgWorld(u, v)
      bricks.push({ x: p.x, y: yBase + h * 0.5, z: p.z, sx: w, sy: h, sz: d, col, owner: o, rotY, lit })
    }
    const pushWgStud = (u: number, v: number, yBase: number, col: T.Color, scale = 0.85) => {
      const p = wgWorld(u, v)
      studs.push({
        x: p.x,
        y: yBase + STUD_H * 0.45 * scale,
        z: p.z,
        r: STUD_R * scale,
        h: STUD_H * scale,
        col,
        owner: o,
      })
    }

    const baseY = ROAD_TOP_Y
    // Wide stepped stone-tan twin entrance piers + gold inscription bands + flanking wing walls
    for (const s of [-1, 1]) {
      const pu = s * 13.5
      // Dark-grey foundation plinth
      pushWgBrick(pu, 0, baseY, 0.145, 0.048, 0.125, LEGO.darkGrey)
      // Stacked warm Tan & Dark Tan main pier shaft
      pushWgBrick(pu, 0, baseY + 0.048, 0.132, 0.068, 0.112, LEGO.tan)
      pushWgBrick(pu, 0, baseY + 0.116, 0.132, 0.062, 0.112, LEGO.lightTan)
      // Bright Gold nameplate accent band (Chinese / English CDUT signage!)
      pushWgBrick(pu, 4.8, baseY + 0.178, 0.125, 0.026, 0.03, LEGO.brightGold, true)
      pushWgBrick(pu, 0, baseY + 0.178, 0.136, 0.036, 0.116, LEGO.darkTan)
      // Stepped cream cornice cap + 2 top studs
      pushWgBrick(pu, 0, baseY + 0.214, 0.158, 0.026, 0.136, LEGO.warmWhite)
      pushWgStud(pu - 3.2, 0, baseY + 0.24, LEGO.lightTan, 0.72)
      pushWgStud(pu + 3.2, 0, baseY + 0.24, LEGO.lightTan, 0.72)

      // Single-storey flank stone-tan wing walls
      pushWgBrick(s * 30, -1, baseY, 0.24, 0.088, 0.092, LEGO.tan)
      pushWgBrick(s * 30, -1, baseY + 0.088, 0.255, 0.024, 0.104, LEGO.warmWhite)
      pushWgStud(s * 26, -1, baseY + 0.112, LEGO.lightTan, 0.75)
      pushWgStud(s * 34, -1, baseY + 0.112, LEGO.lightTan, 0.75)
    }

    // Central blue-roofed security guard booth
    pushWgBrick(0, -1.5, baseY, 0.068, 0.065, 0.082, LEGO.warmWhite)
    pushWgBrick(0, -1.5, baseY + 0.065, 0.078, 0.022, 0.092, LEGO.medBlue)
    pushWgStud(0, -1.5, baseY + 0.087, LEGO.medBlue, 0.65)

    // Iconic Buff Limestone CDUT School-Name Monolith (with red brush accent stripe, seated inside perimeter!)
    pushWgBrick(18.6, 3.6, baseY, 0.115, 0.026, 0.08, LEGO.brightGreen)
    pushWgBrick(18.6, 3.6, baseY + 0.026, 0.068, 0.125, 0.044, LEGO.lightTan)
    pushWgBrick(18.6, 5.2, baseY + 0.052, 0.022, 0.078, 0.018, LEGO.red)

    // CHARMING BLOCKY BRIGHT-GREEN LEGO DINOSAUR (Mamenchisaurus Topiary!) cleanly inside West Gate Lawn!
    const du = 19.5
    const dv = -14.5
    // Lush green LEGO lawn plinth pedestal under the dinosaur
    pushWgBrick(du, dv, baseY, 0.34, 0.028, 0.16, LEGO.turfB)
    const dY = baseY + 0.028
    // 4 sturdy blocky LEGO legs (front pair + rear pair)
    for (const lu of [-4.8, 4.8]) {
      for (const lv of [-2.4, 2.4]) {
        pushWgBrick(du + lu, dv + lv, dY, 0.044, 0.064, 0.042, LEGO.classicGreen)
      }
    }
    // Chunky stepped blocky bright-green dinosaur torso + vibrant lime dorsal spine studs
    pushWgBrick(du, dv, dY + 0.064, 0.165, 0.076, 0.095, LEGO.brightGreen)
    pushWgBrick(du - 1.2, dv, dY + 0.14, 0.115, 0.032, 0.078, LEGO.limeGreen)
    pushWgStud(du - 3.6, dv, dY + 0.172, LEGO.limeGreen, 0.72)
    pushWgStud(du + 1.4, dv, dY + 0.172, LEGO.limeGreen, 0.72)
    // Proud stepped-up long LEGO sauropod neck (3 ascending blocky green bricks!)
    pushWgBrick(du - 8.8, dv, dY + 0.108, 0.056, 0.064, 0.056, LEGO.brightGreen)
    pushWgBrick(du - 11.5, dv, dY + 0.166, 0.048, 0.068, 0.048, LEGO.limeGreen)
    pushWgBrick(du - 13.6, dv, dY + 0.224, 0.044, 0.056, 0.044, LEGO.brightGreen)
    // Cute blocky LEGO dinosaur head + snout + bright lime crest stud!
    pushWgBrick(du - 16.5, dv, dY + 0.244, 0.088, 0.048, 0.054, LEGO.limeGreen)
    pushWgStud(du - 14.5, dv, dY + 0.292, LEGO.brightGreen, 0.65)
    // Stepped tapering blocky LEGO tail extending behind!
    pushWgBrick(du + 9.2, dv, dY + 0.086, 0.068, 0.052, 0.058, LEGO.brightGreen)
    pushWgBrick(du + 14.2, dv, dY + 0.068, 0.064, 0.038, 0.042, LEGO.classicGreen)
    pushWgBrick(du + 18.8, dv, dY + 0.054, 0.056, 0.028, 0.03, LEGO.limeGreen)
  }

  // --- 6B) YAN LAKE ISLAND: ICONIC RED-AND-GOLD LEGO RUXU PAGODA PAVILION ---
  {
    const p = V([609, 0, 928])
    const o = ID.yanLake
    const baseY = BASE_TOP_Y
    // Stepped stone-tan octagonal/layered island pedestal rising out of Yan Lake
    bricks.push({ x: p.x, y: baseY + 0.028, z: p.z, sx: 0.34, sy: 0.056, sz: 0.34, col: LEGO.lightGrey, owner: o })
    bricks.push({
      x: p.x,
      y: baseY + 0.028,
      z: p.z,
      sx: 0.34,
      sy: 0.056,
      sz: 0.34,
      col: LEGO.lightGrey,
      owner: o,
      rotY: Math.PI / 4,
    })
    bricks.push({ x: p.x, y: baseY + 0.068, z: p.z, sx: 0.26, sy: 0.028, sz: 0.26, col: LEGO.warmWhite, owner: o })

    // 4 crisp LEGO Bright Red corner pillars + dark-red inner pavilion shrine core
    const pillarBase = baseY + 0.082
    const pillarH = 0.115
    for (const dx of [-0.088, 0.088]) {
      for (const dz of [-0.088, 0.088]) {
        bricks.push({
          x: p.x + dx,
          y: pillarBase + pillarH * 0.5,
          z: p.z + dz,
          sx: 0.036,
          sy: pillarH,
          sz: 0.036,
          col: LEGO.red,
          owner: o,
        })
      }
    }
    // Warm-lit lantern core inside pavilion (glows warmly over Yan Lake at twilight!)
    bricks.push({
      x: p.x,
      y: pillarBase + pillarH * 0.48,
      z: p.z,
      sx: 0.09,
      sy: pillarH * 0.72,
      sz: 0.09,
      col: LEGO.brightGold,
      owner: o,
      lit: true,
    })

    // Multi-tiered stepped Red-and-Gold LEGO Pagoda Roof!
    const roofY = pillarBase + pillarH
    const tiers: [number, number, T.Color, number][] = [
      [0.31, 0.03, LEGO.darkRed, 0],
      [0.25, 0.026, LEGO.brightGold, Math.PI / 4],
      [0.22, 0.034, LEGO.darkRed, 0],
      [0.15, 0.032, LEGO.red, Math.PI / 4],
      [0.095, 0.028, LEGO.darkRed, 0],
    ]
    let curY = roofY
    for (const [w, h, col, rotY] of tiers) {
      bricks.push({ x: p.x, y: curY + h * 0.5, z: p.z, sx: w, sy: h, sz: w, col, owner: o, rotY })
      curY += h
    }
    // Upturned gold corner accent studs on lower pagoda eave
    for (const dx of [-0.135, 0.135]) {
      for (const dz of [-0.135, 0.135]) {
        studs.push({
          x: p.x + dx,
          y: roofY + 0.032 + STUD_H * 0.35,
          z: p.z + dz,
          r: STUD_R * 0.52,
          h: STUD_H * 0.7,
          col: LEGO.brightGold,
          owner: o,
        })
      }
    }
    // Gleaming Gold LEGO stud finial crowning Ruxu Pavilion!
    studs.push({
      x: p.x,
      y: curY + STUD_H * 0.85,
      z: p.z,
      r: STUD_R * 0.82,
      h: STUD_H * 1.7,
      col: LEGO.brightGold,
      owner: o,
    })
  }

  // --- 6C) LINGNAN PAVILION (Double-Eave Red & Emerald Glazed Octagonal Pagoda) ---
  {
    const p = V([1305.7, 0, 588.5])
    const o = ID.lingnan
    const baseY = ROAD_TOP_Y
    // White double-stepped circular-octagonal terrace (19.56m motif)
    bricks.push({ x: p.x, y: baseY + 0.022, z: p.z, sx: 0.32, sy: 0.044, sz: 0.32, col: LEGO.warmWhite, owner: o })
    bricks.push({
      x: p.x,
      y: baseY + 0.022,
      z: p.z,
      sx: 0.32,
      sy: 0.044,
      sz: 0.32,
      col: LEGO.warmWhite,
      owner: o,
      rotY: Math.PI / 4,
    })
    // Vermilion pillars
    const pY = baseY + 0.044
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4
      bricks.push({
        x: p.x + Math.cos(ang) * 0.105,
        y: pY + 0.072,
        z: p.z + Math.sin(ang) * 0.105,
        sx: 0.036,
        sy: 0.144,
        sz: 0.036,
        col: LEGO.red,
        owner: o,
      })
    }
    bricks.push({
      x: p.x,
      y: pY + 0.068,
      z: p.z,
      sx: 0.105,
      sy: 0.125,
      sz: 0.105,
      col: LEGO.darkRed,
      owner: o,
      lit: true,
    })
    // Double-eave glazed emerald roof + gold finial
    const eave1 = pY + 0.144
    bricks.push({ x: p.x, y: eave1 + 0.022, z: p.z, sx: 0.32, sy: 0.044, sz: 0.32, col: LEGO.emeraldRoof, owner: o })
    bricks.push({
      x: p.x,
      y: eave1 + 0.022,
      z: p.z,
      sx: 0.32,
      sy: 0.044,
      sz: 0.32,
      col: LEGO.emeraldRoof,
      owner: o,
      rotY: Math.PI / 4,
    })
    // Upper pavilion lantern storey
    bricks.push({ x: p.x, y: eave1 + 0.074, z: p.z, sx: 0.165, sy: 0.064, sz: 0.165, col: LEGO.red, owner: o })
    // Upper emerald glazed roof
    bricks.push({
      x: p.x,
      y: eave1 + 0.124,
      z: p.z,
      sx: 0.24,
      sy: 0.038,
      sz: 0.24,
      col: LEGO.emeraldRoof,
      owner: o,
      rotY: Math.PI / 4,
    })
    bricks.push({ x: p.x, y: eave1 + 0.158, z: p.z, sx: 0.145, sy: 0.034, sz: 0.145, col: LEGO.emeraldRoof, owner: o })
    studs.push({
      x: p.x,
      y: eave1 + 0.175 + STUD_H * 0.8,
      z: p.z,
      r: STUD_R * 0.85,
      h: STUD_H * 1.6,
      col: LEGO.brightGold,
      owner: o,
    })
  }

  // --- 6D) EAST CAMPUS LIBRARY SKYLIGHT ROTUNDA DOME ---
  {
    const p = V([1424, 0, 719])
    const o = ID.eastLib
    const roofY = BASE_TOP_Y + Math.round((90 / 115 - BASE_TOP_Y) / COURSE_H) * COURSE_H
    // Stepped cream stone drum collar + sparkling translucent-blue stepped LEGO dome!
    bricks.push({ x: p.x, y: roofY + 0.022, z: p.z, sx: 0.26, sy: 0.044, sz: 0.26, col: LEGO.lightTan, owner: o })
    bricks.push({
      x: p.x,
      y: roofY + 0.022,
      z: p.z,
      sx: 0.26,
      sy: 0.044,
      sz: 0.26,
      col: LEGO.lightTan,
      owner: o,
      rotY: Math.PI / 4,
    })
    const domeTiers: [number, number, T.Color, number][] = [
      [0.215, 0.038, LEGO.transBlueLit, 0],
      [0.215, 0.038, LEGO.transBlueLit, Math.PI / 4],
      [0.165, 0.036, LEGO.waterLight, 0],
      [0.11, 0.032, LEGO.transBlueLit, Math.PI / 4],
    ]
    let curY = roofY + 0.044
    for (let i = 0; i < domeTiers.length; i++) {
      const [w, h, col, rotY] = domeTiers[i]
      bricks.push({ x: p.x, y: curY + h * 0.5, z: p.z, sx: w, sy: h, sz: w, col, owner: o, rotY, lit: true })
      if (i !== 0) curY += h
    }
    studs.push({
      x: p.x,
      y: curY + STUD_H * 0.65,
      z: p.z,
      r: STUD_R * 0.9,
      h: STUD_H * 1.3,
      col: LEGO.warmWhite,
      owner: o,
    })
  }

  // --- 6E) YOUTH SCULPTURE 《青春》 AT TRIANGLE LAWN ---
  {
    const p = V([346, 0, 1025])
    const o = ID.eastLawn
    bricks.push({ x: p.x, y: TURF_TOP_Y + 0.026, z: p.z, sx: 0.11, sy: 0.052, sz: 0.085, col: LEGO.darkGrey, owner: o })
    for (let i = 0; i < 3; i++) {
      const h = 0.145 - i * 0.024
      bricks.push({
        x: p.x + (i - 1) * 0.026,
        y: TURF_TOP_Y + 0.052 + h * 0.5,
        z: p.z,
        sx: 0.018,
        sy: h,
        sz: 0.018,
        col: LEGO.white,
        owner: o,
      })
    }
  }

  // =========================================================================
  // 7. Varied LEGO Botanical Foliage (Stepped Pines, Wide Leaf-Plate Canopies & Flowers!)
  // =========================================================================
  const flowerCols = [
    LEGO.flowerYellow,
    LEGO.flowerPink,
    LEGO.flowerRed,
    LEGO.flowerWhite,
    LEGO.flowerOrange,
  ]

  for (const pl of plants) {
    const p = V([pl.x, 0, pl.z])
    const baseY = TURF_TOP_Y
    const r = Math.max(0.068, Math.min(0.142, (pl.r / 115) * 1.18))
    const hSeed = hash(pl.i * 19.37 + pl.x * 0.13)

    if (pl.tree) {
      const archetype = pl.i % 7 // 0,1 = Stepped Pine/Cypress; 2,3,4 = Wide Leaf-Plate Cluster; 5,6 = Compact Bonsai
      const isGinkgoGold = pl.i % 9 === 0 && (pl.z > 900 || pl.x < 850)

      if (archetype <= 1) {
        // ARCHETYPE A: Tall slender LEGO Stepped Pine / Cypress Stack
        const th = COURSE_H * 0.95
        bricks.push({
          x: p.x,
          y: baseY + th * 0.5,
          z: p.z,
          sx: PITCH * 0.36,
          sy: th,
          sz: PITCH * 0.36,
          col: LEGO.brown,
          owner: -1,
        })
        const pineTiers: [number, number, T.Color, number][] = [
          [r * 1.68, PLATE_H * 1.25, LEGO.darkGreen, 0],
          [r * 1.38, PLATE_H * 1.25, LEGO.classicGreen, Math.PI / 4],
          [r * 1.05, PLATE_H * 1.25, LEGO.darkGreen, 0],
          [r * 0.72, PLATE_H * 1.2, LEGO.classicGreen, Math.PI / 4],
        ]
        let cy = baseY + th
        for (const [w, h, col, rotY] of pineTiers) {
          bricks.push({ x: p.x, y: cy + h * 0.5, z: p.z, sx: w, sy: h * 0.93, sz: w, col, owner: -1, rotY })
          cy += h
        }
        studs.push({
          x: p.x,
          y: cy + STUD_H * 0.52,
          z: p.z,
          r: STUD_R * 0.72,
          h: STUD_H * 1.05,
          col: LEGO.brightGreen,
          owner: -1,
        })
      } else if (archetype <= 4) {
        // ARCHETYPE B: Wide-Canopy LEGO Leaf-Plate Cluster (Asymmetric Multi-Tone Plates!)
        const th = COURSE_H * 1.42
        bricks.push({
          x: p.x,
          y: baseY + th * 0.5,
          z: p.z,
          sx: PITCH * 0.44,
          sy: th,
          sz: PITCH * 0.44,
          col: LEGO.brown,
          owner: -1,
        })
        const cLow = isGinkgoGold ? LEGO.warmYellow : LEGO.darkGreen
        const cMid = isGinkgoGold ? LEGO.brightGold : LEGO.classicGreen
        const cHi = isGinkgoGold ? LEGO.flowerYellow : hSeed > 0.5 ? LEGO.limeGreen : LEGO.brightGreen
        const a0 = hSeed * Math.PI * 2
        const ox = Math.cos(a0) * r * 0.42
        const oz = Math.sin(a0) * r * 0.42
        const cy = baseY + th
        // Wide lower dark-green leaf plate
        bricks.push({
          x: p.x,
          y: cy + PLATE_H * 0.65,
          z: p.z,
          sx: r * 2.25,
          sy: PLATE_H * 1.22,
          sz: r * 1.95,
          col: cLow,
          owner: -1,
          rotY: a0 * 0.5,
        })
        // Offset mid bright-green lobe plate
        bricks.push({
          x: p.x + ox,
          y: cy + PLATE_H * 1.75,
          z: p.z + oz,
          sx: r * 1.65,
          sy: PLATE_H * 1.2,
          sz: r * 1.55,
          col: cMid,
          owner: -1,
        })
        // Counter-offset sunlit lime crown plate
        bricks.push({
          x: p.x - ox * 0.75,
          y: cy + PLATE_H * 2.45,
          z: p.z - oz * 0.75,
          sx: r * 1.25,
          sy: PLATE_H * 1.15,
          sz: r * 1.25,
          col: cHi,
          owner: -1,
        })
        // Twin offset top studs on leaf plates
        studs.push({
          x: p.x + ox * 0.9,
          y: cy + PLATE_H * 2.38 + STUD_H * 0.45,
          z: p.z + oz * 0.9,
          r: STUD_R * 0.84,
          h: STUD_H * 0.92,
          col: cMid,
          owner: -1,
        })
        studs.push({
          x: p.x - ox * 0.75,
          y: cy + PLATE_H * 3.04 + STUD_H * 0.45,
          z: p.z - oz * 0.75,
          r: STUD_R * 0.84,
          h: STUD_H * 0.92,
          col: cHi,
          owner: -1,
        })
      } else {
        // ARCHETYPE C: Compact Layered Round-Crown Ornamental LEGO Park Tree
        const th = COURSE_H * 1.15
        bricks.push({
          x: p.x,
          y: baseY + th * 0.5,
          z: p.z,
          sx: PITCH * 0.4,
          sy: th,
          sz: PITCH * 0.4,
          col: LEGO.darkBrown,
          owner: -1,
        })
        const cy = baseY + th
        const mainC = isGinkgoGold ? LEGO.brightGold : hSeed > 0.45 ? LEGO.brightGreen : LEGO.classicGreen
        const capC = isGinkgoGold ? LEGO.flowerYellow : LEGO.limeGreen
        bricks.push({
          x: p.x,
          y: cy + PLATE_H * 0.9,
          z: p.z,
          sx: r * 1.82,
          sy: PLATE_H * 1.7,
          sz: r * 1.82,
          col: mainC,
          owner: -1,
        })
        bricks.push({
          x: p.x,
          y: cy + PLATE_H * 2.15,
          z: p.z,
          sx: r * 1.2,
          sy: PLATE_H * 1.15,
          sz: r * 1.2,
          col: capC,
          owner: -1,
          rotY: Math.PI / 4,
        })
        studs.push({
          x: p.x,
          y: cy + PLATE_H * 2.75 + STUD_H * 0.45,
          z: p.z,
          r: STUD_R * 0.86,
          h: STUD_H,
          col: capC,
          owner: -1,
        })
      }
    } else {
      // Shrubs & Colorful 1x1 Round LEGO Flower Studs!
      const bushCol = hSeed < 0.35 ? LEGO.darkGreen : hSeed < 0.72 ? LEGO.classicGreen : LEGO.brightGreen
      bricks.push({
        x: p.x,
        y: baseY + PLATE_H * 0.68,
        z: p.z,
        sx: r * 1.38,
        sy: PLATE_H * 1.28,
        sz: r * 1.38,
        col: bushCol,
        owner: -1,
      })
      const hasFlower = pl.i % 2 === 0
      const topCol = hasFlower ? flowerCols[pl.i % flowerCols.length] : LEGO.limeGreen
      studs.push({
        x: p.x,
        y: baseY + PLATE_H * 1.34 + STUD_H * 0.48,
        z: p.z,
        r: hasFlower ? STUD_R * 0.86 : STUD_R * 0.76,
        h: hasFlower ? STUD_H * 1.05 : STUD_H * 0.88,
        col: topCol,
        owner: -1,
      })
    }
  }

  // =========================================================================
  // 8. Double-Stepped Glossy Black Collector's Baseplate & Beveled Edge Tiles
  // =========================================================================
  function makePlinthTier(scale: number, depthVal: number, bevel: number, yTranslate: number, hex: string, rough: number) {
    const shape = new T.Shape(
      scaleRing(survey.perimeter, [980, 840], scale).map(
        ([x, z]) => new T.Vector2((x - 980) / 115, -(z - 840) / 115),
      ),
    )
    const geo = new T.ExtrudeGeometry(shape, {
      depth: depthVal,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 1.25,
      bevelSegments: 2,
    })
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, yTranslate, 0)
    const mat = new T.MeshStandardMaterial({
      color: color(hex),
      roughness: rough,
      metalness: 0.1,
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // Lower wide collector foot: sits flush on shadow table at y=-0.278..y=-0.154
  makePlinthTier(1.064, 0.104, 0.01, -0.268, '#101318', 0.19)
  // Upper sleek collector deck: y=-0.156..y=-0.006 (strictly below water tiles at +0.017!)
  makePlinthTier(1.036, 0.13, 0.01, -0.146, '#161A22', 0.22)

  // Double-row aligned glossy black LEGO collector border tiles around perimeter
  for (const [ringScale, tileY, tileH, tileW] of [
    [1.022, 0.036, 0.068, PITCH * 0.96],
    [1.046, -0.002, 0.042, PITCH * 0.84],
  ] as const) {
    const rimPts = scaleRing(survey.perimeter, [980, 840], ringScale)
    for (let i = 0; i < rimPts.length; i++) {
      const a = rimPts[i]
      const b = rimPts[(i + 1) % rimPts.length]
      const ax = (a[0] - 980) / 115
      const az = (a[1] - 840) / 115
      const bx = (b[0] - 980) / 115
      const bz = (b[1] - 840) / 115
      const len = Math.hypot(bx - ax, bz - az)
      const dir = Math.atan2(bz - az, bx - ax)
      const steps = Math.max(1, Math.round(len / (PITCH * 1.45)))
      const segLen = len / steps
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps
        tiles.push({
          x: ax + (bx - ax) * t,
          y: tileY,
          z: az + (bz - az) * t,
          sx: segLen * 0.94,
          sy: tileH,
          sz: tileW,
          col: (i + s) % 2 === 0 ? LEGO.black : LEGO.blackRim,
          owner: -1,
          rotY: -dir,
        })
      }
    }
  }

  // =========================================================================
  // 9. Prominently Tilted (35° Upward Toward SE Camera) Printed Collector's Tile
  // =========================================================================
  {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 224
    const ctx = canvas.getContext('2d')!

    // Glossy jet-black LEGO Architecture printed tile finish
    ctx.fillStyle = '#0C0F14'
    ctx.fillRect(0, 0, 1024, 224)

    // Crisp silver-white museum double border frame
    ctx.strokeStyle = '#E8ECF2'
    ctx.lineWidth = 4
    ctx.strokeRect(16, 16, 992, 192)
    ctx.strokeStyle = 'rgba(232, 236, 242, 0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(26, 26, 972, 172)

    // Classic high-contrast white LEGO Architecture typography
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#FFFFFF'
    ctx.font = '700 62px "Inter", "Helvetica Neue", Arial, sans-serif'
    ctx.fillText('CHENGDU UNIV. OF TECH. · 1956', 512, 98, 920)

    // Refined collector's edition sub-caption
    ctx.fillStyle = '#C8D0DC'
    ctx.font = '600 26px "Inter", "Helvetica Neue", Arial, sans-serif'
    ctx.fillText('ARCHITECTURE COLLECTOR EDITION  ·  成都理工大学', 512, 162, 860)

    const nameplateTex = new T.CanvasTexture(canvas)
    nameplateTex.colorSpace = T.SRGBColorSpace
    nameplateTex.anisotropy = 8
    textures.push(nameplateTex)

    // Mounted cleanly on the front-right SE bezel (seg 8-9, clear of bottom center UI dock!)
    const plaqueGroup = new T.Group()
    plaqueGroup.name = 'lego-collector-nameplate'
    const bezelYaw = Math.atan2(1157 - 1245, 1572 - 1243) // -15.0° along front-right SE bezel
    const plaquePos = V([1435, 0, 1236])
    plaqueGroup.position.set(plaquePos.x, PLINTH_TOP_Y - 0.055, plaquePos.z)
    plaqueGroup.rotation.y = -bezelYaw // +X runs left-to-right along bezel, +Z faces SE camera!

    const blackMountMat = new T.MeshStandardMaterial({
      color: color('#111419'),
      roughness: 0.2,
      metalness: 0.12,
    })
    const frontFaceMat = new T.MeshStandardMaterial({
      map: nameplateTex,
      roughness: 0.18,
      metalness: 0.06,
      emissive: color('#FFFFFF'),
      emissiveMap: nameplateTex,
      emissiveIntensity: 0.14, // Stays crisp & legible even in twilight!
    })

    // Sturdy black LEGO collector cradle fused cleanly into the double-stepped plinth down to y=-0.278
    const cradleMesh = new T.Mesh(new T.BoxGeometry(3.14, 0.22, 0.78), blackMountMat)
    cradleMesh.position.set(0, -0.107, -0.26)
    cradleMesh.castShadow = true
    cradleMesh.receiveShadow = true
    plaqueGroup.add(cradleMesh)

    // Printed LEGO tile tilted 35° upward from horizontal toward the SE camera (normal.y=cos 35°, normal.z=sin 35°)
    const tiltFromVertical = -(Math.PI / 2 - (35 * Math.PI) / 180) // -55° around X
    const tileMesh = new T.Mesh(new T.BoxGeometry(2.88, 0.56, 0.085), [
      blackMountMat,
      blackMountMat,
      blackMountMat,
      blackMountMat,
      frontFaceMat, // +Z printed top-facing front surface
      blackMountMat,
    ])
    compactMaterialGroups(tileMesh)
    tileMesh.position.set(0, 0.04, 0.04)
    tileMesh.rotation.x = tiltFromVertical
    tileMesh.castShadow = true
    tileMesh.receiveShadow = true
    plaqueGroup.add(tileMesh)

    // Batch 2 glossy black LEGO corner anchor studs into shared studMesh (0 extra draw calls!)
    const rotY = -bezelYaw
    for (const lx of [-1.46, 1.46]) {
      const lz = -0.24
      studs.push({
        x: plaquePos.x + lx * Math.cos(rotY) + lz * Math.sin(rotY),
        y: PLINTH_TOP_Y - 0.055 + 0.015,
        z: plaquePos.z - lx * Math.sin(rotY) + lz * Math.cos(rotY),
        r: STUD_R * 0.92,
        h: STUD_H * 1.15,
        col: LEGO.blackRim,
        owner: -1,
      })
    }

    group.add(plaqueGroup)
  }

  // =========================================================================
  // 10. Commit Batched InstancedMeshes (Lean ~9 Draw Calls Total!)
  // =========================================================================
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const yAxis = new T.Vector3(0, 1, 0)
  const pos = new T.Vector3()
  const scl = new T.Vector3()

  function makeInstanced(
    geo: T.BufferGeometry,
    count: number,
    castShadow: boolean,
    mat: T.Material,
    useDepth: boolean,
  ) {
    const info = new Float32Array(count * 4)
    geo.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4))
    const mesh = new T.InstancedMesh(geo, mat, count)
    if (useDepth) mesh.customDepthMaterial = depth
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    group.add(mesh)
    return { mesh, info }
  }

  // Batch 1: All matte ABS LEGO bricks (walls, windows, turf, bridges, sculptures, trees)
  const brickGeo = new T.BoxGeometry(1, 1, 1)
  const { mesh: brickMesh, info: brickInfo } = makeInstanced(
    brickGeo,
    bricks.length,
    true,
    k.instanceMaterial,
    true,
  )
  for (let i = 0; i < bricks.length; i++) {
    const b = bricks[i]
    if (b.rotY) q.setFromAxisAngle(yAxis, b.rotY)
    else q.identity()
    brickMesh.setMatrixAt(i, m.compose(pos.set(b.x, b.y, b.z), q, scl.set(b.sx, b.sy, b.sz)))
    brickMesh.setColorAt(i, b.col)
    brickInfo[i * 4] = b.owner
    brickInfo[i * 4 + 1] = b.lit ? 5 : 0 // Warm twilight glow on lit windows & museum fissures!
    brickInfo[i * 4 + 2] = 6 // Preserve authentic LEGO ABS plastic colors
    brickInfo[i * 4 + 3] = hash(i * 1.37)
  }
  brickGeo.attributes.aInfo.needsUpdate = true

  // Batch 2: All real 3D cylindrical LEGO studs (roof, turf, flowers, track lines, finials)
  const studGeo = new T.CylinderGeometry(1, 1, 1, 10)
  const { mesh: studMesh, info: studInfo } = makeInstanced(
    studGeo,
    studs.length,
    false,
    k.instanceMaterial,
    true,
  )
  for (let i = 0; i < studs.length; i++) {
    const s = studs[i]
    studMesh.setMatrixAt(i, m.compose(pos.set(s.x, s.y, s.z), q.identity(), scl.set(s.r, s.h, s.r)))
    studMesh.setColorAt(i, s.col)
    studInfo[i * 4] = s.owner
    studInfo[i * 4 + 1] = 0
    studInfo[i * 4 + 2] = 6
    studInfo[i * 4 + 3] = 0
  }
  studGeo.attributes.aInfo.needsUpdate = true

  // Batch 3: All 3D LEGO roof slope wedges (Museum angular rocks, Soviet pitched roofs, domes)
  if (slopes.length > 0) {
    const slopeGeo = createSlopeGeometry()
    const { mesh: slopeMesh, info: slopeInfo } = makeInstanced(
      slopeGeo,
      slopes.length,
      true,
      k.instanceMaterial,
      true,
    )
    for (let i = 0; i < slopes.length; i++) {
      const s = slopes[i]
      q.setFromAxisAngle(yAxis, s.rotY)
      slopeMesh.setMatrixAt(i, m.compose(pos.set(s.x, s.y, s.z), q, scl.set(s.sx, s.sy, s.sz)))
      slopeMesh.setColorAt(i, s.col)
      slopeInfo[i * 4] = s.owner
      slopeInfo[i * 4 + 1] = 0
      slopeInfo[i * 4 + 2] = 6
      slopeInfo[i * 4 + 3] = 0
    }
    slopeGeo.attributes.aInfo.needsUpdate = true
  }

  // Batch 4: All glossy smooth LEGO tiles (roads, plazas, sports tracks/courts, parapet trim, black rim)
  const tileMat = new T.MeshStandardMaterial({ roughness: 0.16, metalness: 0.06 })
  const tileGeo = new T.BoxGeometry(1, 1, 1)
  const { mesh: tileMesh, info: tileInfo } = makeInstanced(tileGeo, tiles.length, false, tileMat, false)
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i]
    if (t.rotY) q.setFromAxisAngle(yAxis, t.rotY)
    else q.identity()
    tileMesh.setMatrixAt(i, m.compose(pos.set(t.x, t.y, t.z), q, scl.set(t.sx, t.sy, t.sz)))
    tileMesh.setColorAt(i, t.col)
    tileInfo[i * 4] = t.owner
    tileInfo[i * 4 + 1] = 0
    tileInfo[i * 4 + 2] = 6
    tileInfo[i * 4 + 3] = 0
  }
  tileGeo.attributes.aInfo.needsUpdate = true

  // Batch 5: Sparkling glossy translucent-look 1x1 cyan/azure LEGO water tiles
  if (waterTiles.length > 0) {
    const waterMat = new T.MeshStandardMaterial({
      roughness: 0.07,
      metalness: 0.16,
      transparent: true,
      opacity: 0.85,
    })
    const waterGeo = new T.BoxGeometry(1, 1, 1)
    const { mesh: waterMesh, info: waterInfo } = makeInstanced(
      waterGeo,
      waterTiles.length,
      false,
      waterMat,
      false,
    )
    for (let i = 0; i < waterTiles.length; i++) {
      const w = waterTiles[i]
      waterMesh.setMatrixAt(i, m.compose(pos.set(w.x, w.y, w.z), q.identity(), scl.set(w.sx, w.sy, w.sz)))
      waterMesh.setColorAt(i, w.col)
      waterInfo[i * 4] = w.owner
      waterInfo[i * 4 + 1] = 0
      waterInfo[i * 4 + 2] = 6
      waterInfo[i * 4 + 3] = 0
    }
    waterGeo.attributes.aInfo.needsUpdate = true
  }

  return {
    group,
    textures,
    stats: {
      bricks: bricks.length + slopes.length,
      tiles: tiles.length + waterTiles.length,
      studs: studs.length,
      roofStuds,
      groundStuds,
    },
  }
}

// Museum-Grade Iron Man JARVIS / Sci-Fi Tactical Holographic CAD War-Room World for CDUT.
// Features depth-sorted translucent X-ray architecture (zero additive white-out), custom Fresnel
// glass + micro-scanline shader, color-coded CAD hierarchy (Amber-Gold Hero Landmarks, Coral-Orange
// 7 Campus Gates, Electric Cyan Academic/Dorm Blocks, Emerald-Mint Sports Tracks/Courts), Yan Lake
// Marching-Squares bathymetry & animated Dongfeng Canal flow chevrons, 3-tier beveled titanium
// holographic projector pedestal with counter-rotating azimuth dials, shader-faded volumetric LIDAR
// sweep, fiber-optic road streams, and 6 orbiting multi-ring hero telemetry reticles with HUD callouts.
import * as T from 'three'
import { batchHud } from './cdut-hud-batch'
import { compactMaterialGroups } from './cdut-world-batch'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey, at, rad, rectangle, circle, type P, type Ring } from './cdut-layout'
import { byId } from './cdut-guide'
import { gates, gatePoint, gateApron } from './cdut-gates'
import { V, color, type Kit } from './cdut-zone-kit'
import type { WorldHandle } from './cdut-world-shared'

interface DataStream {
  path: T.Vector3[]
  speed: number
  offset: number
}

interface HeroReticle {
  diamond: T.Group
  outerRing: T.Group
  innerRing: T.Group
  pulseRing: T.Mesh
  pulseMat: T.MeshBasicMaterial
  baseY: number
  phase: number
}

interface GatePulse {
  chevrons: T.Mesh
  basePos: T.Vector3
  inward: T.Vector3
  phase: number
}

interface HeroSpec {
  id: string
  code: string
  sub: string
  yOffset: number
  tagSide: 1 | -1
  tagDy: number
}

const HERO_SPECS: readonly HeroSpec[] = [
  { id: 'museum', code: 'SEC-01 // MUSEUM', sub: 'NATURAL HISTORY', yOffset: 44, tagSide: 1, tagDy: 0.16 },
  { id: 'waterLib', code: 'SEC-02 // WATER LIB', sub: 'YAN LAKE CORE', yOffset: 50, tagSide: -1, tagDy: 0.18 },
  { id: 'eastLib', code: 'SEC-03 // EAST LIB', sub: 'DOMED ATRIUM', yOffset: 52, tagSide: 1, tagDy: 0.12 },
  { id: 'lingnan', code: 'SEC-04 // LINGNAN', sub: '1956 PAVILION', yOffset: 48, tagSide: -1, tagDy: 0.26 },
  { id: 'ninthTeach', code: 'SEC-05 // 9TH HALL', sub: 'SKYBRIDGE COMPLEX', yOffset: 50, tagSide: -1, tagDy: 0.14 },
  { id: 'soviet', code: 'SEC-06 // HERITAGE', sub: 'TONGYIN ARCHIVE', yOffset: 48, tagSide: 1, tagDy: 0.22 },
]

function ownerSet(ids: readonly string[]): Set<number> {
  const s = new Set<number>()
  for (const id of ids) {
    const idx = byId[id]?.index
    if (idx) s.add(idx)
  }
  return s
}

function stadiumOval(x: number, z: number, w: number, d: number, a: number): Ring {
  const r = d / 2
  const len = (w - d) / 2
  return Array.from({ length: 64 }, (_, i) => {
    const end = i < 32 ? 1 : -1
    const t = ((i % 32) * Math.PI) / 31 + (end === 1 ? -Math.PI / 2 : Math.PI / 2)
    return at(x, z, a, end * len + r * Math.cos(t), r * Math.sin(t))
  })
}

function pushRing(dest: number[], ring: Ring, surveyY: number, closed = true) {
  const n = ring.length
  if (n < 2) return
  const count = closed ? n : n - 1
  for (let i = 0; i < count; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    const va = V([a[0], surveyY, a[1]])
    const vb = V([b[0], surveyY, b[1]])
    dest.push(va.x, va.y, va.z, vb.x, vb.y, vb.z)
  }
}

function makeShapeGeo(ring: Ring, worldY: number, holes: Ring[] = []): T.BufferGeometry {
  const shape = new T.Shape(ring.map(([x, z]) => new T.Vector2((x - 980) / 115, -(z - 840) / 115)))
  for (const h of holes) {
    shape.holes.push(new T.Path(h.map(([x, z]) => new T.Vector2((x - 980) / 115, -(z - 840) / 115))))
  }
  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, worldY, 0)
  return geo
}

function pointInPoly(px: number, pz: number, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const zi = ring[i][1]
    const xj = ring[j][0]
    const zj = ring[j][1]
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside
    }
  }
  return inside
}

function distToRing(px: number, pz: number, ring: Ring): number {
  let minD2 = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0]
    const az = ring[j][1]
    const bx = ring[i][0]
    const bz = ring[i][1]
    const dx = bx - ax
    const dz = bz - az
    const len2 = dx * dx + dz * dz
    const t = len2 > 1e-8 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0
    const cx = ax + dx * t - px
    const cz = az + dz * t - pz
    const d2 = cx * cx + cz * cz
    if (d2 < minD2) minD2 = d2
  }
  return Math.sqrt(minD2)
}

/** Exact Marching-Squares iso-contour extraction for non-convex lake bathymetry. */
function extractBathymetryContours(
  outer: Ring,
  hole: Ring,
  levels: readonly { dist: number; y: number }[],
): number[][] {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of outer) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  minX -= 4
  maxX += 4
  minZ -= 4
  maxZ += 4

  const nx = 54
  const nz = 42
  const dx = (maxX - minX) / nx
  const dz = (maxZ - minZ) / nz
  const sdf = new Float32Array((nx + 1) * (nz + 1))

  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * dz
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ix * dx
      const dOut = distToRing(x, z, outer) * (pointInPoly(x, z, outer) ? 1 : -1)
      const dHole = distToRing(x, z, hole) * (pointInPoly(x, z, hole) ? -1 : 1)
      sdf[iz * (nx + 1) + ix] = Math.min(dOut, dHole)
    }
  }

  const edgesByCase: Record<number, [number, number][]> = {
    1: [[3, 0]],
    2: [[0, 1]],
    3: [[3, 1]],
    4: [[1, 2]],
    6: [[0, 2]],
    7: [[3, 2]],
    8: [[2, 3]],
    9: [[0, 2]],
    11: [[1, 2]],
    12: [[1, 3]],
    13: [[0, 1]],
    14: [[3, 0]],
  }

  const results: number[][] = []
  for (const { dist: iso, y } of levels) {
    const pts: number[] = []
    for (let iz = 0; iz < nz; iz++) {
      const z0 = minZ + iz * dz
      const z1 = z0 + dz
      for (let ix = 0; ix < nx; ix++) {
        const x0 = minX + ix * dx
        const x1 = x0 + dx
        const v0 = sdf[iz * (nx + 1) + ix]
        const v1 = sdf[iz * (nx + 1) + ix + 1]
        const v2 = sdf[(iz + 1) * (nx + 1) + ix + 1]
        const v3 = sdf[(iz + 1) * (nx + 1) + ix]
        const code = (v0 > iso ? 1 : 0) | (v1 > iso ? 2 : 0) | (v2 > iso ? 4 : 0) | (v3 > iso ? 8 : 0)
        if (code === 0 || code === 15) continue

        const edgePt = (e: number): P => {
          if (e === 0) {
            const t = (iso - v0) / (v1 - v0 + 1e-9)
            return [x0 + t * dx, z0]
          }
          if (e === 1) {
            const t = (iso - v1) / (v2 - v1 + 1e-9)
            return [x1, z0 + t * dz]
          }
          if (e === 2) {
            const t = (iso - v3) / (v2 - v3 + 1e-9)
            return [x0 + t * dx, z1]
          }
          const t = (iso - v0) / (v3 - v0 + 1e-9)
          return [x0, z0 + t * dz]
        }

        let pairs: [number, number][]
        if (code === 5) {
          const avg = (v0 + v1 + v2 + v3) * 0.25
          pairs = avg > iso ? [[3, 2], [0, 1]] : [[3, 0], [1, 2]]
        } else if (code === 10) {
          const avg = (v0 + v1 + v2 + v3) * 0.25
          pairs = avg > iso ? [[0, 3], [2, 1]] : [[0, 1], [2, 3]]
        } else {
          pairs = edgesByCase[code]
        }

        for (const [ea, eb] of pairs) {
          const pa = edgePt(ea)
          const pb = edgePt(eb)
          const va = V([pa[0], 0, pa[1]])
          const vb = V([pb[0], 0, pb[1]])
          pts.push(va.x, y, va.z, vb.x, y, vb.z)
        }
      }
    }
    results.push(pts)
  }
  return results
}

/** Flat sleek V-chevron geometry lying in XZ plane pointing toward +Z. */
function makeChevronGeometry(halfW: number, len: number, thick: number): T.BufferGeometry {
  const tipZ = len * 0.55
  const tailZ = -len * 0.45
  const innerTipZ = tipZ - thick * 1.45
  const innerTailZ = tailZ
  const outerW = halfW
  const innerW = Math.max(0.005, halfW - thick * 1.15)
  const positions = new Float32Array([
    // Left arm
    0, 0, tipZ,
    -outerW, 0, tailZ,
    -innerW, 0, innerTailZ,
    0, 0, tipZ,
    -innerW, 0, innerTailZ,
    0, 0, innerTipZ,
    // Right arm
    0, 0, tipZ,
    innerW, 0, innerTailZ,
    outerW, 0, tailZ,
    0, 0, tipZ,
    0, 0, innerTipZ,
    innerW, 0, innerTailZ,
  ])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(positions, 3))
  g.computeVertexNormals()
  return g
}

/** High-DPI single shared HUD callout code-tag atlas for all 6 hero cultural landmarks. */
function makeCalloutAtlasTexture(specs: readonly HeroSpec[]): T.CanvasTexture {
  const rowH = 128
  const w = 1024
  const h = rowH * specs.length
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, w, h)

  specs.forEach((spec, idx) => {
    const y0 = idx * rowH
    const pad = 10
    const bw = w - pad * 2
    const bh = rowH - pad * 2

    // Dark translucent tactical glass panel with chamfered top-right corner
    ctx.save()
    ctx.translate(pad, y0 + pad)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(bw - 28, 0)
    ctx.lineTo(bw, 28)
    ctx.lineTo(bw, bh)
    ctx.lineTo(14, bh)
    ctx.lineTo(0, bh - 14)
    ctx.closePath()
    ctx.fillStyle = 'rgba(4, 21, 34, 0.86)'
    ctx.fill()

    // Subtle crisp cyan outer frame
    ctx.strokeStyle = 'rgba(36, 224, 255, 0.65)'
    ctx.lineWidth = 3
    ctx.stroke()

    // Luminous amber-gold left tactical accent bar
    ctx.fillStyle = '#FFBE42'
    ctx.fillRect(0, 0, 14, bh - 14)

    // Top-right corner telemetry notch
    ctx.fillStyle = '#28F2FF'
    ctx.fillRect(bw - 120, 12, 68, 5)
    ctx.fillStyle = '#FFBE42'
    ctx.fillRect(bw - 44, 12, 12, 5)

    // Primary code label
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = '700 48px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
    ctx.fillStyle = '#FFE7A8'
    ctx.fillText(spec.code, 34, 42, bw - 170)

    // Subtle divider hair rule + subtitle
    ctx.fillStyle = 'rgba(255, 190, 66, 0.36)'
    ctx.fillRect(34, 70, bw - 82, 2)

    ctx.font = '600 24px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
    ctx.fillStyle = '#6CEEFF'
    ctx.fillText(`TARGET LOCK  ·  ${spec.sub}`, 34, 90, bw - 80)

    ctx.restore()
  })

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Sleek dark-glass holographic war-room nameplate texture for SE pedestal rim. */
function makePedestalPlaqueTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 160
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#051624'
  ctx.fillRect(0, 0, 1024, 160)
  ctx.strokeStyle = '#1CE4FF'
  ctx.lineWidth = 4
  ctx.strokeRect(10, 10, 1004, 140)
  // Corner amber tactical ticks
  ctx.fillStyle = '#FFBE42'
  ctx.fillRect(10, 10, 38, 6)
  ctx.fillRect(976, 10, 38, 6)
  ctx.fillRect(10, 144, 38, 6)
  ctx.fillRect(976, 144, 38, 6)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 44px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
  ctx.fillStyle = '#DFFBFF'
  ctx.fillText('CDUT  //  HOLO-CAD WAR-ROOM', 512, 62, 940)

  ctx.font = '600 24px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
  ctx.fillStyle = '#68DDF2'
  ctx.fillText('CHENGDU UNIVERSITY OF TECHNOLOGY  ·  30.675°N 104.147°E  ·  EST. 1956', 512, 114, 940)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Build a segmented circular arc mesh in the XZ plane for counter-rotating radar dials. */
function buildSegmentedRing(
  innerR: number,
  outerR: number,
  arcs: readonly [number, number][],
  hex: string,
  opacity: number,
  renderOrder: number,
  additive = false,
): T.Mesh {
  const parts: T.BufferGeometry[] = []
  for (const [startDeg, spanDeg] of arcs) {
    const segs = Math.max(8, Math.round(spanDeg / 3))
    const g = new T.RingGeometry(innerR, outerR, segs, 1, rad(startDeg), rad(spanDeg))
    g.rotateX(-Math.PI / 2)
    parts.push(g)
  }
  const merged = mergeGeometries(parts, false)!
  for (const p of parts) p.dispose()
  const mat = new T.MeshBasicMaterial({
    color: color(hex),
    transparent: true,
    opacity,
    side: T.DoubleSide,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
  })
  const mesh = new T.Mesh(merged, mat)
  mesh.renderOrder = renderOrder
  return mesh
}

export function buildHoloWorld(k: Kit): WorldHandle {
  const group = new T.Group()
  group.name = 'holo-world'
  const textures: T.Texture[] = []

  // =========================================================================
  // 0. Semantic Classification Sets & Helper Builders
  // =========================================================================
  const heroOwners = ownerSet(['museum', 'waterLib', 'eastLib', 'lingnan', 'ninthTeach', 'soviet'])
  const gateOwners = ownerSet(['westGate', 'middleGate', 'eastGate', 'backGate', 'southGate'])
  const sportOwners = ownerSet(['westTrack', 'camphorTrack', 'ginkgoCourts'])
  const dormOwners = ownerSet([
    'camphorDorm',
    'gongtongDorm',
    'songlinDorm',
    'ginkgoDorm',
    'furongDorm',
    'banyanDorm',
    'southDorm',
    'northDorm',
  ])

  // Precompute world-space proximity zones for gates without a venue index (northGate1, southwestGate1)
  const unownedGateZones = gates
    .filter((g) => !byId[g.id]?.index)
    .map((g) => {
      const c = V([g.point[0], 0, g.point[1]])
      const r = (Math.max(g.width, g.depth) * 0.62) / 115
      return { x: c.x, z: c.z, r2: r * r }
    })

  function classifyArch(owner: number, wx: number, wz: number): 0 | 1 | 2 {
    if (heroOwners.has(owner)) return 1
    if (gateOwners.has(owner)) return 2
    if (owner === 0) {
      for (const gz of unownedGateZones) {
        const dx = wx - gz.x
        const dz = wz - gz.z
        if (dx * dx + dz * dz <= gz.r2) return 2
      }
    }
    return 0
  }

  function addLines(
    pts: number[],
    hex: string,
    opacity: number,
    renderOrder: number,
    additive = false,
  ): T.LineSegments | undefined {
    if (!pts.length) return undefined
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    const mat = new T.LineBasicMaterial({
      color: color(hex),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
    })
    const lines = new T.LineSegments(g, mat)
    lines.renderOrder = renderOrder
    group.add(lines)
    return lines
  }

  // Shared LIDAR scan uniforms synced across Fresnel architecture, water, and scan curtain
  const uTime = { value: 0 }
  const uScanCenter = { value: new T.Vector2(0, 0) }
  const scanYaw = Math.PI * 0.18
  const scanNormal2D = new T.Vector2(Math.sin(scanYaw), Math.cos(scanYaw))
  const uScanDir = { value: scanNormal2D.clone() }

  // =========================================================================
  // 1. Depth-Sorted Crisp Translucent X-Ray Architecture + Fresnel Shader
  // =========================================================================
  const cyanWirePts: number[] = []
  const heroWirePts: number[] = []
  const gateWirePts: number[] = []
  const volumeParts: T.BufferGeometry[] = []

  const tmpMat = new T.Matrix4()
  const tmpPos = new T.Vector3()
  const tmpQuat = new T.Quaternion()
  const tmpScale = new T.Vector3()
  const v0 = new T.Vector3()
  const v1 = new T.Vector3()

  function pushVolumePart(raw: T.BufferGeometry, category: number) {
    const nonIdx = raw.index ? raw.toNonIndexed() : raw
    const posAttr = nonIdx.attributes.position
    if (!posAttr || posAttr.count === 0) {
      if (nonIdx !== raw) nonIdx.dispose()
      return
    }
    const clean = new T.BufferGeometry()
    clean.setAttribute('position', posAttr.clone())
    if (nonIdx.attributes.normal) {
      clean.setAttribute('normal', nonIdx.attributes.normal.clone())
    } else {
      clean.computeVertexNormals()
    }
    const catArr = new Float32Array(posAttr.count)
    catArr.fill(category)
    clean.setAttribute('aCategory', new T.BufferAttribute(catArr, 1))
    volumeParts.push(clean)
    if (nonIdx !== raw) nonIdx.dispose()
  }

  function extractArchFromMesh(mesh: T.Mesh) {
    const inst = mesh instanceof T.InstancedMesh ? mesh : null
    const g = mesh.geometry
    const p = g.attributes.position
    const info = g.attributes.aInfo
    if (!p || !info) return

    if (!inst) {
      const buckets: [number[], number[], number[]] = [[], [], []]
      const count = g.index?.count ?? p.count
      for (let j = 0; j < count; j += 3) {
        const ia = g.index?.getX(j) ?? j
        const layer = info.getZ(ia)
        if (layer !== 0) continue
        const ib = g.index?.getX(j + 1) ?? j + 1
        const ic = g.index?.getX(j + 2) ?? j + 2

        const ax = p.getX(ia)
        const ay = p.getY(ia)
        const az = p.getZ(ia)
        const bx = p.getX(ib)
        const by = p.getY(ib)
        const bz = p.getZ(ib)
        const cx = p.getX(ic)
        const cy = p.getY(ic)
        const cz = p.getZ(ic)

        const maxY = Math.max(ay, by, cy)
        const minY = Math.min(ay, by, cy)
        const owner = info.getX(ia)
        const cat = classifyArch(owner, (ax + bx + cx) / 3, (az + bz + cz) / 3)

        // Skip subterranean gate strata skirt (below grade)
        if (cat === 2 && maxY < 0.012) continue
        // Skip flat sports turf/court aprons and flat ground caps on non-hero geometry
        if (cat === 0 && maxY < 0.045 && (sportOwners.has(owner) || maxY - minY < 0.0018)) continue

        buckets[cat].push(ax, ay, az, bx, by, bz, cx, cy, cz)
      }

      const wireDests = [cyanWirePts, heroWirePts, gateWirePts]
      for (let cat = 0; cat < 3; cat++) {
        const arr = buckets[cat]
        if (!arr.length) continue
        const sub = new T.BufferGeometry()
        sub.setAttribute('position', new T.Float32BufferAttribute(arr, 3))
        sub.computeVertexNormals()
        pushVolumePart(sub, cat)

        const edges = new T.EdgesGeometry(sub, cat === 1 ? 22 : 24)
        const ep = edges.attributes.position
        const dest = wireDests[cat]
        for (let i = 0; i < ep.count; i++) {
          dest.push(ep.getX(i), ep.getY(i), ep.getZ(i))
        }
        edges.dispose()
        sub.dispose()
      }
    } else {
      const baseEdges = new T.EdgesGeometry(g, 24)
      const ep = baseEdges.attributes.position
      const wireDests = [cyanWirePts, heroWirePts, gateWirePts]

      for (let i = 0; i < inst.count; i++) {
        const layer = info.getZ(i)
        if (layer !== 0) continue
        inst.getMatrixAt(i, tmpMat)
        tmpMat.decompose(tmpPos, tmpQuat, tmpScale)
        const sx = Math.abs(tmpScale.x)
        const sy = Math.abs(tmpScale.y)
        const sz = Math.abs(tmpScale.z)

        const owner = info.getX(i)
        const cat = classifyArch(owner, tmpPos.x, tmpPos.z)

        // Skip flat sports track strips, field lines, and ground kerbs (replaced by crisp CAD overlays)
        if (cat === 0 && tmpPos.y < 0.048 && sy < 0.012) continue
        // Skip tiny rooftop solar brackets & ultra-thin dorm facade trim sticks to keep dorms razor-clean
        if (cat === 0 && sy < 0.015 && Math.max(sx, sz) < 0.062) continue
        if (cat === 0 && dormOwners.has(owner) && sx < 0.018 && sz < 0.018) continue
        // Skip subterranean gate boxes and sub-pixel fence grille slivers
        if (cat === 2 && tmpPos.y + sy * 0.5 < 0.012) continue
        if (cat === 2 && Math.max(sx, sz) < 0.0025) continue

        const dest = wireDests[cat]
        for (let e = 0; e < ep.count; e += 2) {
          v0.fromBufferAttribute(ep, e).applyMatrix4(tmpMat)
          v1.fromBufferAttribute(ep, e + 1).applyMatrix4(tmpMat)
          dest.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z)
        }

        const cloned = g.index ? g.toNonIndexed() : g.clone()
        cloned.applyMatrix4(tmpMat)
        pushVolumePart(cloned, cat)
        cloned.dispose()
      }
      baseEdges.dispose()
    }
  }

  for (const mesh of k.meshes) extractArchFromMesh(mesh)

  if (volumeParts.length) {
    const mergedVol = mergeGeometries(volumeParts, false)!
    for (const part of volumeParts) part.dispose()

    // Pass A: Depth-writing dark-translucent hologram core (cleanly occludes rear wireframes!)
    const coreMat = new T.MeshBasicMaterial({
      color: color('#031522'),
      transparent: true,
      opacity: 0.54,
      depthWrite: true,
      depthTest: true,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 4,
    })
    const coreMesh = new T.Mesh(mergedVol, coreMat)
    coreMesh.renderOrder = 3
    group.add(coreMesh)

    // Pass B: Custom Fresnel X-Ray holographic glass shader (rim glow + micro-scanlines + live LIDAR band)
    const fresnelMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: T.DoubleSide,
      blending: T.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
      toneMapped: true,
      uniforms: {
        uTime,
        uScanCenter,
        uScanDir,
        uCyanRim: { value: color('#1EEAFF').clone() },
        uCyanBody: { value: color('#084B68').clone() },
        uHeroRim: { value: color('#FFBE42').clone() },
        uHeroBody: { value: color('#593809').clone() },
        uGateRim: { value: color('#FF6B4A').clone() },
        uGateBody: { value: color('#571D12').clone() },
        uScanCol: { value: color('#6EFFFF').clone() },
      },
      vertexShader: `
        attribute float aCategory;
        varying float vCat;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewNormal;
        varying vec3 vMvPos;
        void main() {
          vCat = aCategory;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vMvPos = mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uScanCenter;
        uniform vec2 uScanDir;
        uniform vec3 uCyanRim, uCyanBody;
        uniform vec3 uHeroRim, uHeroBody;
        uniform vec3 uGateRim, uGateBody;
        uniform vec3 uScanCol;
        varying float vCat;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewNormal;
        varying vec3 vMvPos;
        void main() {
          vec3 N = normalize(vViewNormal) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 V = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vMvPos);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.15);

          // Select tactical hierarchy palette
          float isHero = smoothstep(0.5, 0.9, vCat) * (1.0 - smoothstep(1.2, 1.6, vCat));
          float isGate = smoothstep(1.5, 1.9, vCat);
          vec3 rimCol = mix(mix(uCyanRim, uHeroRim, isHero), uGateRim, isGate);
          vec3 bodyCol = mix(mix(uCyanBody, uHeroBody, isHero), uGateBody, isGate);

          // Delicate horizontal holographic scanline micro-bands
          float scanBands = 0.5 + 0.5 * sin(vWorldPos.y * 145.0 - uTime * 2.4);
          float microLine = smoothstep(0.58, 0.96, scanBands);

          // Subtle roof/elevation readability gradient
          float elev = smoothstep(0.02, 1.15, vWorldPos.y);
          float roofFace = smoothstep(0.65, 0.95, abs(normalize(vWorldNormal).y));

          // Live LIDAR plane intersection highlight sweeping over facades
          float scanSigned = dot(vWorldPos.xz - uScanCenter, uScanDir);
          float scanBand = exp(-pow(scanSigned * 4.2, 2.0)) * smoothstep(7.68, 6.7, length(vWorldPos.xz - vec2(0.05, -0.35)));

          float baseAlpha = mix(0.11, 0.21, isHero) + isGate * 0.14;
          float alpha = baseAlpha
            + fresnel * mix(0.42, 0.54, max(isHero, isGate))
            + microLine * 0.075
            + roofFace * 0.055
            + scanBand * 0.34;
          alpha = clamp(alpha, 0.0, 0.72);

          vec3 col = mix(bodyCol, rimCol, clamp(fresnel * 0.85 + elev * 0.28 + microLine * 0.22 + roofFace * 0.18, 0.0, 1.0));
          col = mix(col, uScanCol, scanBand * 0.65);

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    const fresnelMesh = new T.Mesh(mergedVol, fresnelMat)
    fresnelMesh.renderOrder = 4
    group.add(fresnelMesh)
  }

  // Pass C: Color-coded razor-sharp CAD wireframes (NormalBlending = ZERO white blowout!)
  addLines(cyanWirePts, '#1BE8FF', 0.72, 5, false)
  addLines(heroWirePts, '#FFBE42', 0.94, 5, false)
  addLines(gateWirePts, '#FF6B4A', 0.95, 5, false)

  // =========================================================================
  // 2. 7 Campus Gates Tactical Coral-Orange (#FF6B4A) Perimeter Entry Brackets
  // =========================================================================
  const gateBracketPts: number[] = []
  const gatePulses: GatePulse[] = []
  const gateChevGeo = makeChevronGeometry(0.085, 0.14, 0.028)
  const gateChevMat = new T.MeshBasicMaterial({
    color: color('#FF6B4A'),
    transparent: true,
    opacity: 0.9,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })

  for (let gi = 0; gi < gates.length; gi++) {
    const g = gates[gi]
    const hw = g.width * 0.54 + 5.5
    const hd = g.depth * 0.58 + 4.5
    const isMajor = g.id === 'westGate' || g.id === 'eastGate' || g.id === 'middleGate'
    const postH = isMajor ? 28 : 20
    const yGround = 3.5

    // 4 L-shaped perimeter CAD corner brackets on the ground + slender vertical gate corner ticks
    const armU = Math.min(11, hw * 0.42)
    const armV = Math.min(7, hd * 0.58)
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        const corner = gatePoint(g, su * hw, sv * hd)
        const legU = gatePoint(g, su * (hw - armU), sv * hd)
        const legV = gatePoint(g, su * hw, sv * (hd - armV))
        const vc = V([corner[0], yGround, corner[1]])
        const vu = V([legU[0], yGround, legU[1]])
        const vv = V([legV[0], yGround, legV[1]])
        gateBracketPts.push(vc.x, vc.y, vc.z, vu.x, vu.y, vu.z)
        gateBracketPts.push(vc.x, vc.y, vc.z, vv.x, vv.y, vv.z)
        // Outer corners get slender vertical entry reticle stanchions
        if (sv === 1) {
          const vTop = V([corner[0], yGround + postH, corner[1]])
          const vIn = V([legU[0], yGround + postH, legU[1]])
          gateBracketPts.push(vc.x, vc.y, vc.z, vTop.x, vTop.y, vTop.z)
          gateBracketPts.push(vTop.x, vTop.y, vTop.z, vIn.x, vIn.y, vIn.z)
        }
      }
    }

    // Subtle ground gate apron boundary outline
    pushRing(gateBracketPts, gateApron(g), 3.3, true)

    // Animated coral-orange entry chevron hovering just outside the gate, pointing INTO campus (-v)
    const entryOuter = gatePoint(g, 0, hd + 7.5)
    const entryInner = gatePoint(g, 0, hd - 2.5)
    const pOut = V([entryOuter[0], 5.0, entryOuter[1]])
    const pIn = V([entryInner[0], 5.0, entryInner[1]])
    const inward = pIn.clone().sub(pOut).normalize()
    const yaw = Math.atan2(inward.x, inward.z)
    const chev = new T.Mesh(gateChevGeo, gateChevMat)
    chev.position.copy(pOut)
    chev.rotation.y = yaw
    if (isMajor) chev.scale.setScalar(1.22)
    chev.renderOrder = 6
    group.add(chev)
    gatePulses.push({ chevrons: chev, basePos: pOut, inward, phase: gi * 0.9 })
  }
  addLines(gateBracketPts, '#FF6B4A', 0.9, 6, false)

  // =========================================================================
  // 3. Emerald-Mint (#26F2B0) Sports Tracks & Courts CAD Overlay (survey.leisure)
  // =========================================================================
  const sportFillGeos: T.BufferGeometry[] = []
  const sportMajorPts: number[] = []
  const sportMinorPts: number[] = []

  const addCourtCAD = (cx: number, cz: number, w: number, d: number, a: number, tennis: boolean) => {
    const y = 3.6
    pushRing(sportMajorPts, rectangle(cx, cz, w * 0.94, d * 0.92, a), y, true)
    const midA = at(cx, cz, a, 0, -d * 0.45)
    const midB = at(cx, cz, a, 0, d * 0.45)
    pushRing(sportMinorPts, [midA, midB], y, false)
    if (tennis) {
      pushRing(sportMinorPts, rectangle(cx, cz, w * 0.56, d * 0.7, a), y, true)
      pushRing(sportMinorPts, [at(cx, cz, a, -w * 0.28, 0), at(cx, cz, a, w * 0.28, 0)], y, false)
    } else {
      pushRing(sportMinorPts, circle(cx, cz, d * 0.15, 20), y, true)
      for (const s of [-1, 1]) {
        const keyP = at(cx, cz, a, s * w * 0.36, 0)
        pushRing(sportMinorPts, rectangle(keyP[0], keyP[1], w * 0.18, d * 0.34, a), y, true)
      }
    }
  }

  for (const e of survey.leisure) {
    const a = rad(e.deg)
    if (e.id === 1252702042 || e.id === 1252702044) {
      // Full stadium running track + soccer pitch CAD markings
      const west = e.cx < 800
      const outerOval = stadiumOval(e.cx, e.cy, e.w + 9, e.d + 9, a)
      sportFillGeos.push(makeShapeGeo(outerOval, 0.023))
      // 4 crisp concentric track lane ovals
      for (const delta of [8.5, 4.2, -0.2, -5.2]) {
        pushRing(sportMajorPts, stadiumOval(e.cx, e.cy, e.w + delta, e.d + delta, a), 3.6, true)
      }
      // Inner soccer pitch markings
      const fw = west ? 105 : 100
      const fd = 60
      pushRing(sportMajorPts, rectangle(e.cx, e.cy, fw, fd, a), 3.8, true)
      pushRing(sportMinorPts, [at(e.cx, e.cy, a, 0, -fd * 0.5), at(e.cx, e.cy, a, 0, fd * 0.5)], 3.8, false)
      pushRing(sportMinorPts, circle(e.cx, e.cy, fd * 0.15, 28), 3.8, true)
      for (const side of [-1, 1]) {
        const pen = at(e.cx, e.cy, a, side * (fw / 2 - 7.5), 0)
        pushRing(sportMinorPts, rectangle(pen[0], pen[1], 14, fd * 0.58, a), 3.8, true)
        const goal = at(e.cx, e.cy, a, side * (fw / 2 - 2.8), 0)
        pushRing(sportMinorPts, rectangle(goal[0], goal[1], 4.5, fd * 0.28, a), 3.8, true)
      }
      continue
    }

    if (e.kind === 'pitch' && e.sport !== 'soccer') {
      sportFillGeos.push(makeShapeGeo(e.pts, 0.022))
      pushRing(sportMinorPts, e.pts, 3.2, true)
      if (e.id === 273001821 || e.id === 273001822 || e.id === 276950829) {
        const n = e.id === 273001821 ? 3 : 2
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < 2; j++) {
            const p = at(e.cx, e.cy, a, ((i + 0.5 - n / 2) * e.w * 0.9) / n, (j - 0.5) * e.d * 0.41)
            addCourtCAD(p[0], p[1], (e.w * 0.82) / n, e.d * 0.36, a, e.sport === 'tennis')
          }
        }
      } else {
        addCourtCAD(e.cx, e.cy, e.w * 0.94, e.d * 0.94, a, e.sport === 'tennis')
      }
      continue
    }

    if (e.kind === 'track') {
      sportFillGeos.push(makeShapeGeo(e.pts, 0.022))
      pushRing(sportMajorPts, e.pts, 3.4, true)
    } else if (e.kind === 'park') {
      pushRing(sportMinorPts, e.pts, 2.8, true)
    }
  }

  if (sportFillGeos.length) {
    const mergedSports = mergeGeometries(sportFillGeos, false)!
    for (const sg of sportFillGeos) sg.dispose()
    const sportPadMat = new T.MeshBasicMaterial({
      color: color('#062D26'),
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const sportPadMesh = new T.Mesh(mergedSports, sportPadMat)
    sportPadMesh.renderOrder = 2
    group.add(sportPadMesh)
  }
  addLines(sportMajorPts, '#26F2B0', 0.88, 2, false)
  addLines(sportMinorPts, '#26F2B0', 0.56, 2, false)

  // =========================================================================
  // 4. Holographic Water Bathymetry & Animated Dongfeng Canal Flow Chevrons
  // =========================================================================
  const waterParts: T.BufferGeometry[] = [
    makeShapeGeo(survey.lake, 0.021, [survey.island]),
    makeShapeGeo(survey.canal, 0.02),
  ]
  for (const w of survey.waters) {
    if (w.id !== 1257157026) waterParts.push(makeShapeGeo(w.pts, 0.02))
  }
  const mergedWater = mergeGeometries(waterParts, false)!
  for (const wp of waterParts) wp.dispose()

  const waterMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: true,
    uniforms: {
      uTime,
      uScanCenter,
      uScanDir,
      uDeep: { value: color('#062A3E').clone() },
      uHighlight: { value: color('#1ACCE8').clone() },
      uScanCol: { value: color('#78FFFF').clone() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uScanCenter;
      uniform vec2 uScanDir;
      uniform vec3 uDeep, uHighlight, uScanCol;
      varying vec3 vWorldPos;
      void main() {
        // Subtle animated holographic hydrographic wave ripples + sonar grid
        float flowWave = 0.5 + 0.5 * sin(vWorldPos.z * 11.5 - uTime * 2.6 + sin(vWorldPos.x * 5.2) * 1.4);
        float ripple = 0.5 + 0.5 * sin(length(vWorldPos.xz - vec2(-3.2, 0.78)) * 18.0 - uTime * 2.1);
        vec2 g = abs(fract(vWorldPos.xz * 4.5 - 0.5) - 0.5) / max(fwidth(vWorldPos.xz * 4.5), vec2(0.001));
        float gridLine = 1.0 - smoothstep(0.0, 1.35, min(g.x, g.y));

        float scanSigned = dot(vWorldPos.xz - uScanCenter, uScanDir);
        float scanGlow = exp(-pow(scanSigned * 4.0, 2.0));

        vec3 col = mix(uDeep, uHighlight, flowWave * 0.16 + ripple * 0.10 + gridLine * 0.18);
        col = mix(col, uScanCol, scanGlow * 0.45);
        float alpha = clamp(0.76 + gridLine * 0.08 + scanGlow * 0.14, 0.0, 0.92);

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const waterMesh = new T.Mesh(mergedWater, waterMat)
  waterMesh.renderOrder = 2
  group.add(waterMesh)

  // Lake, Island, Canal & Pond shoreline outlines
  const shorePts: number[] = []
  pushRing(shorePts, survey.lake, 3.0, true)
  pushRing(shorePts, survey.island, 3.4, true)
  pushRing(shorePts, survey.canal, 2.9, true)
  for (const w of survey.waters) {
    if (w.id !== 1257157026) pushRing(shorePts, w.pts, 2.9, true)
  }
  addLines(shorePts, '#48F6FF', 0.92, 2, false)

  // Stepped concentric Marching-Squares bathymetric contour rings inside Yan Lake
  const bathyLevels = [
    { dist: 5.5, y: 0.025, hex: '#38E8FF', op: 0.76 },
    { dist: 11.5, y: 0.023, hex: '#22D0F0', op: 0.66 },
    { dist: 18.0, y: 0.021, hex: '#14B4DC', op: 0.56 },
    { dist: 25.5, y: 0.019, hex: '#0E92BE', op: 0.48 },
    { dist: 33.5, y: 0.017, hex: '#0A769E', op: 0.42 },
  ] as const
  const bathyRings = extractBathymetryContours(survey.lake, survey.island, bathyLevels)
  bathyRings.forEach((pts, idx) => {
    const lv = bathyLevels[idx]
    addLines(pts, lv.hex, lv.op, 2, false)
  })

  // Dongfeng Canal centerline + parallel bathymetric flow channel lines + animated flow chevrons
  const westBankCurve = new T.CatmullRomCurve3(
    survey.canal.slice(0, 15).map(([x, z]) => V([x, 3.0, z])),
    false,
  )
  const eastBankCurve = new T.CatmullRomCurve3(
    survey.canal
      .slice(15)
      .reverse()
      .map(([x, z]) => V([x, 3.0, z])),
    false,
  )
  const canalSamples = 32
  const canalCenterNodes: T.Vector3[] = []
  const canalFlowLines: number[] = []
  let prevLeft: T.Vector3 | null = null
  let prevRight: T.Vector3 | null = null
  for (let i = 0; i <= canalSamples; i++) {
    const t = i / canalSamples
    const pw = westBankCurve.getPointAt(t)
    const pe = eastBankCurve.getPointAt(t)
    const mid = pw.clone().lerp(pe, 0.5)
    mid.y = 0.032
    canalCenterNodes.push(mid)
    const pl = pw.clone().lerp(pe, 0.28)
    const pr = pw.clone().lerp(pe, 0.72)
    pl.y = 0.024
    pr.y = 0.024
    if (prevLeft && prevRight) {
      canalFlowLines.push(prevLeft.x, prevLeft.y, prevLeft.z, pl.x, pl.y, pl.z)
      canalFlowLines.push(prevRight.x, prevRight.y, prevRight.z, pr.x, pr.y, pr.z)
    }
    prevLeft = pl
    prevRight = pr
  }
  addLines(canalFlowLines, '#1AD4F2', 0.48, 2, false)

  const canalPath = new T.CatmullRomCurve3(canalCenterNodes, false).getSpacedPoints(180)
  const chevronCount = 18
  const canalChevGeo = makeChevronGeometry(0.095, 0.19, 0.032)
  const canalChevMat = new T.MeshBasicMaterial({
    color: color('#66FFFF'),
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const canalChevMesh = new T.InstancedMesh(canalChevGeo, canalChevMat, chevronCount)
  canalChevMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  canalChevMesh.frustumCulled = false
  canalChevMesh.renderOrder = 6
  group.add(canalChevMesh)

  // =========================================================================
  // 5. 3-Tier Holographic Projector Pedestal & Counter-Rotating Azimuth Dial
  // =========================================================================
  // 5a. Dark translucent campus ground baseplate (depth-writing, pushed slightly back)
  const basePlateGeo = makeShapeGeo(survey.perimeter, 0.008)
  const basePlateMat = new T.MeshBasicMaterial({
    color: color('#041522'),
    transparent: true,
    opacity: 0.82,
    depthWrite: true,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 6,
  })
  const basePlateMesh = new T.Mesh(basePlateGeo, basePlateMat)
  basePlateMesh.renderOrder = 1
  group.add(basePlateMesh)

  // 5b. Tier 1 — Beveled Dark-Titanium Outer Emitter Ring + Recessed Optical Projector Deck
  const tableCenter = new T.Vector3(0.05, 0, -0.35)
  const tableGroup = new T.Group()
  tableGroup.position.copy(tableCenter)
  group.add(tableGroup)

  const latheProfile = [
    new T.Vector2(7.76, -0.35),
    new T.Vector2(7.84, -0.34),
    new T.Vector2(7.92, -0.275),
    new T.Vector2(8.38, -0.275),
    new T.Vector2(8.54, -0.38),
    new T.Vector2(8.5, -0.49),
    new T.Vector2(7.9, -0.49),
    new T.Vector2(7.76, -0.43),
    new T.Vector2(7.76, -0.35),
  ]
  const titaniumGeo = new T.LatheGeometry(latheProfile, 96)
  const titaniumMat = new T.MeshStandardMaterial({
    color: color('#112332'),
    roughness: 0.34,
    metalness: 0.78,
  })
  const titaniumRing = new T.Mesh(titaniumGeo, titaniumMat)
  titaniumRing.renderOrder = 0
  tableGroup.add(titaniumRing)

  // Recessed dark projector floor deck inside the emitter ring
  const deckGeo = new T.CylinderGeometry(7.8, 7.8, 0.08, 96)
  deckGeo.translate(0, -0.4, 0)
  const deckMat = new T.MeshStandardMaterial({
    color: color('#05101B'),
    roughness: 0.52,
    metalness: 0.45,
  })
  const deckMesh = new T.Mesh(deckGeo, deckMat)
  deckMesh.renderOrder = 0
  tableGroup.add(deckMesh)

  // 12 radial mechanical projector emitter clamp pods + glowing optical lenses around Tier 1 collar
  const podCount = 12
  const podBodyGeo = new T.BoxGeometry(0.42, 0.14, 0.34)
  const podBodyMat = new T.MeshStandardMaterial({
    color: color('#173145'),
    roughness: 0.32,
    metalness: 0.82,
  })
  const podBodies = new T.InstancedMesh(podBodyGeo, podBodyMat, podCount)
  const podLensGeo = new T.BoxGeometry(0.085, 0.055, 0.22)
  const podLensMat = new T.MeshBasicMaterial({
    color: color('#34F4FF'),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  })
  const podLenses = new T.InstancedMesh(podLensGeo, podLensMat, podCount)
  podLenses.renderOrder = 2

  for (let i = 0; i < podCount; i++) {
    const a = (i * Math.PI * 2) / podCount
    tmpQuat.setFromAxisAngle(new T.Vector3(0, 1, 0), -a)
    tmpPos.set(Math.cos(a) * 8.32, -0.295, Math.sin(a) * 8.32)
    podBodies.setMatrixAt(i, tmpMat.compose(tmpPos, tmpQuat, tmpScale.set(1, 1, 1)))
    tmpPos.set(Math.cos(a) * 8.1, -0.278, Math.sin(a) * 8.1)
    podLenses.setMatrixAt(i, tmpMat.compose(tmpPos, tmpQuat, tmpScale.set(1, 1, 1)))
  }
  tableGroup.add(podBodies, podLenses)

  // Sleek SE-facing War-Room Telemetry Nameplate seated along the front SE campus edge (100% in 16:9 frame!)
  const plaqueTex = makePedestalPlaqueTexture()
  textures.push(plaqueTex)
  const plaqueFrontMat = new T.MeshBasicMaterial({
    map: plaqueTex,
    transparent: true,
    opacity: 0.96,
  })
  const plaqueSideMat = new T.MeshStandardMaterial({
    color: color('#123044'),
    roughness: 0.35,
    metalness: 0.78,
  })
  const plaqueMesh = new T.Mesh(new T.BoxGeometry(2.68, 0.34, 0.085), [
    plaqueSideMat,
    plaqueSideMat,
    plaqueSideMat,
    plaqueSideMat,
    plaqueFrontMat,
    plaqueSideMat,
  ])
  plaqueMesh.position.copy(V([981, -18, 1362]))
  plaqueMesh.rotation.set(-0.34, 0.315, 0)
  plaqueMesh.renderOrder = 2
  group.add(plaqueMesh)

  // 5c. Tier 2 — Glowing Cyan Inner Energy Conduit Ring + 24 Conduit Clamps
  const conduitGeo = new T.RingGeometry(7.76, 7.89, 96)
  conduitGeo.rotateX(-Math.PI / 2)
  conduitGeo.translate(0, -0.268, 0)
  const conduitMat = new T.MeshBasicMaterial({
    color: color('#1CEBFF'),
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const conduitMesh = new T.Mesh(conduitGeo, conduitMat)
  conduitMesh.renderOrder = 2
  tableGroup.add(conduitMesh)

  const clampCount = 24
  const clampGeo = new T.BoxGeometry(0.18, 0.055, 0.085)
  const clampMesh = new T.InstancedMesh(clampGeo, titaniumMat, clampCount)
  for (let i = 0; i < clampCount; i++) {
    const a = (i * Math.PI * 2) / clampCount
    tmpQuat.setFromAxisAngle(new T.Vector3(0, 1, 0), -a)
    tmpPos.set(Math.cos(a) * 7.825, -0.258, Math.sin(a) * 7.825)
    clampMesh.setMatrixAt(i, tmpMat.compose(tmpPos, tmpQuat, tmpScale.set(1, 1, 1)))
  }
  tableGroup.add(clampMesh)

  // 5d. Tier 3 — Counter-Rotating Azimuth Dial & Segmented Tactical Radar Arcs
  const azimuthOuter = new T.Group()
  azimuthOuter.position.y = -0.215
  tableGroup.add(azimuthOuter)

  const outerDialPts: number[] = []
  const pushCirclePts = (dest: number[], r: number, y: number, segs: number) => {
    for (let i = 0; i < segs; i++) {
      const a0 = (i * Math.PI * 2) / segs
      const a1 = ((i + 1) * Math.PI * 2) / segs
      dest.push(Math.cos(a0) * r, y, Math.sin(a0) * r, Math.cos(a1) * r, y, Math.sin(a1) * r)
    }
  }
  pushCirclePts(outerDialPts, 7.98, 0, 144)
  pushCirclePts(outerDialPts, 8.24, 0, 144)
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI * 2) / 72
    const major = i % 6 === 0
    const med = i % 3 === 0
    const rIn = major ? 7.92 : med ? 7.99 : 8.04
    const rOut = major ? 8.3 : med ? 8.22 : 8.16
    outerDialPts.push(Math.cos(a) * rIn, 0, Math.sin(a) * rIn, Math.cos(a) * rOut, 0, Math.sin(a) * rOut)
  }
  const outerDialGeo = new T.BufferGeometry()
  outerDialGeo.setAttribute('position', new T.Float32BufferAttribute(outerDialPts, 3))
  const outerDialMat = new T.LineBasicMaterial({
    color: color('#26EAFF'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  })
  const outerDialLines = new T.LineSegments(outerDialGeo, outerDialMat)
  outerDialLines.renderOrder = 2
  azimuthOuter.add(outerDialLines)

  // 4 cardinal diamond markers on the outer azimuth ring
  const cardGeo = makeChevronGeometry(0.11, 0.22, 0.045)
  const cardMat = new T.MeshBasicMaterial({
    color: color('#FFBE42'),
    transparent: true,
    opacity: 0.92,
    side: T.DoubleSide,
    depthWrite: false,
  })
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const mCard = new T.Mesh(cardGeo, cardMat)
    mCard.position.set(Math.cos(a) * 8.4, 0.005, Math.sin(a) * 8.4)
    mCard.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a))
    mCard.renderOrder = 2
    azimuthOuter.add(mCard)
  }

  // Counter-rotating segmented radar arcs (outer cyan + amber sectors + inner war-room tactical ring)
  const azimuthInner = new T.Group()
  azimuthInner.position.y = -0.195
  tableGroup.add(azimuthInner)

  azimuthInner.add(
    buildSegmentedRing(
      7.64,
      7.72,
      [
        [8, 52],
        [96, 68],
        [192, 48],
        [278, 62],
      ],
      '#28F2FF',
      0.74,
      2,
      true,
    ),
  )
  azimuthInner.add(
    buildSegmentedRing(
      8.27,
      8.34,
      [
        [30, 34],
        [150, 26],
        [218, 38],
        [324, 24],
      ],
      '#FFBE42',
      0.76,
      2,
      true,
    ),
  )
  // Secondary inner tactical range arc visible cleanly across the full 16:9 viewport
  azimuthInner.add(
    buildSegmentedRing(
      5.68,
      5.73,
      [
        [18, 42],
        [135, 36],
        [248, 48],
      ],
      '#1DE6FF',
      0.34,
      2,
      true,
    ),
  )

  // 5e. Radial Tactical Grid & Circular-Clipped Cartesian CAD Matrix + Campus Perimeter Frame
  const radialGridPts: number[] = []
  const maxGridR = 7.68
  for (const r of [1.9, 3.8, 5.7, 7.62]) {
    pushCirclePts(radialGridPts, r, -0.345, 96)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    radialGridPts.push(
      Math.cos(a) * 1.1,
      -0.345,
      Math.sin(a) * 1.1,
      Math.cos(a) * maxGridR,
      -0.345,
      Math.sin(a) * maxGridR,
    )
  }
  const radialGridGeo = new T.BufferGeometry()
  radialGridGeo.setAttribute('position', new T.Float32BufferAttribute(radialGridPts, 3))
  const radialGridLines = new T.LineSegments(
    radialGridGeo,
    new T.LineBasicMaterial({
      color: color('#0D86A8'),
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  )
  radialGridLines.renderOrder = 2
  tableGroup.add(radialGridLines)

  // Circular-clipped subtle cartesian CAD grid on campus plane (zero lines poking past dial!)
  const camGridPts: number[] = []
  const clipR = 7.55
  for (let c = -7.2; c <= 7.21; c += 0.8) {
    const span = Math.sqrt(Math.max(0, clipR * clipR - c * c))
    if (span > 0.2) {
      camGridPts.push(
        tableCenter.x + c,
        0.015,
        tableCenter.z - span,
        tableCenter.x + c,
        0.015,
        tableCenter.z + span,
      )
      camGridPts.push(
        tableCenter.x - span,
        0.015,
        tableCenter.z + c,
        tableCenter.x + span,
        0.015,
        tableCenter.z + c,
      )
    }
  }
  addLines(camGridPts, '#0D86A8', 0.3, 2, false)

  // Double-elevation Campus Perimeter Hologram Frame + Vertical Stanchions
  const perimFramePts: number[] = []
  for (let i = 0; i < survey.perimeter.length; i++) {
    const a = survey.perimeter[i]
    const b = survey.perimeter[(i + 1) % survey.perimeter.length]
    const va = V([a[0], 2.2, a[1]])
    const vb = V([b[0], 2.2, b[1]])
    perimFramePts.push(va.x, va.y, va.z, vb.x, vb.y, vb.z)
    perimFramePts.push(va.x, -0.18, va.z, vb.x, -0.18, vb.z)
    if (i % 3 === 0) {
      perimFramePts.push(va.x, -0.34, va.z, va.x, va.y, va.z)
    }
  }
  addLines(perimFramePts, '#22D8F5', 0.68, 2, false)

  // 5f. Subtle Upward Volumetric Projector Light Cone (shader-faded, zero hard edges)
  const coneGeo = new T.CylinderGeometry(7.8, 6.45, 0.56, 72, 1, true)
  coneGeo.translate(0, -0.07, 0)
  const coneMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uTime,
      uColor: { value: color('#1BE8FF').clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vAngle;
      void main() {
        vUv = uv;
        vAngle = atan(position.z, position.x);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vAngle;
      void main() {
        float vFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float rays = 0.62 + 0.38 * sin(vAngle * 24.0 + uTime * 0.55) * sin(vAngle * 9.0 - uTime * 0.35);
        float alpha = vFade * rays * 0.12;
        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const coneMesh = new T.Mesh(coneGeo, coneMat)
  coneMesh.renderOrder = 7
  tableGroup.add(coneMesh)

  // =========================================================================
  // 6. Fiber-Optic Campus Road Network & Animated Racing Data Packets
  // =========================================================================
  const majorRoadPts: number[] = []
  const minorRoadPts: number[] = []
  const streams: DataStream[] = []

  for (const r of survey.roads) {
    if (r.pts.length < 2) continue
    const isMajor = r.kind !== 'footway' && r.kind !== 'path' && r.kind !== 'steps'
    const dest = isMajor ? majorRoadPts : minorRoadPts
    pushRing(dest, r.pts, 3.1, false)
    if (r.pts.length >= 8 && streams.length < 20) {
      const curvePts = r.pts.map(([x, z]) => V([x, 5.2, z]))
      streams.push({
        path: new T.CatmullRomCurve3(curvePts, false).getSpacedPoints(120),
        speed: 0.13 + (streams.length % 5) * 0.032,
        offset: (streams.length * 0.19) % 1,
      })
    }
  }
  addLines(majorRoadPts, '#16C2E6', 0.62, 2, false)
  addLines(minorRoadPts, '#0D7896', 0.36, 2, false)

  const packetsPerStream = 3
  const packetCount = Math.max(1, streams.length * packetsPerStream)
  const packetGeo = new T.BoxGeometry(0.048, 0.026, 0.2)
  const packetMat = new T.MeshBasicMaterial({
    color: color('#FFFFFF'),
    transparent: true,
    opacity: 0.92,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const packetMesh = new T.InstancedMesh(packetGeo, packetMat, packetCount)
  packetMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  packetMesh.frustumCulled = false
  packetMesh.renderOrder = 6
  const cyanPulseCol = color('#7DFBFF')
  const goldPulseCol = color('#FFD066')
  for (let i = 0; i < packetCount; i++) {
    packetMesh.setColorAt(i, i % 7 === 0 ? goldPulseCol : cyanPulseCol)
  }
  group.add(packetMesh)

  // =========================================================================
  // 7. Graceful Shader-Faded Volumetric LIDAR Scan Wave (ZERO Harsh Top Bar!)
  // =========================================================================
  const scanPivot = new T.Group()
  scanPivot.rotation.y = scanYaw
  group.add(scanPivot)

  const scanWallGeo = new T.PlaneGeometry(16.2, 1.95)
  scanWallGeo.translate(0, 0.995, 0) // Bottom sits at y = 0.02, top at y = 1.97
  const scanWallMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uTime,
      uColor: { value: color('#24F0FF').clone() },
      uLaser: { value: color('#B8FFFF').clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor, uLaser;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        // Circular clip cleanly inside the holographic war-room table radius
        float radClip = smoothstep(7.68, 6.55, length(vWorldPos.xz - vec2(0.05, -0.35)));
        // Smooth horizontal end fade (zero hard left/right border)
        float hFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        // Smooth exponential upward volumetric curtain fading strictly to 0.0 before top edge!
        float curtain = exp(-vUv.y * 4.4) * smoothstep(0.0, 0.025, vUv.y) * smoothstep(0.92, 0.22, vUv.y);
        // Razor-crisp glowing ground-intersection laser seam right at the base
        float groundLaser = exp(-pow((vUv.y - 0.012) / 0.016, 2.0));
        // Delicate animated vertical scan-beam shimmer
        float rays = 0.80 + 0.20 * sin(vUv.x * 95.0 + uTime * 3.8);

        float alpha = (curtain * 0.24 * rays + groundLaser * 0.78) * hFade * radClip;
        vec3 col = mix(uColor, uLaser, clamp(groundLaser * 0.9, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const scanWall = new T.Mesh(scanWallGeo, scanWallMat)
  scanWall.renderOrder = 7
  scanPivot.add(scanWall)

  // Companion ground-projected laser footprint ribbon sweeping cleanly along campus grade
  const scanFootGeo = new T.PlaneGeometry(16.2, 0.42)
  scanFootGeo.rotateX(-Math.PI / 2)
  scanFootGeo.translate(0, 0.028, 0)
  const scanFootMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uColor: { value: color('#48F8FF').clone() },
      uCore: { value: color('#CCFFFF').clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor, uCore;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float radClip = smoothstep(7.62, 6.5, length(vWorldPos.xz - vec2(0.05, -0.35)));
        float hFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float d = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-pow(d / 0.14, 2.0));
        float halo = exp(-pow(d / 0.55, 2.0)) * smoothstep(1.0, 0.65, d);
        vec3 col = mix(uColor, uCore, core);
        float alpha = (core * 0.72 + halo * 0.24) * hFade * radClip;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const scanFoot = new T.Mesh(scanFootGeo, scanFootMat)
  scanFoot.renderOrder = 7
  scanPivot.add(scanFoot)

  // =========================================================================
  // 8. 6 Orbiting Multi-Ring Hero Telemetry Reticles + HUD Callout Code Tags
  // =========================================================================
  const calloutAtlas = makeCalloutAtlasTexture(HERO_SPECS)
  textures.push(calloutAtlas)
  const calloutMat = new T.MeshBasicMaterial({
    map: calloutAtlas,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: T.FrontSide,
  })

  const tmpOct = new T.OctahedronGeometry(0.115, 0)
  const diamondWireGeo = new T.EdgesGeometry(tmpOct, 1)
  tmpOct.dispose()
  const diamondWireMat = new T.LineBasicMaterial({
    color: color('#FFD96A'),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  })
  const diamondCoreGeo = new T.OctahedronGeometry(0.068, 0)
  const diamondCoreMat = new T.MeshBasicMaterial({
    color: color('#FFBE42'),
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })

  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uColor: { value: color('#FFBE42').clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        gl_FragColor = vec4(uColor, vFade * 0.34);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  // SE hero camera right/forward axes so callout code tags read crisply in the hero overview
  const heroCamDir = new T.Vector3(0.56, 0.98, 0.93).normalize()
  const heroCamRight = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), heroCamDir).normalize()

  const reticles: HeroReticle[] = []
  const plumbPts: number[] = []
  const roofAnchorRingGeo = new T.RingGeometry(0.085, 0.115, 32).rotateX(-Math.PI / 2)
  const roofAnchorMat = new T.MeshBasicMaterial({
    color: color('#FFBE42'),
    transparent: true,
    opacity: 0.85,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const pulseGeo = new T.RingGeometry(0.12, 0.15, 36).rotateX(-Math.PI / 2)

  HERO_SPECS.forEach((spec, idx) => {
    const v = byId[spec.id]
    if (!v) return
    const pRoof = V([v.point[0], v.h + 5, v.point[1]])
    const pTop = V([v.point[0], v.h + spec.yOffset, v.point[1]])
    const beamH = Math.max(0.25, pTop.y - pRoof.y)

    // Hairline vertical laser plumb-line + soft volumetric beam
    plumbPts.push(pRoof.x, pRoof.y, pRoof.z, pTop.x, pTop.y - 0.11, pTop.z)
    const beamGeo = new T.CylinderGeometry(0.008, 0.02, beamH, 12, 1, true)
    const beamMesh = new T.Mesh(beamGeo, beamMat)
    beamMesh.position.set(pRoof.x, pRoof.y + beamH * 0.5, pRoof.z)
    beamMesh.renderOrder = 8
    group.add(beamMesh)

    // Roof anchor target pad + animated pulsing sonar ring
    const anchorRing = new T.Mesh(roofAnchorRingGeo, roofAnchorMat)
    anchorRing.position.set(pRoof.x, pRoof.y + 0.006, pRoof.z)
    anchorRing.renderOrder = 8
    group.add(anchorRing)

    const pulseMat = new T.MeshBasicMaterial({
      color: color('#FFBE42'),
      transparent: true,
      opacity: 0.65,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const pulseRing = new T.Mesh(pulseGeo, pulseMat)
    pulseRing.position.set(pRoof.x, pRoof.y + 0.008, pRoof.z)
    pulseRing.renderOrder = 8
    group.add(pulseRing)

    // Counter-rotating horizontal target rings orbiting around the floating diamond
    const outerRing = new T.Group()
    outerRing.position.copy(pTop)
    outerRing.add(
      buildSegmentedRing(
        0.22,
        0.255,
        [
          [0, 88],
          [120, 88],
          [240, 88],
        ],
        '#FFBE42',
        0.88,
        8,
        true,
      ),
    )
    group.add(outerRing)

    const innerRing = new T.Group()
    innerRing.position.copy(pTop)
    innerRing.add(
      buildSegmentedRing(
        0.155,
        0.175,
        [
          [25, 130],
          [205, 130],
        ],
        '#46F2FF',
        0.82,
        8,
        true,
      ),
    )
    group.add(innerRing)

    // Floating spinning wireframe + glowing inner crystal diamond
    const diamond = new T.Group()
    diamond.position.copy(pTop)
    const dWire = new T.LineSegments(diamondWireGeo, diamondWireMat)
    dWire.renderOrder = 8
    const dCore = new T.Mesh(diamondCoreGeo, diamondCoreMat)
    dCore.renderOrder = 8
    diamond.add(dCore, dWire)
    group.add(diamond)

    // Canvas-printed holographic HUD callout code tag + crisp L-leader line
    const tagW = 1.02
    const tagH = 0.16
    const u0 = 0
    const u1 = 1
    const vTop = 1 - idx / HERO_SPECS.length
    const vBot = 1 - (idx + 1) / HERO_SPECS.length

    const makeCardFace = (flipBack: boolean) => {
      const g = new T.PlaneGeometry(tagW, tagH)
      const uvAttr = g.attributes.uv
      uvAttr.setXY(0, u0, vTop)
      uvAttr.setXY(1, u1, vTop)
      uvAttr.setXY(2, u0, vBot)
      uvAttr.setXY(3, u1, vBot)
      if (flipBack) {
        g.rotateY(Math.PI)
        g.translate(0, 0, -0.002)
      }
      return g
    }

    const tagAnchor = pTop
      .clone()
      .addScaledVector(heroCamRight, spec.tagSide * 0.72)
      .add(new T.Vector3(0, spec.tagDy, 0))
    const elbow = pTop
      .clone()
      .addScaledVector(heroCamRight, spec.tagSide * 0.2)
      .add(new T.Vector3(0, spec.tagDy, 0))
    plumbPts.push(pTop.x, pTop.y + 0.08, pTop.z, elbow.x, elbow.y, elbow.z)
    plumbPts.push(
      elbow.x,
      elbow.y,
      elbow.z,
      tagAnchor.x - heroCamRight.x * (spec.tagSide * tagW * 0.5),
      tagAnchor.y,
      tagAnchor.z - heroCamRight.z * (spec.tagSide * tagW * 0.5),
    )

    const tagGroup = new T.Group()
    tagGroup.position.copy(tagAnchor)
    // Face cleanly toward the SE hero camera with slight readable upward tilt
    tagGroup.lookAt(
      tagAnchor.x + heroCamDir.x * 6,
      tagAnchor.y + heroCamDir.y * 2.8,
      tagAnchor.z + heroCamDir.z * 6,
    )
    const frontCard = new T.Mesh(makeCardFace(false), calloutMat)
    const backCard = new T.Mesh(makeCardFace(true), calloutMat)
    frontCard.renderOrder = 8
    backCard.renderOrder = 8
    tagGroup.add(frontCard, backCard)
    group.add(tagGroup)

    reticles.push({
      diamond,
      outerRing,
      innerRing,
      pulseRing,
      pulseMat,
      baseY: pTop.y,
      phase: idx * 1.05,
    })
  })
  addLines(plumbPts, '#FFBE42', 0.85, 8, false)

  // =========================================================================
  // 9. Per-Frame Real-Time Holographic Telemetry Animation
  // =========================================================================
  const q = new T.Quaternion()
  const eu = new T.Euler()
  const sc = new T.Vector3(1, 1, 1)
  const upVec = new T.Vector3()

  compactMaterialGroups(plaqueMesh)
  // Printed callouts and soft plumb beams share UV layouts/materials.
  group.updateMatrixWorld(true)
  for (const mat of [calloutMat, beamMat]) {
    const parts: T.Mesh[] = []
    group.traverse(o => { if (o instanceof T.Mesh && o.material === mat) parts.push(o) })
    const geometries = parts.map(o => o.geometry.applyMatrix4(o.matrixWorld))
    const batch = new T.Mesh(mergeGeometries(geometries)!, mat)
    batch.renderOrder = 8
    for (const part of parts) { part.removeFromParent(); part.geometry.dispose() }
    group.add(batch)
  }
  // Flat transparent sheets submit once; both sides remain visible.
  for (const mat of [canalChevMat, basePlateMat]) mat.forceSinglePass = true
  const syncSymbols = batchHud(group, [
    azimuthOuter, azimuthInner, ...gatePulses.map(g => g.chevrons),
    ...reticles.flatMap(r => [r.diamond, r.outerRing, r.innerRing, r.pulseRing]),
  ], new Map(reticles.map(r => [r.pulseRing, r.pulseMat])))

  function update(time: number) {
    uTime.value = time

    // 1. Counter-rotating azimuth dials
    azimuthOuter.rotation.y = time * 0.055
    azimuthInner.rotation.y = -time * 0.088

    // 2. Smooth volumetric LIDAR scan wave sweep across campus (synchronized with facade & water shaders)
    const sweepDist = ((time * 0.095) % 1) * 14.6 - 7.3
    const sx = sweepDist * scanNormal2D.x
    const sz = sweepDist * scanNormal2D.y
    scanPivot.position.set(sx, 0, sz)
    uScanCenter.value.set(sx, sz)

    // 3. Animated glowing flow chevrons drifting downstream along Dongfeng Canal
    const cn = canalPath.length - 1
    for (let i = 0; i < chevronCount; i++) {
      const t = (time * 0.085 + i / chevronCount) % 1
      const u = t * cn
      const j = Math.floor(u)
      const pa = canalPath[j]
      const pb = canalPath[Math.min(cn, j + 1)]
      v0.lerpVectors(pa, pb, u - j)
      const yaw = Math.atan2(pb.x - pa.x, pb.z - pa.z)
      // Smooth scale fade-in/out at north & south boundaries so chevrons never pop
      const edgeFade = Math.min(1, t / 0.07, (1 - t) / 0.07)
      const pulse = (0.86 + 0.14 * Math.sin(time * 3.4 + i * 0.9)) * edgeFade
      q.setFromEuler(eu.set(0, yaw, 0))
      canalChevMesh.setMatrixAt(i, tmpMat.compose(v0, q, sc.set(pulse, 1, pulse)))
    }
    canalChevMesh.instanceMatrix.needsUpdate = true

    // 4. Racing fiber-optic light packets along surveyed campus roads
    let pIdx = 0
    for (let s = 0; s < streams.length; s++) {
      const st = streams[s]
      const n = st.path.length - 1
      for (let kIdx = 0; kIdx < packetsPerStream; kIdx++) {
        const u = ((time * st.speed + st.offset + kIdx / packetsPerStream) % 1) * n
        const j = Math.floor(u)
        const pa = st.path[j]
        const pb = st.path[Math.min(n, j + 1)]
        v0.lerpVectors(pa, pb, u - j)
        const yaw = Math.atan2(pb.x - pa.x, pb.z - pa.z)
        q.setFromEuler(eu.set(0, yaw, 0))
        packetMesh.setMatrixAt(pIdx++, tmpMat.compose(v0, q, sc.set(1, 1, 1)))
      }
    }
    if (pIdx > 0) packetMesh.instanceMatrix.needsUpdate = true

    // 5. Subtle pulsing coral entry chevrons at all 7 campus gates
    for (const gp of gatePulses) {
      const drift = ((time * 0.55 + gp.phase) % 1) * 0.12
      upVec.copy(gp.basePos).addScaledVector(gp.inward, drift)
      gp.chevrons.position.copy(upVec)
    }

    // 6. Orbiting multi-ring hero telemetry reticles + bobbing golden diamonds + roof sonar pulses
    for (const r of reticles) {
      const bob = Math.sin(time * 2.2 + r.phase) * 0.055
      r.diamond.rotation.y = time * 1.45 + r.phase
      r.diamond.position.y = r.baseY + bob
      r.outerRing.rotation.y = time * 0.72 + r.phase
      r.outerRing.position.y = r.baseY + bob * 0.4
      r.innerRing.rotation.y = -time * 1.15 - r.phase
      r.innerRing.position.y = r.baseY + bob * 0.4

      const pCycle = (time * 0.48 + r.phase * 0.3) % 1
      const pScale = 1 + pCycle * 1.9
      r.pulseRing.scale.set(pScale, 1, pScale)
      r.pulseMat.opacity = (1 - pCycle) * (1 - pCycle) * 0.72
    }
    syncSymbols()
  }

  return { group, update, textures }
}

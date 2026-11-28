// Museum-Grade Omoshiro Paper-Cut Shadowbox Lightbox World for CDUT.
import * as T from 'three'
import { batchStatic } from './cdut-world-batch'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey, bridges, type P, type Ring } from './cdut-layout'
import { V, color, hash, type Kit } from './cdut-zone-kit'
import { buildArchOutlines, makePlaqueMesh, type WorldHandle } from './cdut-world-shared'
import type { Plant } from './cdut-planting'

type Vec2 = [number, number]

// ── Procedural Tactile Material Textures ─────────────────────────────────────

function makeWalnutTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#3C2215')
  g.addColorStop(0.5, '#4A2B1B')
  g.addColorStop(1, '#361E12')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 256)

  for (let i = 0; i < 72; i++) {
    const y0 = hash(i * 13.7) * 256
    const amp = 2 + hash(i * 29.3) * 9
    const freq = 0.008 + hash(i * 7.1) * 0.014
    const phase = hash(i * 41.9) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(0, y0)
    for (let x = 0; x <= 512; x += 16) {
      ctx.lineTo(x, y0 + Math.sin(x * freq + phase) * amp)
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(26,12,6,0.34)' : 'rgba(116,74,44,0.22)'
    ctx.lineWidth = 0.8 + hash(i * 19.1) * 2.4
    ctx.stroke()
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeCardstockTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#FCF9F3'
  ctx.fillRect(0, 0, 256, 256)

  // Subtle handmade washi / cotton-rag fibers
  for (let i = 0; i < 650; i++) {
    const x = hash(i * 11.3) * 256
    const y = hash(i * 23.7) * 256
    const len = 3 + hash(i * 31.1) * 9
    const ang = hash(i * 47.9) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(168,142,110,0.085)' : 'rgba(255,252,246,0.16)'
    ctx.lineWidth = 0.65
    ctx.stroke()
  }
  for (let i = 0; i < 420; i++) {
    const x = hash(i * 53.1 + 9) * 256
    const y = hash(i * 67.3 + 4) * 256
    ctx.fillStyle = i % 3 === 0 ? 'rgba(138,112,82,0.065)' : 'rgba(255,255,255,0.10)'
    ctx.fillRect(x, y, 1.4, 1.4)
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(0.28, 0.28)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// ── 2D Polygon & Marching-Squares Contour Engine ─────────────────────────────

function pointInPoly(px: number, pz: number, poly: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]
    const [xj, zj] = poly[j]
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi) {
      inside = !inside
    }
  }
  return inside
}

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax
  const dz = bz - az
  const l2 = dx * dx + dz * dz || 1e-12
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2))
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}

function signedDistPoly(px: number, pz: number, poly: Vec2[]): number {
  let d = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i]
    const [bx, bz] = poly[(i + 1) % poly.length]
    const dd = distToSeg(px, pz, ax, az, bx, bz)
    if (dd < d) d = dd
  }
  return pointInPoly(px, pz, poly) ? d : -d
}

function smoothMax(a: number, b: number, k = 0.16): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.max(a, b) + h * h * k * 0.25
}

function signedArea2D(ring: Vec2[]): number {
  let a = 0
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]
    const [x1, y1] = ring[(i + 1) % ring.length]
    a += x0 * y1 - x1 * y0
  }
  return a * 0.5
}

function chaikinSmooth(
  ring: Vec2[],
  passes: number,
  pinWall?: (x: number, y: number) => boolean,
): Vec2[] {
  let cur = ring
  for (let p = 0; p < passes; p++) {
    if (cur.length < 4) break
    const next: Vec2[] = []
    const n = cur.length
    for (let i = 0; i < n; i++) {
      const a = cur[i]
      const b = cur[(i + 1) % n]
      const pinA = pinWall?.(a[0], a[1]) ?? false
      const pinB = pinWall?.(b[0], b[1]) ?? false
      if (pinA && pinB) {
        next.push(a)
      } else {
        next.push(
          pinA ? a : [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          pinB ? b : [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        )
      }
    }
    cur = next
  }
  return cur
}

function simplifyCollinear(ring: Vec2[], eps = 0.004): Vec2[] {
  if (ring.length < 5) return ring
  const out: Vec2[] = []
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const prev = out.length ? out[out.length - 1] : ring[n - 1]
    const curr = ring[i]
    const next = ring[(i + 1) % n]
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) < eps) continue
    const cross = Math.abs(
      (curr[0] - prev[0]) * (next[1] - prev[1]) - (curr[1] - prev[1]) * (next[0] - prev[0]),
    )
    const base = Math.hypot(next[0] - prev[0], next[1] - prev[1]) || 1
    if (cross / base < eps * 0.35 && out.length > 0) continue
    out.push(curr)
  }
  return out
}

/**
 * Marching Squares iso-contour extractor producing clean nested THREE.Shape polygons.
 * Coordinates are in Shape 2D space `(x, y = -z)` so `geo.rotateX(-Math.PI / 2)` maps
 * Shape `(x, y)` directly to world `(x, 0, -y) = (x, 0, z)`.
 */
function extractContourShapes(
  grid: Float32Array,
  nx: number,
  nz: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  threshold: number,
  smoothPasses = 2,
  minArea = 0.015,
): T.Shape[] {
  const dx = (x1 - x0) / nx
  const dz = (z1 - z0) / nz
  const cols = nx + 1
  const val = (ix: number, iz: number) => grid[iz * cols + ix]

  // Edge keys: horizontal edges on row iz between ix..ix+1 -> `h:${ix}:${iz}`
  // vertical edges on col ix between iz..iz+1 -> `v:${ix}:${iz}`
  const segNext = new Map<string, string>()
  const edgePt = new Map<string, Vec2>()

  const getH = (ix: number, iz: number): string => {
    const k = `h:${ix}:${iz}`
    if (!edgePt.has(k)) {
      const a = val(ix, iz)
      const b = val(ix + 1, iz)
      const t = Math.max(0.02, Math.min(0.98, (threshold - a) / (b - a || 1e-9)))
      edgePt.set(k, [x0 + (ix + t) * dx, -(z0 + iz * dz)])
    }
    return k
  }
  const getV = (ix: number, iz: number): string => {
    const k = `v:${ix}:${iz}`
    if (!edgePt.has(k)) {
      const a = val(ix, iz)
      const b = val(ix, iz + 1)
      const t = Math.max(0.02, Math.min(0.98, (threshold - a) / (b - a || 1e-9)))
      edgePt.set(k, [x0 + ix * dx, -(z0 + (iz + t) * dz)])
    }
    return k
  }

  // In Shape space (x right, y = -z up):
  // iz increases -> z increases -> y decreases (DOWN).
  // Cell corners: TL=(ix,iz) y_hi, TR=(ix+1,iz) y_hi, BR=(ix+1,iz+1) y_lo, BL=(ix,iz+1) y_lo.
  // Edges: T=getH(ix,iz), R=getV(ix+1,iz), B=getH(ix,iz+1), L=getV(ix,iz).
  // Orient segments so interior (val >= threshold) stays to the LEFT (CCW outer loops, CW holes).
  const link = (a: string, b: string) => {
    segNext.set(b, a)
  }

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const tl = val(ix, iz) >= threshold ? 8 : 0
      const tr = val(ix + 1, iz) >= threshold ? 4 : 0
      const br = val(ix + 1, iz + 1) >= threshold ? 2 : 0
      const bl = val(ix, iz + 1) >= threshold ? 1 : 0
      const mask = tl | tr | br | bl
      if (mask === 0 || mask === 15) continue

      const T_ = () => getH(ix, iz)
      const R_ = () => getV(ix + 1, iz)
      const B_ = () => getH(ix, iz + 1)
      const L_ = () => getV(ix, iz)

      switch (mask) {
        case 1:
          link(L_(), B_())
          break
        case 2:
          link(B_(), R_())
          break
        case 3:
          link(L_(), R_())
          break
        case 4:
          link(R_(), T_())
          break
        case 5: {
          const mid = (val(ix, iz) + val(ix + 1, iz) + val(ix + 1, iz + 1) + val(ix, iz + 1)) * 0.25
          if (mid >= threshold) {
            link(L_(), T_())
            link(R_(), B_())
          } else {
            link(L_(), B_())
            link(R_(), T_())
          }
          break
        }
        case 6:
          link(B_(), T_())
          break
        case 7:
          link(L_(), T_())
          break
        case 8:
          link(T_(), L_())
          break
        case 9:
          link(T_(), B_())
          break
        case 10: {
          const mid = (val(ix, iz) + val(ix + 1, iz) + val(ix + 1, iz + 1) + val(ix, iz + 1)) * 0.25
          if (mid >= threshold) {
            link(T_(), R_())
            link(B_(), L_())
          } else {
            link(T_(), L_())
            link(B_(), R_())
          }
          break
        }
        case 11:
          link(T_(), R_())
          break
        case 12:
          link(R_(), L_())
          break
        case 13:
          link(R_(), B_())
          break
        case 14:
          link(B_(), L_())
          break
      }
    }
  }

  const visited = new Set<string>()
  const outers: { ring: Vec2[]; area: number }[] = []
  const holes: { ring: Vec2[]; area: number }[] = []

  const epsX = dx * 1.15
  const epsZ = dz * 1.15
  const pinWall = (x: number, y: number) =>
    Math.abs(x - x0) < epsX ||
    Math.abs(x - x1) < epsX ||
    Math.abs(-y - z0) < epsZ ||
    Math.abs(-y - z1) < epsZ

  for (const start of segNext.keys()) {
    if (visited.has(start)) continue
    const raw: Vec2[] = []
    let cur: string | undefined = start
    let guard = 0
    while (cur && !visited.has(cur) && guard++ < 8000) {
      visited.add(cur)
      const pt = edgePt.get(cur)
      if (pt) raw.push(pt)
      cur = segNext.get(cur)
    }
    if (cur !== start || raw.length < 4) continue
    const smoothed = simplifyCollinear(chaikinSmooth(raw, smoothPasses, pinWall), 0.006)
    if (smoothed.length < 3) continue
    const area = signedArea2D(smoothed)
    if (Math.abs(area) < minArea) continue
    if (area > 0) outers.push({ ring: smoothed, area })
    else holes.push({ ring: smoothed, area })
  }

  outers.sort((a, b) => b.area - a.area)
  const shapes = outers.map((o) => {
    const sh = new T.Shape()
    sh.moveTo(o.ring[0][0], o.ring[0][1])
    for (let i = 1; i < o.ring.length; i++) sh.lineTo(o.ring[i][0], o.ring[i][1])
    sh.closePath()
    return { sh, ring: o.ring, area: o.area }
  })

  for (const h of holes) {
    const sample = h.ring[0]
    let hostIdx = -1
    let hostArea = Infinity
    for (let i = 0; i < shapes.length; i++) {
      if (shapes[i].area < hostArea && pointInPoly(sample[0], sample[1], shapes[i].ring)) {
        hostIdx = i
        hostArea = shapes[i].area
      }
    }
    if (hostIdx >= 0) {
      const path = new T.Path()
      path.moveTo(h.ring[0][0], h.ring[0][1])
      for (let i = 1; i < h.ring.length; i++) path.lineTo(h.ring[i][0], h.ring[i][1])
      path.closePath()
      shapes[hostIdx].sh.holes.push(path)
    }
  }

  return shapes.map((s) => s.sh)
}

// ── Geometry & Silhouette Helpers ────────────────────────────────────────────

function makeMiterRail(
  a0: Vec2,
  a1: Vec2,
  b1: Vec2,
  b0: Vec2,
  yBot: number,
  yTop: number,
): T.BufferGeometry {
  // Quad extruded cleanly between yBot and yTop with mitered ends (zero Z-fighting!)
  const shape = new T.Shape()
  shape.moveTo(a0[0], -a0[1])
  shape.lineTo(a1[0], -a1[1])
  shape.lineTo(b1[0], -b1[1])
  shape.lineTo(b0[0], -b0[1])
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, { depth: yTop - yBot, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, yBot, 0)
  return geo
}

/** Merge multiple non-indexed ExtrudeGeometries while preserving 2-material groups [0=caps, 1=cut edges]. */
function mergeExtrudedTwoMat(geos: T.BufferGeometry[]): T.BufferGeometry {
  if (geos.length === 1) return geos[0]
  const capP: number[] = []
  const capN: number[] = []
  const capU: number[] = []
  const edgeP: number[] = []
  const edgeN: number[] = []
  const edgeU: number[] = []

  for (const raw of geos) {
    const g = raw.index ? raw.toNonIndexed() : raw
    const pos = g.attributes.position
    const norm = g.attributes.normal
    const uv = g.attributes.uv
    const groups = g.groups.length ? g.groups : [{ start: 0, count: pos.count, materialIndex: 0 }]
    for (const grp of groups) {
      const isEdge = (grp.materialIndex ?? 0) === 1
      const dstP = isEdge ? edgeP : capP
      const dstN = isEdge ? edgeN : capN
      const dstU = isEdge ? edgeU : capU
      const end = Math.min(pos.count, grp.start + grp.count)
      for (let i = grp.start; i < end; i++) {
        dstP.push(pos.getX(i), pos.getY(i), pos.getZ(i))
        dstN.push(norm.getX(i), norm.getY(i), norm.getZ(i))
        dstU.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
      }
    }
    if (g !== raw) g.dispose()
    raw.dispose()
  }

  const capVerts = capP.length / 3
  const edgeVerts = edgeP.length / 3
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute([...capP, ...edgeP], 3))
  out.setAttribute('normal', new T.Float32BufferAttribute([...capN, ...edgeN], 3))
  out.setAttribute('uv', new T.Float32BufferAttribute([...capU, ...edgeU], 2))
  if (capVerts > 0) out.addGroup(0, capVerts, 0)
  if (edgeVerts > 0) out.addGroup(capVerts, edgeVerts, 1)
  return out
}

/** Normalize mixed geometries (ExtrudeGeometry + BoxGeometry/CylinderGeometry) for safe merging. */
function mergeClean(geos: T.BufferGeometry[]): T.BufferGeometry {
  const norm = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g
    if (!ni.attributes.uv) {
      ni.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((ni.attributes.position.count) * 2), 2))
    }
    if (!ni.attributes.normal) ni.computeVertexNormals()
    ni.clearGroups()
    if (ni !== g) g.dispose()
    return ni
  })
  const merged = mergeGeometries(norm, false)!
  norm.forEach((g) => g.dispose())
  return merged
}

function addMiteredPerimeterFrame(
  group: T.Group,
  xMinIn: number,
  xMaxIn: number,
  zMinIn: number,
  zMaxIn: number,
  thick: number,
  yBot: number,
  yTopNorth: number,
  yTopSouth: number,
  yTopWest: number,
  yTopEast: number,
  mat: T.Material,
  cast = true,
) {
  const xMinOut = xMinIn - thick
  const xMaxOut = xMaxIn + thick
  const zMinOut = zMinIn - thick
  const zMaxOut = zMaxIn + thick

  const nwI: Vec2 = [xMinIn, zMinIn]
  const neI: Vec2 = [xMaxIn, zMinIn]
  const seI: Vec2 = [xMaxIn, zMaxIn]
  const swI: Vec2 = [xMinIn, zMaxIn]

  const nwO: Vec2 = [xMinOut, zMinOut]
  const neO: Vec2 = [xMaxOut, zMinOut]
  const seO: Vec2 = [xMaxOut, zMaxOut]
  const swO: Vec2 = [xMinOut, zMaxOut]

  const rails: [Vec2, Vec2, Vec2, Vec2, number][] = [
    [nwO, neO, neI, nwI, yTopNorth], // North
    [swI, seI, seO, swO, yTopSouth], // South
    [nwO, nwI, swI, swO, yTopWest], // West
    [neI, neO, seO, seI, yTopEast], // East
  ]
  const geos = rails.map(([p0, p1, p2, p3, top]) => makeMiterRail(p0, p1, p2, p3, yBot, top))
  const merged = mergeGeometries(geos)!
  geos.forEach((g) => g.dispose())
  const mesh = new T.Mesh(merged, mat)
  mesh.castShadow = cast
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

/** Pierced traditional swirling cloud-scroll cutout (xiangyun / kirie negative space). */
function makeCloudCutout(cx: number, cy: number, rx: number, ry: number, flip = 1): T.Path {
  const path = new T.Path()
  const pts: Vec2[] = []
  const n = 28
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    // Sculpted triple-lobe flowing cloud ribbon with delicate tapered scroll tail
    const lobe =
      1 +
      0.24 * Math.sin(t * 2 + flip * 0.5) +
      0.16 * Math.cos(t * 3 - flip * 0.4) -
      0.1 * Math.sin(t)
    const x = cx + Math.cos(t) * rx * (0.94 + 0.14 * Math.cos(t * 2))
    const y = cy + Math.sin(t) * ry * lobe * (Math.sin(t) > 0 ? 1.15 : 0.62)
    pts.push([x, y])
  }
  // Ensure CW winding for Shape holes
  if (signedArea2D(pts) > 0) pts.reverse()
  path.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1])
  path.closePath()
  return path
}

/** Tiny laser-cut 4-point diamond starlight pinhole. */
function makeStarCutout(cx: number, cy: number, r: number): T.Path {
  const path = new T.Path()
  const pts: Vec2[] = []
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const rad = i % 2 === 0 ? r : r * 0.34
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
  }
  if (signedArea2D(pts) > 0) pts.reverse()
  path.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1])
  path.closePath()
  return path
}

/** Soft-gradient warm-amber LED backlight sheet matching the asymmetric curtain silhouette. */
function makeBacklightSheet(
  span0: number,
  span1: number,
  yBot: number,
  heightFn: (u: number) => number,
  isWest: boolean,
  fixedCoord: number,
  uniforms: { uDusk: { value: number }; uTime: { value: number } },
  dayOpacity: number,
  duskOpacity: number,
  warmHex: string,
  topHex: string,
): T.Mesh {
  const segs = 64
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []

  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const s = span0 + (span1 - span0) * u
    const hTop = Math.max(yBot + 0.12, heightFn(u))
    for (let row = 0; row <= 1; row++) {
      const y = row === 0 ? yBot : hTop
      if (isWest) pos.push(fixedCoord, y, s)
      else pos.push(s, y, fixedCoord)
      uv.push(u, row)
    }
    if (i < segs) {
      const a = i * 2
      idx.push(a, a + 2, a + 3, a, a + 3, a + 1)
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uDusk: uniforms.uDusk,
      uTime: uniforms.uTime,
      uColorBot: { value: color(warmHex).clone() },
      uColorTop: { value: color(topHex).clone() },
      uDayOp: { value: dayOpacity },
      uDuskOp: { value: duskOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk, uTime, uDayOp, uDuskOp;
      uniform vec3 uColorBot, uColorTop;
      varying vec2 vUv;
      void main() {
        float sideFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float baseSoft = smoothstep(0.0, 0.09, vUv.y);
        float topFade = pow(1.0 - smoothstep(0.06, 0.98, vUv.y), 1.55);
        float ledCore = exp(-pow((vUv.y - 0.14) * 3.1, 2.0));
        float pulse = 0.96 + 0.04 * sin(uTime * 1.25 + vUv.x * 4.2);
        vec3 col = mix(uColorBot, uColorTop, smoothstep(0.05, 0.82, vUv.y));
        float alpha = sideFade * baseSoft * (topFade * 0.72 + ledCore * 0.42) * mix(uDayOp, uDuskOp, uDusk) * pulse;
        gl_FragColor = vec4(col * (1.0 + uDusk * 0.35), clamp(alpha, 0.0, 0.95));
      }
    `,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.renderOrder = 3
  return mesh
}

// ── Artisanal Flat-Faceted Origami Geometries ────────────────────────────────

/** Sharp-creased 4-sided diamond origami cypress tier (non-indexed for crisp fold facets). */
function buildOrigamiDiamondConeGeo(): T.BufferGeometry {
  const pos: number[] = []
  const n = 4
  const hTop = 0.62
  const hMid = -0.06
  const hBot = -0.38
  const rMid = 0.56
  const rBot = 0.16

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c)
  }
  for (let i = 0; i < n; i++) {
    const a0 = (i * Math.PI * 2) / n
    const a1 = ((i + 1) * Math.PI * 2) / n
    const am = (a0 + a1) * 0.5
    const p0: [number, number, number] = [Math.cos(a0) * rMid, hMid, Math.sin(a0) * rMid]
    const p1: [number, number, number] = [Math.cos(a1) * rMid, hMid, Math.sin(a1) * rMid]
    // Subtle pinched valley fold along each side face
    const pm: [number, number, number] = [Math.cos(am) * (rMid * 0.74), hMid + 0.06, Math.sin(am) * (rMid * 0.74)]
    const b0: [number, number, number] = [Math.cos(a0) * rBot, hBot, Math.sin(a0) * rBot]
    const b1: [number, number, number] = [Math.cos(a1) * rBot, hBot, Math.sin(a1) * rBot]
    const apex: [number, number, number] = [0, hTop, 0]
    pushTri(apex, p1, pm)
    pushTri(apex, pm, p0)
    pushTri(p0, pm, b0)
    pushTri(pm, p1, b1)
    pushTri(pm, b1, b0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.computeVertexNormals()
  return g
}

/** Accordion-pleated 16-point faceted origami umbrella canopy for pines & ginkgos. */
function buildOrigamiUmbrellaGeo(): T.BufferGeometry {
  const pos: number[] = []
  const ribs = 8
  const n = ribs * 2
  const rOuter = 0.62
  const rInner = 0.44
  const rUnder = 0.18
  const yApex = 0.34
  const yRimOut = -0.05
  const yRimIn = 0.06
  const yUnder = -0.22

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c)
  }
  const rim: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const ang = (i * Math.PI * 2) / n
    const outer = i % 2 === 0
    const r = outer ? rOuter : rInner
    const y = outer ? yRimOut : yRimIn
    rim.push([Math.cos(ang) * r, y, Math.sin(ang) * r])
  }
  const apex: [number, number, number] = [0, yApex, 0]
  const baseCenter: [number, number, number] = [0, yUnder, 0]
  for (let i = 0; i < n; i++) {
    const a = rim[i]
    const b = rim[(i + 1) % n]
    const angA = (i * Math.PI * 2) / n
    const angB = ((i + 1) * Math.PI * 2) / n
    const uA: [number, number, number] = [Math.cos(angA) * rUnder, yUnder, Math.sin(angA) * rUnder]
    const uB: [number, number, number] = [Math.cos(angB) * rUnder, yUnder, Math.sin(angB) * rUnder]
    pushTri(apex, b, a)
    pushTri(a, b, uB)
    pushTri(a, uB, uA)
    pushTri(baseCenter, uA, uB)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.computeVertexNormals()
  return g
}

/** Delicate 6-petal folded origami blossom rosette for campus shrubs. */
function buildOrigamiBlossomGeo(): T.BufferGeometry {
  const pos: number[] = []
  const petals = 6
  const n = petals * 2
  const rTip = 0.62
  const rVal = 0.32
  const yTip = 0.24
  const yVal = 0.04
  const yCenter = 0.12
  const yBot = -0.26

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c)
  }
  const ring: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const ang = (i * Math.PI * 2) / n
    const tip = i % 2 === 0
    ring.push([Math.cos(ang) * (tip ? rTip : rVal), tip ? yTip : yVal, Math.sin(ang) * (tip ? rTip : rVal)])
  }
  const topC: [number, number, number] = [0, yCenter, 0]
  const botC: [number, number, number] = [0, yBot, 0]
  for (let i = 0; i < n; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    pushTri(topC, b, a)
    pushTri(botC, a, b)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.computeVertexNormals()
  return g
}

/** Articulated 3D Origami Crane (Orizuru): faceted diamond torso + upturned neck/head + pleated tail + hinged multi-fold wings. */
function buildOrigamiCraneGeos() {
  const makeMeshGeo = (tris: [number, number, number][][]) => {
    const pos: number[] = []
    for (const [a, b, c] of tris) pos.push(...a, ...b, ...c)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    return g
  }

  // Crane faces +Z (forward), dorsal crease along +Y, wings along ±X.
  const apex: [number, number, number] = [0, 0.12, 0.02]
  const keel: [number, number, number] = [0, -0.09, 0.03]
  const chest: [number, number, number] = [0, -0.02, 0.24]
  const rump: [number, number, number] = [0, -0.01, -0.22]
  const sideL: [number, number, number] = [-0.11, 0.02, 0.02]
  const sideR: [number, number, number] = [0.11, 0.02, 0.02]

  // Slim upturned folded neck & pointed origami head/beak
  const neckTop: [number, number, number] = [0, 0.25, 0.36]
  const neckL: [number, number, number] = [-0.032, 0.05, 0.21]
  const neckR: [number, number, number] = [0.032, 0.05, 0.21]
  const headCrown: [number, number, number] = [0, 0.29, 0.39]
  const beakTip: [number, number, number] = [0, 0.21, 0.50]

  // Pleated upturned origami tail
  const tailTip: [number, number, number] = [0, 0.27, -0.44]
  const tailL: [number, number, number] = [-0.034, 0.05, -0.19]
  const tailR: [number, number, number] = [0.034, 0.05, -0.19]

  const bodyTris: [number, number, number][][] = [
    // Faceted 3D diamond body
    [apex, sideL, chest],
    [apex, chest, sideR],
    [apex, rump, sideL],
    [apex, sideR, rump],
    [keel, chest, sideL],
    [keel, sideR, chest],
    [keel, sideL, rump],
    [keel, rump, sideR],
    // Folded neck (double-sided prism)
    [chest, neckTop, neckL],
    [chest, neckR, neckTop],
    [neckL, neckTop, apex],
    [neckR, apex, neckTop],
    // Folded origami head & downward beak
    [neckTop, beakTip, [0.02, 0.24, 0.39]],
    [neckTop, [-0.02, 0.24, 0.39], beakTip],
    [headCrown, [0.02, 0.24, 0.39], beakTip],
    [headCrown, beakTip, [-0.02, 0.24, 0.39]],
    [headCrown, neckTop, [0.02, 0.24, 0.39]],
    [headCrown, [-0.02, 0.24, 0.39], neckTop],
    // Pleated upturned tail
    [rump, tailL, tailTip],
    [rump, tailTip, tailR],
    [tailL, apex, tailTip],
    [tailR, tailTip, apex],
  ]

  // Hinged multi-fold swept wing (s = +1 right wing, s = -1 left wing), hinged at X = 0!
  const makeWing = (s: 1 | -1) => {
    const rootFront: [number, number, number] = [s * 0.05, 0.04, 0.14]
    const rootBack: [number, number, number] = [s * 0.05, 0.03, -0.15]
    const foldFront: [number, number, number] = [s * 0.29, 0.11, 0.09]
    const foldBack: [number, number, number] = [s * 0.27, 0.08, -0.13]
    const tip: [number, number, number] = [s * 0.62, 0.02, -0.08]
    const tris: [number, number, number][][] =
      s > 0
        ? [
            // Top surface
            [rootFront, foldFront, foldBack],
            [rootFront, foldBack, rootBack],
            [foldFront, tip, foldBack],
            // Bottom surface (crisp double-sided paper lighting)
            [rootFront, foldBack, foldFront],
            [rootFront, rootBack, foldBack],
            [foldFront, foldBack, tip],
          ]
        : [
            [rootFront, foldBack, foldFront],
            [rootFront, rootBack, foldBack],
            [foldFront, foldBack, tip],
            [rootFront, foldFront, foldBack],
            [rootFront, foldBack, rootBack],
            [foldFront, tip, foldBack],
          ]
    return makeMeshGeo(tris)
  }

  return {
    body: makeMeshGeo(bodyTris),
    leftWing: makeWing(-1),
    rightWing: makeWing(1),
  }
}

// ── Main World Builder ───────────────────────────────────────────────────────

export function buildPapercutWorld(k: Kit, plants: Plant[], depth: T.MeshDepthMaterial): WorldHandle {
  const group = new T.Group()
  group.name = 'papercut-world'

  const textures: T.Texture[] = []
  const walnutTex = makeWalnutTexture()
  const paperTex = makeCardstockTexture()
  textures.push(walnutTex, paperTex)

  const duskUniform = { value: 0 }
  const timeUniform = { value: 0 }

  // Inner tray encloses the entire campus with clean clearance on all 4 sides
  // Campus bounds: X [-7.14..7.11], Z [-5.72..5.74]
  const xInMin = -7.84
  const xInMax = 7.76
  const zInMin = -6.35
  const zInMax = 6.05
  const innerW = xInMax - xInMin // 15.60
  const innerD = zInMax - zInMin // 12.40
  const cx = (xInMin + xInMax) * 0.5 // -0.04
  const cz = (zInMin + zInMax) * 0.5 // -0.15
  const rimThick = 0.40 // Outer box: 16.40 x 13.20

  // ── 1. Beveled Dark-Walnut & Antique-Brass Museum Shadowbox Frame ──────────
  const woodOuterMat = new T.MeshStandardMaterial({
    map: walnutTex,
    color: color('#FFFFFF'),
    roughness: 0.52,
    metalness: 0.06,
  })
  const woodInnerMat = new T.MeshStandardMaterial({
    map: walnutTex,
    color: color('#C8A286'),
    roughness: 0.58,
    metalness: 0.05,
  })
  const brassMat = new T.MeshStandardMaterial({
    color: color('#D4A858'),
    roughness: 0.28,
    metalness: 0.80,
  })

  // Solid walnut base slab seated cleanly from y=-0.34 up to y=-0.272 (above shadow plane at -0.28)
  const baseSlab = new T.Mesh(new T.BoxGeometry(innerW + rimThick * 2, 0.072, innerD + rimThick * 2), woodOuterMat)
  baseSlab.position.set(cx, -0.308, cz)
  baseSlab.castShadow = true
  baseSlab.receiveShadow = true
  group.add(baseSlab)

  // Outer mitered walnut walls: low beveled East & South gallery rim (y=+0.12), taller North & West backdrop cradle (y=+0.28)
  addMiteredPerimeterFrame(
    group,
    xInMin - 0.10,
    xInMax + 0.10,
    zInMin - 0.10,
    zInMax + 0.10,
    rimThick - 0.10,
    -0.34,
    0.28,
    0.12,
    0.28,
    0.12,
    woodOuterMat,
    true,
  )

  // Recessed mitered inner step molding (beveled picture-frame rabbet)
  addMiteredPerimeterFrame(
    group,
    xInMin,
    xInMax,
    zInMin,
    zInMax,
    0.105,
    -0.274,
    0.16,
    0.055,
    0.16,
    0.055,
    woodInnerMat,
    true,
  )

  // Razor-thin gleaming antique-brass inner inlay fillet hugging the inner perimeter
  addMiteredPerimeterFrame(
    group,
    xInMin - 0.015,
    xInMax + 0.015,
    zInMin - 0.015,
    zInMax + 0.015,
    0.036,
    -0.02,
    0.185,
    0.082,
    0.185,
    0.082,
    brassMat,
    false,
  )

  // Sleek L-shaped antique-brass corner inlays & tiny corner rivets at all 4 miters
  const brassCornerGeos: T.BufferGeometry[] = []
  const xOutMin = xInMin - rimThick
  const xOutMax = xInMax + rimThick
  const zOutMin = zInMin - rimThick
  const zOutMax = zInMax + rimThick
  const corners: [number, number, number, number, number][] = [
    [xOutMin, zOutMin, 1, 1, 0.28], // NW
    [xOutMax, zOutMin, -1, 1, 0.28], // NE
    [xOutMin, zOutMax, 1, -1, 0.28], // SW
    [xOutMax, zOutMax, -1, -1, 0.12], // SE
  ]
  for (const [bx, bz, dxS, dzS, topY] of corners) {
    const legLen = 0.88
    const legW = 0.12
    const h = topY + 0.34 + 0.028
    const midY = (topY + 0.028 - 0.34) * 0.5
    // X-arm + Z-arm L-bracket hugging the mitered corner
    brassCornerGeos.push(
      new T.BoxGeometry(legLen, h, legW).translate(bx + dxS * (legLen * 0.5 - 0.02), midY, bz - dzS * 0.02),
    )
    brassCornerGeos.push(
      new T.BoxGeometry(legW, h, legLen).translate(bx - dxS * 0.02, midY, bz + dzS * (legLen * 0.5 - 0.02)),
    )
    // Top mitered brass corner cap & rivet studs
    brassCornerGeos.push(
      new T.BoxGeometry(0.46, 0.026, 0.46).translate(bx + dxS * 0.20, topY + 0.018, bz + dzS * 0.20),
    )
    for (const [rx, rz] of [
      [0.64, 0.18],
      [0.18, 0.64],
    ]) {
      brassCornerGeos.push(
        new T.CylinderGeometry(0.032, 0.036, 0.034, 8).translate(bx + dxS * rx, topY + 0.024, bz + dzS * rz),
      )
    }
  }
  const brassCornersMesh = new T.Mesh(mergeClean(brassCornerGeos), brassMat)
  brassCornersMesh.castShadow = true
  brassCornersMesh.receiveShadow = true
  group.add(brassCornersMesh)

  // ── 2. 8 Stepped Organic Omoshiro Topographic Cardstock Strata (ZERO Dead Space) ──
  const perimW: Vec2[] = survey.perimeter.map(([x, z]) => [(x - 980) / 115, (z - 840) / 115])
  const gridNX = 88
  const gridNZ = 70
  const strataField = new Float32Array((gridNX + 1) * (gridNZ + 1))

  for (let iz = 0; iz <= gridNZ; iz++) {
    const z = zInMin + (iz / gridNZ) * innerD
    for (let ix = 0; ix <= gridNX; ix++) {
      const x = xInMin + (ix / gridNX) * innerW
      // Clamp outer 1-cell border strictly negative so every Marching-Squares contour closes along the tray walls
      if (ix === 0 || ix === gridNX || iz === 0 || iz === gridNZ) {
        strataField[iz * (gridNX + 1) + ix] = -1.0
        continue
      }
      const sd = signedDistPoly(x, z, perimW)
      // Organic hand-cut wave undulation for natural topographic relief
      const wave =
        0.075 * Math.sin(x * 0.62 + z * 0.44 + 0.4) +
        0.055 * Math.cos(x * 0.41 - z * 0.78) +
        0.032 * Math.sin((x + z) * 1.05)

      // 1) Campus stepped plateau & sweeping outward concentric contours
      let h = sd >= 0 ? 1.0 : Math.exp((sd + wave * 0.9) / 1.55)

      // 2) NW corner sweeping Sichuan terraced foothills filling the upper-left corner seamlessly
      const dNW = Math.hypot((x - (-7.55)) * 0.72, (z - (-5.95)) * 0.82)
      const nwTerrace = Math.max(0, 0.94 - dNW * 0.145 + 0.08 * Math.sin(x * 0.55 - z * 0.65))
      h = smoothMax(h, nwTerrace, 0.22)

      // 3) SE corner graceful Omoshiro wave-contour amphitheater filling the lower-right corner
      const dSE = Math.hypot((x - 7.35) * 0.76, (z - 5.55) * 0.84)
      const seTerrace = Math.max(0, 0.82 - dSE * 0.145 + 0.085 * Math.sin(x * 0.58 + z * 0.52 - 0.7))
      h = smoothMax(h, seTerrace, 0.24)

      // 4) SW & NE corner terraced contour shelves for balanced 360-degree craft
      const dSW = Math.hypot((x - (-7.5)) * 0.85, (z - 5.7) * 0.85)
      const swTerrace = Math.max(0, 0.76 - dSW * 0.19 + 0.06 * Math.cos(x * 0.7 + z * 0.6))
      h = smoothMax(h, swTerrace, 0.20)

      const dNE = Math.hypot((x - 7.55) * 0.85, (z - (-5.95)) * 0.85)
      const neTerrace = Math.max(0, 0.82 - dNE * 0.19 + 0.06 * Math.sin(x * 0.7 - z * 0.5))
      h = smoothMax(h, neTerrace, 0.20)

      strataField[iz * (gridNX + 1) + ix] = Math.min(1.0, Math.max(0.01, h))
    }
  }

  // 8 stepped strata: warm gradient from toasted kraft (#C9B293) through cream (#EDE0CC) to museum ivory (#FBF6EC)
  const strataPalette: [string, string][] = [
    ['#C9B293', '#A28662'],
    ['#D3BF9F', '#AE926D'],
    ['#DECBA9', '#B99E79'],
    ['#E6D6BC', '#C3AA87'],
    ['#EDE0CC', '#CBB594'],
    ['#F3E9D8', '#D3BF9F'],
    ['#F8F1E4', '#DBC8AA'],
    ['#FBF6EC', '#E0CEB1'],
  ]
  const strataThresholds = [0.0, 0.17, 0.30, 0.43, 0.56, 0.68, 0.80, 0.91]
  const strataBaseY = -0.272
  const strataStepY = 0.034
  const strataSheetH = 0.029 // 0.005 recessed shadow reveal groove between stacked cardstock sheets!

  // Stratum 0: Full bottom toasted-kraft sheet filling 100% of the inner tray
  const s0TopMat = new T.MeshLambertMaterial({ map: paperTex, color: color(strataPalette[0][0]) })
  const s0SideMat = new T.MeshLambertMaterial({ color: color(strataPalette[0][1]) })
  const s0Mesh = new T.Mesh(
    new T.BoxGeometry(innerW - 0.01, strataSheetH, innerD - 0.01),
    [s0SideMat, s0SideMat, s0TopMat, s0SideMat, s0SideMat, s0SideMat],
  )
  s0Mesh.position.set(cx, strataBaseY + strataSheetH * 0.5, cz)
  s0Mesh.receiveShadow = true
  group.add(s0Mesh)

  // Strata 1..7: Organically curved stepped Omoshiro cardstock contours filling all corners & hugging campus
  for (let i = 1; i < 8; i++) {
    const shapes = extractContourShapes(
      strataField,
      gridNX,
      gridNZ,
      xInMin,
      xInMax,
      zInMin,
      zInMax,
      strataThresholds[i],
      2,
      0.04,
    )
    if (!shapes.length) continue
    const geos = shapes.map((sh) => {
      const g = new T.ExtrudeGeometry(sh, { depth: strataSheetH, bevelEnabled: false, curveSegments: 8 })
      g.rotateX(-Math.PI / 2)
      g.translate(0, strataBaseY + i * strataStepY, 0)
      return g
    })
    const merged = mergeExtrudedTwoMat(geos)
    const topMat = new T.MeshLambertMaterial({ map: paperTex, color: color(strataPalette[i][0]) })
    const edgeMat = new T.MeshLambertMaterial({ color: color(strataPalette[i][1]) })
    const mesh = new T.Mesh(merged, [topMat, edgeMat])
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // Two gentle stepped NW foothill paper terraces bridging the ground strata into the North & West theater curtains
  const nwRiseField = new Float32Array((gridNX + 1) * (gridNZ + 1))
  for (let iz = 0; iz <= gridNZ; iz++) {
    const z = zInMin + (iz / gridNZ) * innerD
    for (let ix = 0; ix <= gridNX; ix++) {
      const x = xInMin + (ix / gridNX) * innerW
      if (ix === 0 || ix === gridNX || iz === 0 || iz === gridNZ) {
        nwRiseField[iz * (gridNX + 1) + ix] = -1
        continue
      }
      const sd = signedDistPoly(x, z, perimW)
      if (sd > -0.45) {
        nwRiseField[iz * (gridNX + 1) + ix] = -0.5
        continue
      }
      const dNW = Math.hypot((x - (-7.65)) * 0.75, (z - (-6.05)) * 0.82)
      const val = 1.0 - dNW * 0.21 + 0.06 * Math.sin(x * 0.7 - z * 0.8)
      nwRiseField[iz * (gridNX + 1) + ix] = Math.min(val, (-sd - 0.45) * 0.9)
    }
  }
  for (const [lvl, yOff, topHex, edgeHex] of [
    [0.24, 0.006, '#F7EFE0', '#D7C2A2'],
    [0.48, 0.044, '#EFE2CC', '#CAB391'],
  ] as const) {
    const shapes = extractContourShapes(nwRiseField, gridNX, gridNZ, xInMin, xInMax, zInMin, zInMax, lvl, 2, 0.08)
    if (!shapes.length) continue
    const geos = shapes.map((sh) => {
      const g = new T.ExtrudeGeometry(sh, { depth: 0.032, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      g.translate(0, yOff, 0)
      return g
    })
    const merged = mergeExtrudedTwoMat(geos)
    const mesh = new T.Mesh(merged, [
      new T.MeshLambertMaterial({ map: paperTex, color: color(topHex) }),
      new T.MeshLambertMaterial({ color: color(edgeHex) }),
    ])
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // ── 3. Fine-Art Layered Japanese Pop-Up Theater Backdrop (North -Z & West -X) ──
  // Strictly outside campus perimeter (N < -5.74, W < -7.16), low & airy at NW so "成都理工大学" stays 100% legible!
  const curtainSpecs = [
    {
      zN: -5.80,
      xW: -7.24,
      faceHex: '#FBF5E9',
      edgeHex: '#C5A57E',
      emitScale: 0.05,
      castShadow: true,
    },
    {
      zN: -5.94,
      xW: -7.40,
      faceHex: '#F3E7D2',
      edgeHex: '#B8946B',
      emitScale: 0.14,
      castShadow: true,
    },
    {
      zN: -6.08,
      xW: -7.56,
      faceHex: '#E7D5B9',
      edgeHex: '#A78159',
      emitScale: 0.25,
      castShadow: true,
    },
    {
      zN: -6.22,
      xW: -7.72,
      faceHex: '#D9C3A3',
      edgeHex: '#946E47',
      emitScale: 0.38,
      castShadow: false,
    },
  ]

  // Asymmetric height profiles along North (u = 0 at NW .. u = 1 at NE)
  // Keeping NW (u < 0.28) gracefully low & airy! Rising to sculpted Sichuan peaks behind Central-East!
  const northProfile = (layer: number, u: number): number => {
    const nwDamp = 0.22 + 0.78 * Math.pow(Math.min(1, u / 0.42), 1.35)
    const eastTap = 1.0 - 0.24 * Math.pow(Math.max(0, (u - 0.84) / 0.16), 2)
    if (layer === 0) {
      // Delicate lacy treetop silhouette horizon (fine botanical spire clusters, NOT crude bubbles!)
      const base = 0.26 + 0.52 * nwDamp * eastTap
      const grove =
        0.13 * Math.max(0, Math.sin(u * 29.0 + 0.4)) +
        0.09 * Math.max(0, Math.sin(u * 53.0 - 1.1)) +
        0.055 * Math.abs(Math.sin(u * 91.0)) +
        0.08 * Math.exp(-Math.pow((u - 0.62) * 7.5, 2))
      return base + grove * (0.45 + 0.55 * nwDamp)
    }
    if (layer === 1) {
      // Graceful rolling foothill ridges + tiny Lingnan octagonal pagoda silhouette on eastern saddle (u ~ 0.81)
      let h =
        0.34 +
        (0.95 * Math.sin(u * Math.PI * 0.92) +
          0.42 * Math.exp(-Math.pow((u - 0.48) * 5.2, 2)) +
          0.56 * Math.exp(-Math.pow((u - 0.78) * 5.8, 2)) +
          0.08 * Math.sin(u * 24.0)) *
          nwDamp *
          eastTap
      // Delicate stepped 2-tier pagoda silhouette perched at u ≈ 0.805
      const dp = Math.abs(u - 0.805)
      if (dp < 0.032) {
        const tier = dp < 0.005 ? 0.34 : dp < 0.017 ? 0.24 : 0.13
        h += tier
      }
      return h
    }
    if (layer === 2) {
      // Dramatic asymmetric twin mountain peaks framing the celestial saddle at u ≈ 0.73
      const peakC = 1.55 * Math.exp(-Math.pow((u - 0.57) * 5.4, 2))
      const peakE = 1.88 * Math.exp(-Math.pow((u - 0.85) * 6.0, 2))
      const ridge = 0.28 * Math.sin(u * 13.5 - 0.8) + 0.11 * Math.cos(u * 27.0)
      return (0.42 + (0.68 + peakC + peakE + ridge) * nwDamp) * eastTap
    }
    // Layer 3: Backmost far celestial peak + cradling moon valley at u ≈ 0.725
    const peakFar1 = 1.62 * Math.exp(-Math.pow((u - 0.53) * 5.2, 2))
    const peakFar2 = 2.05 * Math.exp(-Math.pow((u - 0.88) * 5.6, 2))
    const farSlope = 0.78 * Math.sin(u * Math.PI * 0.86)
    return (0.46 + (farSlope + peakFar1 + peakFar2 + 0.09 * Math.sin(u * 19.0)) * nwDamp) * eastTap
  }

  // Asymmetric height profiles along West (u = 0 at NW .. u = 1 at SW)
  // Whisper-low near NW (u < 0.32) for 100% title clarity, rolling softly at mid-West, tapering cleanly to SW corner!
  const westProfile = (layer: number, u: number): number => {
    const nwLow = 0.24 + 0.76 * Math.pow(Math.min(1, u / 0.38), 1.45)
    const swTaper = 1.0 - Math.pow(Math.max(0, (u - 0.68) / 0.32), 1.6) * 0.78
    if (layer === 0) {
      const base = 0.24 + 0.44 * nwLow * swTaper
      const trees =
        0.10 * Math.max(0, Math.sin(u * 26.0 + 0.7)) +
        0.07 * Math.max(0, Math.sin(u * 48.0)) +
        0.045 * Math.abs(Math.cos(u * 82.0))
      return base + trees * nwLow * swTaper
    }
    if (layer === 1) {
      const hill = 0.82 * Math.exp(-Math.pow((u - 0.58) * 3.8, 2)) + 0.32 * Math.exp(-Math.pow((u - 0.76) * 5.0, 2))
      return 0.30 + (0.34 + hill + 0.06 * Math.sin(u * 21.0)) * nwLow * swTaper
    }
    if (layer === 2) {
      const peak = 1.18 * Math.exp(-Math.pow((u - 0.62) * 3.6, 2)) + 0.48 * Math.exp(-Math.pow((u - 0.44) * 4.8, 2))
      return 0.36 + (0.42 + peak + 0.07 * Math.cos(u * 18.0)) * nwLow * swTaper
    }
    const peakFar = 1.38 * Math.exp(-Math.pow((u - 0.64) * 3.5, 2)) + 0.56 * Math.exp(-Math.pow((u - 0.42) * 4.5, 2))
    return 0.42 + (0.46 + peakFar + 0.06 * Math.sin(u * 15.0)) * nwLow * swTaper
  }

  const curtainMats: { mat: T.MeshStandardMaterial; emitScale: number }[] = []
  const curtainDepth = 0.022
  const curtainYBot = -0.04

  curtainSpecs.forEach((spec, li) => {
    const faceMat = new T.MeshStandardMaterial({
      map: paperTex,
      color: color(spec.faceHex),
      emissive: color('#F29538'),
      emissiveIntensity: 0.02,
      roughness: 0.86,
      metalness: 0.0,
    })
    const edgeMat = new T.MeshStandardMaterial({
      color: color(spec.edgeHex),
      emissive: color('#D87320'),
      emissiveIntensity: 0.02,
      roughness: 0.90,
      metalness: 0.0,
    })
    curtainMats.push({ mat: faceMat, emitScale: spec.emitScale })
    curtainMats.push({ mat: edgeMat, emitScale: spec.emitScale * 0.65 })

    // 1) North Curtain spanning x from spec.xW to xInMax
    const nSpan = xInMax - spec.xW
    const nShape = new T.Shape()
    const nSamples = 148
    nShape.moveTo(0, curtainYBot)
    nShape.lineTo(nSpan, curtainYBot)
    for (let i = nSamples; i >= 0; i--) {
      const u = i / nSamples
      nShape.lineTo(u * nSpan, northProfile(li, u))
    }
    nShape.closePath()

    // Pierced delicate kirie negative-space cutouts (clouds & starlight pinholes) so amber backlight shines through!
    if (li === 0) {
      for (const [u, y, rx, ry, fl] of [
        [0.46, 0.36, 0.72, 0.10, 1],
        [0.67, 0.44, 0.85, 0.11, -1],
        [0.86, 0.40, 0.62, 0.095, 1],
      ]) {
        const top = northProfile(0, u)
        if (y + ry + 0.10 < top) nShape.holes.push(makeCloudCutout(u * nSpan, y, rx, ry, fl))
      }
    } else if (li === 1) {
      for (const [u, y, rx, ry, fl] of [
        [0.36, 0.56, 0.78, 0.13, 1],
        [0.52, 0.88, 0.94, 0.14, -1],
        [0.68, 0.72, 0.84, 0.13, 1],
        [0.85, 0.92, 0.74, 0.12, -1],
        [0.92, 0.52, 0.52, 0.10, 1],
      ]) {
        const top = northProfile(1, u)
        if (y + ry + 0.14 < top) nShape.holes.push(makeCloudCutout(u * nSpan, y, rx, ry, fl))
      }
    } else if (li === 2) {
      for (const [u, y, rx, ry, fl] of [
        [0.56, 1.48, 0.96, 0.14, 1],
        [0.72, 1.08, 0.82, 0.13, -1],
        [0.85, 1.56, 0.88, 0.14, 1],
      ]) {
        const top = northProfile(2, u)
        if (y + ry + 0.16 < top) nShape.holes.push(makeCloudCutout(u * nSpan, y, rx, ry, fl))
      }
      for (const [u, y, r] of [
        [0.59, 1.98, 0.075],
        [0.83, 2.08, 0.085],
        [0.88, 1.92, 0.065],
      ]) {
        if (y + r + 0.14 < northProfile(2, u)) nShape.holes.push(makeStarCutout(u * nSpan, y, r))
      }
    } else if (li === 3) {
      for (const [u, y, rx, ry, fl] of [
        [0.53, 1.88, 0.92, 0.14, -1],
        [0.88, 2.02, 0.86, 0.14, 1],
      ]) {
        if (y + ry + 0.16 < northProfile(3, u)) nShape.holes.push(makeCloudCutout(u * nSpan, y, rx, ry, fl))
      }
      for (const [u, y, r] of [
        [0.50, 2.25, 0.08],
        [0.56, 2.38, 0.065],
        [0.86, 2.48, 0.085],
        [0.91, 2.32, 0.07],
      ]) {
        if (y + r + 0.14 < northProfile(3, u)) nShape.holes.push(makeStarCutout(u * nSpan, y, r))
      }
    }

    const nGeo = new T.ExtrudeGeometry(nShape, {
      depth: curtainDepth,
      bevelEnabled: false,
      curveSegments: 6,
    })
    nGeo.translate(spec.xW, 0, spec.zN - curtainDepth * 0.5)
    const nMesh = new T.Mesh(nGeo, [faceMat, edgeMat])
    nMesh.castShadow = spec.castShadow
    nMesh.receiveShadow = true
    group.add(nMesh)

    // 2) West Curtain spanning z from spec.zN to zInMax
    const wSpan = zInMax - spec.zN
    const wShape = new T.Shape()
    const wSamples = 116
    wShape.moveTo(0, curtainYBot)
    wShape.lineTo(wSpan, curtainYBot)
    for (let i = wSamples; i >= 0; i--) {
      const u = i / wSamples
      wShape.lineTo(u * wSpan, westProfile(li, u))
    }
    wShape.closePath()

    if (li === 1) {
      for (const [u, y, rx, ry, fl] of [
        [0.56, 0.62, 0.72, 0.11, 1],
        [0.74, 0.48, 0.58, 0.095, -1],
      ]) {
        if (y + ry + 0.12 < westProfile(1, u)) wShape.holes.push(makeCloudCutout(u * wSpan, y, rx, ry, fl))
      }
    } else if (li === 2) {
      for (const [u, y, rx, ry, fl] of [
        [0.45, 0.78, 0.68, 0.11, -1],
        [0.64, 0.96, 0.78, 0.12, 1],
      ]) {
        if (y + ry + 0.14 < westProfile(2, u)) wShape.holes.push(makeCloudCutout(u * wSpan, y, rx, ry, fl))
      }
    }

    const wGeo = new T.ExtrudeGeometry(wShape, {
      depth: curtainDepth,
      bevelEnabled: false,
      curveSegments: 6,
    })
    // Rotate so local +X maps to world +Z and depth maps to world +X
    wGeo.rotateY(-Math.PI / 2)
    wGeo.translate(spec.xW + curtainDepth * 0.5, 0, spec.zN)
    const wMesh = new T.Mesh(wGeo, [faceMat, edgeMat])
    // Keep West sheets shadow-neutral so the sun from (-5,12,7) never casts a dark curtain across West campus!
    wMesh.castShadow = false
    wMesh.receiveShadow = true
    group.add(wMesh)
  })

  // Delicate floating carved kirie cloud ribbons suspended gently in the Eastern celestial sky
  const skyCloudMat = new T.MeshStandardMaterial({
    map: paperTex,
    color: color('#FBF3E4'),
    emissive: color('#F4A242'),
    emissiveIntensity: 0.04,
    roughness: 0.85,
  })
  curtainMats.push({ mat: skyCloudMat, emitScale: 0.30 })
  for (const [cxCloud, cyCloud, zCloud, rx, ry] of [
    [1.45, 2.38, -6.13, 0.82, 0.15],
    [5.65, 2.66, -6.14, 0.74, 0.13],
    [3.55, 1.98, -6.01, 0.95, 0.14],
  ]) {
    const sh = new T.Shape()
    const n = 28
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2
      const lobe = 1 + 0.24 * Math.sin(t * 2 + 0.4) + 0.15 * Math.cos(t * 3)
      const px = Math.cos(t) * rx * (0.94 + 0.12 * Math.cos(t * 2))
      const py = Math.sin(t) * ry * lobe * (Math.sin(t) > 0 ? 1.12 : 0.58)
      if (i === 0) sh.moveTo(px, py)
      else sh.lineTo(px, py)
    }
    sh.closePath()
    const cg = new T.ExtrudeGeometry(sh, { depth: 0.020, bevelEnabled: false })
    cg.translate(cxCloud, cyCloud, zCloud)
    const cm = new T.Mesh(cg, skyCloudMat)
    group.add(cm)
  }

  // Carved 3D Paper-Cut Crescent Moon rising behind East-Central skyline (x=3.55, y=2.62, z=-6.13)
  const moonPos = new T.Vector3(3.55, 2.62, -6.13)
  const moonShape = new T.Shape()
  const rOut = 0.54
  const rIn = 0.46
  const offX = 0.21
  const offY = 0.09
  // Build crisp sharp-horned waxing crescent by intersecting outer circle and offset inner circle
  const moonPts: Vec2[] = []
  const mSegs = 40
  for (let i = 0; i <= mSegs; i++) {
    const a = 0.42 + (i / mSegs) * (Math.PI * 2 - 1.18)
    moonPts.push([Math.cos(a) * rOut, Math.sin(a) * rOut])
  }
  const endPt = moonPts[moonPts.length - 1]
  const startPt = moonPts[0]
  const aStartIn = Math.atan2(endPt[1] - offY, endPt[0] - offX)
  let aEndIn = Math.atan2(startPt[1] - offY, startPt[0] - offX)
  if (aEndIn < aStartIn) aEndIn += Math.PI * 2
  // Traverse the shorter inner arc back from endPt to startPt
  let spanIn = aEndIn - aStartIn
  if (spanIn > Math.PI) spanIn -= Math.PI * 2
  for (let i = 1; i < mSegs; i++) {
    const a = aStartIn + (i / mSegs) * spanIn
    moonPts.push([offX + Math.cos(a) * rIn, offY + Math.sin(a) * rIn])
  }
  moonShape.moveTo(moonPts[0][0], moonPts[0][1])
  for (let i = 1; i < moonPts.length; i++) moonShape.lineTo(moonPts[i][0], moonPts[i][1])
  moonShape.closePath()

  const moonGeo = new T.ExtrudeGeometry(moonShape, { depth: 0.028, bevelEnabled: false })
  const moonMat = new T.MeshStandardMaterial({
    color: color('#FFF8E4'),
    emissive: color('#FFC966'),
    emissiveIntensity: 0.42,
    roughness: 0.42,
  })
  const moonMesh = new T.Mesh(moonGeo, moonMat)
  moonMesh.position.copy(moonPos)
  group.add(moonMesh)

  // Soft backlit radial paper halo behind the crescent moon (custom ShaderMaterial, NO hard plane edges!)
  const moonHaloMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uDusk: duskUniform,
      uTime: timeUniform,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk, uTime;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float core = exp(-d * d * 4.4);
        float aura = exp(-d * d * 1.45) * 0.52;
        float edgeMask = 1.0 - smoothstep(0.72, 1.0, d);
        float pulse = 0.96 + 0.04 * sin(uTime * 1.1);
        vec3 col = mix(vec3(1.0, 0.78, 0.42), vec3(1.0, 0.95, 0.80), core);
        float alpha = (core * 0.65 + aura) * edgeMask * mix(0.36, 0.92, uDusk) * pulse;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  const moonHalo = new T.Mesh(new T.PlaneGeometry(3.6, 3.6), moonHaloMat)
  moonHalo.position.set(moonPos.x - 0.04, moonPos.y, moonPos.z - 0.04)
  moonHalo.renderOrder = 3
  group.add(moonHalo)

  // Tucked silhouette-matched warm-amber LED backlight glow sheets between the 4 staggered curtains (ZERO hard edges!)
  const backlightConfigs = [
    { zN: -5.87, xW: -7.32, layerEnv: 1, dayOp: 0.24, duskOp: 0.68, bot: '#FF9429', top: '#FFE1A6' },
    { zN: -6.01, xW: -7.48, layerEnv: 2, dayOp: 0.30, duskOp: 0.82, bot: '#FF861C', top: '#FFD992' },
    { zN: -6.15, xW: -7.64, layerEnv: 3, dayOp: 0.36, duskOp: 0.94, bot: '#FF7D14', top: '#FFE8B8' },
  ]
  for (const cfg of backlightConfigs) {
    // North gap LED diffusion sheet strictly tucked inside the silhouette envelope
    group.add(
      makeBacklightSheet(
        cfg.xW + 0.05,
        xInMax - 0.04,
        -0.02,
        (u) => northProfile(cfg.layerEnv, u) * 0.94,
        false,
        cfg.zN,
        { uDusk: duskUniform, uTime: timeUniform },
        cfg.dayOp,
        cfg.duskOp,
        cfg.bot,
        cfg.top,
      ),
    )
    // West gap LED diffusion sheet strictly tucked inside the silhouette envelope
    group.add(
      makeBacklightSheet(
        cfg.zN + 0.05,
        zInMax - 0.04,
        -0.02,
        (u) => westProfile(cfg.layerEnv, u) * 0.92,
        true,
        cfg.xW,
        { uDusk: duskUniform, uTime: timeUniform },
        cfg.dayOp * 0.85,
        cfg.duskOp * 0.85,
        cfg.bot,
        cfg.top,
      ),
    )
  }

  // Soft warm amber LED floor-slot bounce light spilling gently from the North & West curtain base onto the strata
  const slotGlowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { uDusk: duskUniform, uTime: timeUniform },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk, uTime;
      varying vec2 vUv;
      void main() {
        float xFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float yFade = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - smoothstep(0.10, 1.0, vUv.y), 1.9);
        float pulse = 0.97 + 0.03 * sin(uTime * 1.4);
        float a = xFade * yFade * mix(0.12, 0.48, uDusk) * pulse;
        gl_FragColor = vec4(1.0, 0.62, 0.22, a);
      }
    `,
  })
  const northFloorGlow = new T.Mesh(new T.PlaneGeometry(innerW - 0.6, 1.65).rotateX(-Math.PI / 2), slotGlowMat)
  northFloorGlow.position.set(cx + 0.25, 0.015, -5.08)
  northFloorGlow.renderOrder = 2
  const westFloorGlow = new T.Mesh(
    new T.PlaneGeometry(innerD - 0.8, 1.55).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2),
    slotGlowMat,
  )
  westFloorGlow.position.set(-6.52, 0.015, cz + 0.20)
  westFloorGlow.renderOrder = 2
  group.add(northFloorGlow, westFloorGlow)

  // ── 4. Crisp Laser-Scorched Umber Architectural Cut-Edges ───────────────────
  group.add(buildArchOutlines(k, '#6B4628', 0.65, 21))

  // ── 5. Artisanal Origami Botanical Forest (3 Distinct Archetypes, Batched InstancedMesh) ──
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()

  const cypressTrees: Plant[] = []
  const umbrellaTrees: Plant[] = []
  const blossomShrubs: Plant[] = []
  for (const pl of plants) {
    if (!pl.tree) blossomShrubs.push(pl)
    else if (pl.i % 9 < 4) cypressTrees.push(pl)
    else umbrellaTrees.push(pl)
  }

  const makeOrigamiInstanced = (geo: T.BufferGeometry, count: number) => {
    const info = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      info[i * 4] = -1
      info[i * 4 + 2] = 6 // Layer 6: preserve curated origami cardstock palette with full studioLight & shadows
    }
    geo.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4))
    const inst = new T.InstancedMesh(geo, k.instanceMaterial, count)
    inst.customDepthMaterial = depth
    inst.castShadow = true
    inst.receiveShadow = true
    group.add(inst)
    return inst
  }

  // Folded paper trunks for all trees
  const allTrees = [...cypressTrees, ...umbrellaTrees]
  const trunkGeo = new T.CylinderGeometry(0.014, 0.024, 1, 4).toNonIndexed()
  trunkGeo.computeVertexNormals()
  const trunks = makeOrigamiInstanced(trunkGeo, allTrees.length)

  // Archetype A: Folded 4-sided diamond origami cypresses (3 stacked rotated diamond cones per tree!)
  const cypressGeo = buildOrigamiDiamondConeGeo()
  const cypressMesh = makeOrigamiInstanced(cypressGeo, cypressTrees.length * 3)
  const cypressPalette = ['#F7EFE0', '#E5D5B8', '#C8D5B9', '#DEC7A4', '#F3E7D2']

  let ti = 0
  let ci = 0
  for (const pl of cypressTrees) {
    const r = pl.r / 115
    const h = r * 3.15
    const base = V([pl.x, 1.6, pl.z])
    trunks.setMatrixAt(ti, m.compose(p.set(base.x, base.y + h * 0.28, base.z), q.identity(), s.set(1, h * 0.56, 1)))
    trunks.setColorAt(ti++, color('#7D583B'))

    const yaw0 = hash(pl.i * 5.3) * Math.PI
    const toneA = cypressPalette[pl.i % cypressPalette.length]
    const toneB = cypressPalette[(pl.i + 2) % cypressPalette.length]
    const tiers: [number, number, number, number][] = [
      [0.38, 2.25, 1.55, 0],
      [0.68, 1.72, 1.38, Math.PI * 0.25],
      [0.95, 1.18, 1.18, Math.PI * 0.5],
    ]
    for (let t = 0; t < tiers.length; t++) {
      const [hy, wScale, hScale, rotOff] = tiers[t]
      p.set(base.x, base.y + h * hy, base.z)
      q.setFromEuler(e.set(0, yaw0 + rotOff, 0))
      cypressMesh.setMatrixAt(ci, m.compose(p, q, s.set(wScale * r, hScale * r, wScale * r)))
      cypressMesh.setColorAt(ci++, color(t === 1 ? toneB : toneA))
    }
  }

  // Archetype B: Pleated origami umbrella pines / ginkgos (2-3 multi-tier faceted octagonal folded canopies!)
  const umbrellaGeo = buildOrigamiUmbrellaGeo()
  const umbrellaCount = umbrellaTrees.reduce((acc, pl) => acc + (pl.i % 3 === 0 ? 3 : 2), 0)
  const umbrellaMesh = makeOrigamiInstanced(umbrellaGeo, umbrellaCount)
  const umbrellaPalette = ['#F6E8CC', '#E5BF73', '#D9916B', '#C3D0B1', '#ECD9B7']

  let ui = 0
  for (const pl of umbrellaTrees) {
    const r = pl.r / 115
    const h = r * 2.85
    const base = V([pl.x, 1.6, pl.z])
    const lean = (hash(pl.i * 9.1) - 0.5) * 0.14
    q.setFromEuler(e.set(lean * 0.6, 0, lean))
    trunks.setMatrixAt(ti, m.compose(p.set(base.x, base.y + h * 0.34, base.z), q, s.set(1.1, h * 0.68, 1.1)))
    trunks.setColorAt(ti++, color('#755136'))

    const yaw = hash(pl.i * 7.7) * Math.PI * 2
    const primaryTone = umbrellaPalette[pl.i % umbrellaPalette.length]
    const accentTone = umbrellaPalette[(pl.i + 1) % umbrellaPalette.length]
    const nTiers = pl.i % 3 === 0 ? 3 : 2
    const configs: [number, number, number, number, number][] =
      nTiers === 3
        ? [
            [0.64, 0.0, 0.0, 2.38, 1.25],
            [0.84, r * 0.38, r * 0.22, 1.72, 1.05],
            [0.98, -r * 0.28, -r * 0.18, 1.32, 0.92],
          ]
        : [
            [0.68, 0.0, 0.0, 2.42, 1.32],
            [0.92, r * 0.26, -r * 0.20, 1.65, 1.05],
          ]
    for (let t = 0; t < configs.length; t++) {
      const [hy, ox, oz, ws, hs] = configs[t]
      p.set(base.x + ox, base.y + h * hy, base.z + oz)
      q.setFromEuler(e.set(0, yaw + t * 0.45, 0))
      umbrellaMesh.setMatrixAt(ui, m.compose(p, q, s.set(ws * r, hs * r, ws * r)))
      umbrellaMesh.setColorAt(ui++, color(t === 0 ? primaryTone : accentTone))
    }
  }

  // Archetype C: Delicate folded paper blossom bushes in soft blush / peach / cream cardstock
  const blossomGeo = buildOrigamiBlossomGeo()
  const blossomMesh = makeOrigamiInstanced(blossomGeo, blossomShrubs.length)
  const blossomPalette = ['#F4D0CB', '#F2C6A8', '#F8DFC6', '#EBC1BD', '#D5DFC4']
  for (let i = 0; i < blossomShrubs.length; i++) {
    const pl = blossomShrubs[i]
    const r = pl.r / 115
    const base = V([pl.x, 1.9, pl.z])
    p.set(base.x, base.y + r * 0.62, base.z)
    q.setFromEuler(e.set(0, hash(pl.i * 11.3) * Math.PI * 2, 0))
    blossomMesh.setMatrixAt(i, m.compose(p, q, s.set(2.15 * r, 1.48 * r, 2.15 * r)))
    blossomMesh.setColorAt(i, color(blossomPalette[pl.i % blossomPalette.length]))
  }

  // ── 6. Carved Multi-Tier Paper-Cut Yan Lake & Dongfeng Canal + Folded Paper Arch Bridges ──
  const lakeW: Vec2[] = survey.lake.map(([x, z]) => [(x - 980) / 115, (z - 840) / 115])
  const lxs = lakeW.map((pt) => pt[0])
  const lzs = lakeW.map((pt) => pt[1])
  const lx0 = Math.min(...lxs) - 0.14
  const lx1 = Math.max(...lxs) + 0.14
  const lz0 = Math.min(...lzs) - 0.14
  const lz1 = Math.max(...lzs) + 0.14
  const lnx = 64
  const lnz = 52
  const lakeField = new Float32Array((lnx + 1) * (lnz + 1))

  for (let iz = 0; iz <= lnz; iz++) {
    const z = lz0 + (iz / lnz) * (lz1 - lz0)
    for (let ix = 0; ix <= lnx; ix++) {
      const x = lx0 + (ix / lnx) * (lx1 - lx0)
      if (ix === 0 || ix === lnx || iz === 0 || iz === lnz) {
        lakeField[iz * (lnx + 1) + ix] = -1
        continue
      }
      const sd = signedDistPoly(x, z, lakeW)
      const ripple = 0.008 * Math.sin(x * 16.0 + z * 11.0)
      lakeField[iz * (lnx + 1) + ix] = sd + ripple
    }
  }

  // 5 finely stepped recessed cut-paper water rings inside Yan Lake (highest at shore, carved deeper toward center!)
  const lakeTiers: [number, number, string, string][] = [
    [0.002, 0.0365, '#EFF4EC', '#BDD1CC'],
    [0.056, 0.0332, '#DCEAE5', '#A7C4C2'],
    [0.114, 0.0298, '#C3DFDA', '#91B6B8'],
    [0.174, 0.0265, '#A7CFD0', '#7BA5AC'],
    [0.236, 0.0232, '#8CBEBF', '#66939E'],
  ]
  const lakeTierShapes = lakeTiers.map(([thr]) =>
    extractContourShapes(lakeField, lnx, lnz, lx0, lx1, lz0, lz1, thr, 2, 0.004),
  )

  // Subtract each inner contour from the surrounding outer tier so every step forms a genuine hollow recessed ring!
  for (let i = 0; i < lakeTiers.length; i++) {
    const [, yTop, topHex, edgeHex] = lakeTiers[i]
    const outerShapes = lakeTierShapes[i]
    if (!outerShapes.length) continue
    const nextInner = i + 1 < lakeTierShapes.length ? lakeTierShapes[i + 1] : []

    const ringShapes = outerShapes.map((sh) => {
      const outerV = sh.getPoints(1)
      const clone = new T.Shape(outerV)
      for (const h of sh.holes) clone.holes.push(new T.Path(h.getPoints(1)))
      const outerPts = outerV.map<Vec2>((v) => [v.x, v.y])
      for (const innerSh of nextInner) {
        const pts = innerSh.getPoints(1).map<Vec2>((v) => [v.x, v.y])
        if (pts.length < 3) continue
        // Attach inner cutout as CW hole inside enclosing outer shape
        if (pointInPoly(pts[0][0], pts[0][1], outerPts)) {
          if (signedArea2D(pts) > 0) pts.reverse()
          const hp = new T.Path()
          hp.moveTo(pts[0][0], pts[0][1])
          for (let kIdx = 1; kIdx < pts.length; kIdx++) hp.lineTo(pts[kIdx][0], pts[kIdx][1])
          hp.closePath()
          clone.holes.push(hp)
        }
      }
      return clone
    })

    const depthStep = 0.0055
    const geos = ringShapes.map((sh) => {
      const g = new T.ExtrudeGeometry(sh, { depth: depthStep, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      g.translate(0, yTop - depthStep, 0)
      return g
    })
    const merged = mergeExtrudedTwoMat(geos)
    const mesh = new T.Mesh(merged, [
      new T.MeshLambertMaterial({ map: paperTex, color: color(topHex) }),
      new T.MeshLambertMaterial({ color: color(edgeHex) }),
    ])
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // Carved 2-tier celadon-cream paper water contours along Dongfeng Canal
  const canalW: Vec2[] = survey.canal.map(([x, z]) => [(x - 980) / 115, (z - 840) / 115])
  const cxs = canalW.map((pt) => pt[0])
  const czs = canalW.map((pt) => pt[1])
  const cx0 = Math.min(...cxs) - 0.12
  const cx1 = Math.max(...cxs) + 0.12
  const cz0 = Math.min(...czs) - 0.12
  const cz1 = Math.max(...czs) + 0.12
  const cnx = 32
  const cnz = 96
  const canalField = new Float32Array((cnx + 1) * (cnz + 1))
  for (let iz = 0; iz <= cnz; iz++) {
    const z = cz0 + (iz / cnz) * (cz1 - cz0)
    for (let ix = 0; ix <= cnx; ix++) {
      const x = cx0 + (ix / cnx) * (cx1 - cx0)
      if (ix === 0 || ix === cnx || iz === 0 || iz === cnz) {
        canalField[iz * (cnx + 1) + ix] = -1
        continue
      }
      canalField[iz * (cnx + 1) + ix] = signedDistPoly(x, z, canalW)
    }
  }
  const canalOuter = extractContourShapes(canalField, cnx, cnz, cx0, cx1, cz0, cz1, 0.002, 1, 0.004)
  const canalInner = extractContourShapes(canalField, cnx, cnz, cx0, cx1, cz0, cz1, 0.052, 1, 0.003)
  for (const [shapes, yLevel, hexTop, hexEdge] of [
    [canalOuter, 0.0265, '#DAE9E4', '#98B8B8'],
    [canalInner, 0.0290, '#B5D5D5', '#7EA4AC'],
  ] as const) {
    if (!shapes.length) continue
    const geos = shapes.map((sh) => {
      const g = new T.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      g.translate(0, yLevel - 0.004, 0)
      return g
    })
    const merged = mergeExtrudedTwoMat(geos)
    const cm = new T.Mesh(merged, [
      new T.MeshLambertMaterial({ map: paperTex, color: color(hexTop) }),
      new T.MeshLambertMaterial({ color: color(hexEdge) }),
    ])
    cm.receiveShadow = true
    group.add(cm)
  }

  // Miniature Folded-Paper Arch Bridges over Dongfeng Canal (all 4 surveyed canal crossings!)
  const bridgePaperMat = new T.MeshStandardMaterial({
    map: paperTex,
    color: color('#FAF2E3'),
    roughness: 0.80,
  })
  const bridgeRailMat = new T.MeshStandardMaterial({
    color: color('#C8A276'),
    roughness: 0.78,
  })
  const bridgeLanternMat = new T.MeshStandardMaterial({
    color: color('#FFF0C8'),
    emissive: color('#FFA238'),
    emissiveIntensity: 0.35,
    roughness: 0.45,
  })
  const bridgeDeckGeos: T.BufferGeometry[] = []
  const bridgeRailGeos: T.BufferGeometry[] = []
  const bridgeLanternGeos: T.BufferGeometry[] = []

  for (const br of bridges) {
    const a = br.pts[0]
    const b = br.pts[br.pts.length - 1]
    const wA = V([a[0], 0, a[1]])
    const wB = V([b[0], 0, b[1]])
    const midX = (wA.x + wB.x) * 0.5
    const midZ = (wA.z + wB.z) * 0.5
    const span = Math.hypot(wB.x - wA.x, wB.z - wA.z) + 0.08
    const ang = Math.atan2(wB.z - wA.z, wB.x - wA.x)
    const width = br.id === 271976591 ? 0.13 : br.id === -1 ? 0.075 : 0.105
    const archRise = br.id === -1 ? 0.075 : 0.092
    const yBase = 0.045

    const bMat = new T.Matrix4()
      .makeTranslation(midX, yBase, midZ)
      .multiply(new T.Matrix4().makeRotationY(-ang))

    // Graceful curved paper arch ribbon deck
    const archSh = new T.Shape()
    const segs = 16
    archSh.moveTo(-span * 0.5, 0)
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const lx = -span * 0.5 + u * span
      const ly = Math.sin(u * Math.PI) * archRise + 0.018
      archSh.lineTo(lx, ly)
    }
    for (let i = segs; i >= 0; i--) {
      const u = i / segs
      const lx = -span * 0.5 + u * span
      const ly = Math.sin(u * Math.PI) * (archRise * 0.72)
      archSh.lineTo(lx, ly)
    }
    archSh.closePath()
    const deckG = new T.ExtrudeGeometry(archSh, { depth: width, bevelEnabled: false })
    deckG.translate(0, 0, -width * 0.5)
    deckG.applyMatrix4(bMat)
    bridgeDeckGeos.push(deckG)

    // Pierced folded-paper triangular origami lattice parapets & kraft top handrail on both sides
    for (const side of [-1, 1]) {
      const lz = side * (width * 0.5 + 0.005)
      const railSh = new T.Shape()
      railSh.moveTo(-span * 0.5, 0.012)
      for (let i = 0; i <= segs; i++) {
        const u = i / segs
        railSh.lineTo(-span * 0.5 + u * span, Math.sin(u * Math.PI) * archRise + 0.056)
      }
      for (let i = segs; i >= 0; i--) {
        const u = i / segs
        railSh.lineTo(-span * 0.5 + u * span, Math.sin(u * Math.PI) * archRise + 0.014)
      }
      railSh.closePath()
      const railG = new T.ExtrudeGeometry(railSh, { depth: 0.009, bevelEnabled: false })
      railG.translate(0, 0, lz - 0.0045)
      railG.applyMatrix4(bMat)
      bridgeRailGeos.push(railG)

      // Tiny origami lantern bollards at the 4 bridge landings
      for (const end of [-1, 1]) {
        const post = new T.BoxGeometry(0.020, 0.072, 0.020)
          .translate(end * (span * 0.48), 0.036, lz)
          .applyMatrix4(bMat)
        bridgeRailGeos.push(post)
        const lamp = new T.OctahedronGeometry(0.016, 0)
          .translate(end * (span * 0.48), 0.082, lz)
          .applyMatrix4(bMat)
        bridgeLanternGeos.push(lamp)
      }
    }
  }
  if (bridgeDeckGeos.length) {
    const bdMesh = new T.Mesh(mergeClean(bridgeDeckGeos), bridgePaperMat)
    bdMesh.castShadow = bdMesh.receiveShadow = true
    const brMesh = new T.Mesh(mergeClean(bridgeRailGeos), bridgeRailMat)
    brMesh.castShadow = true
    const blMesh = new T.Mesh(mergeClean(bridgeLanternGeos), bridgeLanternMat)
    group.add(bdMesh, brMesh, blMesh)
  }

  // ── 7. 9 Sculpted Articulated 3D Origami Cranes Banking Above Yan Lake & Museum ──
  const craneGeos = buildOrigamiCraneGeos()
  const craneMat = new T.MeshStandardMaterial({
    color: color('#FFFFFF'),
    emissive: color('#F7A442'),
    emissiveIntensity: 0.06,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
  })
  const craneConfigs = [
    // Flock 1: 4 origami cranes gliding gracefully over Yan Lake & Water Library (-3.2, 0.8)
    { cx: -3.25, cz: 0.85, rx: 0.92, rz: 0.68, y: 0.86, speed: 0.24, phase: 0.2, scale: 0.58, tone: '#FFFBF2' },
    { cx: -3.05, cz: 0.65, rx: 1.15, rz: 0.82, y: 1.14, speed: 0.21, phase: 1.7, scale: 0.66, tone: '#F8E7C5' },
    { cx: -3.55, cz: 1.05, rx: 0.78, rz: 0.58, y: 1.38, speed: 0.26, phase: 3.3, scale: 0.54, tone: '#F3CBC0' },
    { cx: -2.65, cz: 0.25, rx: 1.05, rz: 0.76, y: 1.02, speed: 0.22, phase: 4.9, scale: 0.60, tone: '#DBE8E0' },
    // Flock 2: 5 origami cranes soaring gracefully over Natural History Museum (-2.2, -3.3) & Dongfeng Canal
    { cx: -2.05, cz: -3.15, rx: 1.25, rz: 0.88, y: 1.78, speed: 0.19, phase: 0.6, scale: 0.72, tone: '#FFFBF2' },
    { cx: -1.65, cz: -2.85, rx: 1.42, rz: 0.96, y: 2.02, speed: 0.17, phase: 2.2, scale: 0.64, tone: '#F6E0B5' },
    { cx: -2.45, cz: -3.45, rx: 1.02, rz: 0.74, y: 1.56, speed: 0.23, phase: 3.8, scale: 0.58, tone: '#E89B7C' },
    { cx: -0.95, cz: -2.15, rx: 1.18, rz: 0.86, y: 1.44, speed: 0.20, phase: 5.1, scale: 0.62, tone: '#FFF6E6' },
    { cx: 0.35, cz: -3.10, rx: 1.35, rz: 0.92, y: 1.92, speed: 0.18, phase: 1.1, scale: 0.68, tone: '#F4D4C6' },
  ]
  const nCranes = craneConfigs.length
  const craneBodies = new T.InstancedMesh(craneGeos.body, craneMat, nCranes)
  const craneLeftWings = new T.InstancedMesh(craneGeos.leftWing, craneMat, nCranes)
  const craneRightWings = new T.InstancedMesh(craneGeos.rightWing, craneMat, nCranes)
  for (const cm of [craneBodies, craneLeftWings, craneRightWings]) {
    cm.castShadow = true
    cm.receiveShadow = false
    cm.frustumCulled = false
    cm.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  craneConfigs.forEach((cfg, idx) => {
    const col = color(cfg.tone)
    craneBodies.setColorAt(idx, col)
    craneLeftWings.setColorAt(idx, col)
    craneRightWings.setColorAt(idx, col)
  })
  group.add(craneBodies, craneLeftWings, craneRightWings)

  const craneM = new T.Matrix4()
  const wingM = new T.Matrix4()
  const flapM = new T.Matrix4()
  const updateCranes = (time: number) => {
    for (let i = 0; i < nCranes; i++) {
      const c = craneConfigs[i]
      const a = time * c.speed + c.phase
      const x = c.cx + Math.cos(a) * c.rx
      const z = c.cz + Math.sin(a) * c.rz
      const y = c.y + Math.sin(a * 2.0 + c.phase) * 0.085
      // Velocity tangent for natural flight heading & inward banking roll
      const vx = -Math.sin(a) * c.rx
      const vz = Math.cos(a) * c.rz
      const yaw = Math.atan2(vx, vz)
      const pitch = -Math.cos(a * 2.0 + c.phase) * 0.08
      const bank = 0.24 + 0.07 * Math.sin(a * 1.5)

      e.set(pitch, yaw, bank, 'YXZ')
      q.setFromEuler(e)
      craneM.compose(p.set(x, y, z), q, s.set(c.scale, c.scale, c.scale))
      craneBodies.setMatrixAt(i, craneM)

      // Serene articulated wingbeat hinged along dorsal spine
      const flap = Math.sin(time * 2.8 + c.phase * 3.1) * 0.34 + 0.08
      flapM.makeRotationZ(flap)
      wingM.multiplyMatrices(craneM, flapM)
      craneRightWings.setMatrixAt(i, wingM)

      flapM.makeRotationZ(-flap)
      wingM.multiplyMatrices(craneM, flapM)
      craneLeftWings.setMatrixAt(i, wingM)
    }
    craneBodies.instanceMatrix.needsUpdate = true
    craneLeftWings.instanceMatrix.needsUpdate = true
    craneRightWings.instanceMatrix.needsUpdate = true
  }
  updateCranes(0)

  // ── 8. Cleanly Positioned Antique-Brass Collector's Plaque (East-South Corner Bezel) ──
  // Seated cleanly inside the SE corner bezel (sx ~ 62-76%, sy ~ 77-88%) — 100% clear of Style Dock & zoom buttons!
  const plaque = makePlaqueMesh(
    '成都理工大学 · 纸雕夜灯',
    'OMOSHIRO PAPER-CUT LIGHTBOX · 1956',
    '#281A11',
    '#D6AA5B',
    '#F8E4B6',
    2.74,
    0.46,
    0.075,
  )
  textures.push(plaque.tex)

  const plaqueMount = new T.Group()
  plaqueMount.position.set(6.58, 0.15, 2.72)
  plaqueMount.rotation.order = 'YXZ'
  plaqueMount.rotation.y = 0.86 // Facing cleanly toward Southeast hero camera

  // Sculpted beveled dark-walnut & antique-brass corner bezel plinth seated solidly onto the SE terrace
  const cradleBase = new T.Mesh(new T.BoxGeometry(2.92, 0.36, 0.52), woodOuterMat)
  cradleBase.position.set(0, -0.19, -0.08)
  cradleBase.castShadow = true
  cradleBase.receiveShadow = true
  plaqueMount.add(cradleBase)

  const cradleTrim = new T.Mesh(new T.BoxGeometry(2.96, 0.036, 0.56), brassMat)
  cradleTrim.position.set(0, -0.005, -0.08)
  plaqueMount.add(cradleTrim)

  // Tilted brass plaque bezel resting cleanly on the walnut cradle
  plaque.mesh.position.set(0, 0.135, 0.02)
  plaque.mesh.rotation.x = -0.46 // Tilted gently upward toward the camera for crisp readability
  plaque.mesh.castShadow = true
  plaque.mesh.receiveShadow = true
  plaqueMount.add(plaque.mesh)

  // Four tiny antique-brass corner fasteners on the plaque frame
  const pinGeos: T.BufferGeometry[] = []
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      pinGeos.push(
        new T.CylinderGeometry(0.022, 0.022, 0.024, 8)
          .rotateX(Math.PI / 2)
          .translate(sx * 1.27, sy * 0.16, 0.044),
      )
    }
  }
  const pinsMesh = new T.Mesh(mergeGeometries(pinGeos)!, brassMat)
  pinGeos.forEach((g) => g.dispose())
  pinsMesh.position.copy(plaque.mesh.position)
  pinsMesh.rotation.copy(plaque.mesh.rotation)
  plaqueMount.add(pinsMesh)
  group.add(plaqueMount)
  batchStatic(group, { pigments: true })

  // ── Live Twilight / Day & Origami Crane Animation Loop ─────────────────────
  const update = (time: number, dusk: number) => {
    timeUniform.value = time
    duskUniform.value = dusk
    // Graded real-lightbox backlighting across the 4 paper curtains (deepest sheet glows warmest amber in Twilight!)
    const breath = 0.96 + 0.04 * Math.sin(time * 1.15)
    for (const entry of curtainMats) {
      entry.mat.emissiveIntensity = (0.015 + dusk * entry.emitScale) * breath
    }
    moonMat.emissiveIntensity = (0.36 + dusk * 1.15) * breath
    bridgeLanternMat.emissiveIntensity = (0.25 + dusk * 1.10) * breath
    craneMat.emissiveIntensity = 0.04 + dusk * 0.24
    updateCranes(time)
  }
  update(0, 0)

  return { group, update, textures }
}

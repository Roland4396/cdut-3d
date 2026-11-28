// Song Dynasty Blue-Green Mountain Scroll World (《千里江山图》) for CDUT.
// Exclusive sculptural world module for shanshui style.
import * as T from 'three'
import { batchStatic } from './cdut-world-batch'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey, center } from './cdut-layout'
import { V, color, hash, type Kit } from './cdut-zone-kit'
import { scrollMist } from './cdut-style-decals'
import { buildArchOutlines, type WorldHandle } from './cdut-world-shared'
import type { Plant } from './cdut-planting'

// Scroll plane aligned at -26 deg so the handscroll unrolls horizontally across the hero SE->NW view
// while wrapping the campus perimeter symmetrically with both rosewood rollers visible in frame.
const SCROLL_ANGLE = (-26 * Math.PI) / 180
const COS_S = Math.cos(SCROLL_ANGLE)
const SIN_S = Math.sin(SCROLL_ANGLE)
const BASE_Y = -0.31
const FIELD_U_MIN = -9.18
const FIELD_U_MAX = 9.48
const FIELD_V_MIN = -7.08
const FIELD_V_MAX = 5.48

function toScrollUV(x: number, z: number): [number, number] {
  return [x * COS_S + z * SIN_S, -x * SIN_S + z * COS_S]
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

// Deterministic continuous 2D smooth value noise + ridged multifractal fBM for Song mountain brushwork
function hash2(ix: number, iz: number) {
  const s = Math.sin(ix * 127.1 + iz * 311.7 + 19.56) * 43758.5453123
  return s - Math.floor(s)
}

function noise2D(x: number, z: number) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function fbm2D(x: number, z: number, octaves = 4) {
  let sum = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2D(x * freq, z * freq)
    freq *= 2.04
    amp *= 0.5
  }
  return sum
}

function ridgedFbm(x: number, z: number, octaves = 4) {
  let sum = 0
  let amp = 0.56
  let freq = 1
  let weight = 1
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1)
    const r = n * n * weight
    weight = clamp(r * 1.85, 0.28, 1.0)
    sum += r * amp
    norm += amp
    freq *= 2.12
    amp *= 0.48
  }
  return sum / norm
}

// Precompute campus perimeter in world XZ for exact signed-distance clearance (zero mountain-campus overlap)
const PERIMETER_XZ: [number, number][] = survey.perimeter.map(([px, pz]) => {
  const v = V([px, 0, pz])
  return [v.x, v.z]
})

function insidePerimeterXZ(x: number, z: number) {
  let inside = false
  for (let i = 0, j = PERIMETER_XZ.length - 1; i < PERIMETER_XZ.length; j = i++) {
    const xi = PERIMETER_XZ[i][0]
    const zi = PERIMETER_XZ[i][1]
    const xj = PERIMETER_XZ[j][0]
    const zj = PERIMETER_XZ[j][1]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

function distOutsidePerimeter(x: number, z: number) {
  if (insidePerimeterXZ(x, z)) return -1
  let minSq = Infinity
  for (let i = 0, j = PERIMETER_XZ.length - 1; i < PERIMETER_XZ.length; j = i++) {
    const ax = PERIMETER_XZ[j][0]
    const az = PERIMETER_XZ[j][1]
    const bx = PERIMETER_XZ[i][0]
    const bz = PERIMETER_XZ[i][1]
    const dx = bx - ax
    const dz = bz - az
    const lenSq = dx * dx + dz * dz || 1
    const t = clamp(((x - ax) * dx + (z - az) * dz) / lenSq, 0, 1)
    const px = ax + dx * t
    const pz = az + dz * t
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz)
    if (dSq < minSq) minSq = dSq
  }
  return Math.sqrt(minSq)
}

function mergeNormalized(parts: T.BufferGeometry[]) {
  const cleaned = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone()
    if (!g.attributes.normal) g.computeVertexNormals()
    // Ensure consistent attributes for mergeGeometries
    if (g.attributes.uv) g.deleteAttribute('uv')
    return g
  })
  const merged = mergeGeometries(cleaned, false)!
  for (const g of cleaned) g.dispose()
  for (const g of parts) g.dispose()
  return merged
}

// ============================================================================
// 1. Palace Museum Handscroll Mounting (Aged Xuan Silk + Celadon Border + Rollers)
// ============================================================================
function buildXuanPaperTexture() {
  const w = 1024
  const h = 768
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!

  // Aged Song silk base warm radial tone
  const bg = ctx.createRadialGradient(w * 0.48, h * 0.48, w * 0.08, w * 0.5, h * 0.5, w * 0.65)
  bg.addColorStop(0, '#EEE6D0')
  bg.addColorStop(0.55, '#E7DCBF')
  bg.addColorStop(1, '#DCCDA9')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle horizontal & vertical raw silk warp/weft grain
  ctx.fillStyle = 'rgba(132, 112, 76, 0.045)'
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1)
  }
  ctx.fillStyle = 'rgba(124, 106, 74, 0.032)'
  for (let x = 0; x < w; x += 5) {
    ctx.fillRect(x, 0, 1, h)
  }

  // Soft mineral ink-wash blooms around the mountain bases and serene NW valley
  const washes: [number, number, number, string][] = [
    [w * 0.68, h * 0.14, w * 0.28, 'rgba(34, 92, 82, 0.085)'],
    [w * 0.48, h * 0.12, w * 0.22, 'rgba(176, 134, 74, 0.08)'],
    [w * 0.14, h * 0.58, w * 0.2, 'rgba(40, 98, 86, 0.075)'],
    [w * 0.24, h * 0.22, w * 0.22, 'rgba(247, 242, 228, 0.26)'], // Airy NW valley glow
    [w * 0.84, h * 0.34, w * 0.18, 'rgba(32, 84, 88, 0.07)'],
  ]
  for (const [wx, wy, wr, col] of washes) {
    const gr = ctx.createRadialGradient(wx, wy, wr * 0.08, wx, wy, wr)
    gr.addColorStop(0, col)
    gr.addColorStop(1, 'rgba(232, 223, 196, 0)')
    ctx.fillStyle = gr
    ctx.fillRect(0, 0, w, h)
  }

  // Delicate Xuan paper fiber speckles & aged foxing
  for (let i = 0; i < 650; i++) {
    const x = hash(i * 11.3 + 1) * w
    const y = hash(i * 17.7 + 3) * h
    const len = 3 + hash(i * 5.9) * 14
    const alpha = 0.03 + hash(i * 23.1) * 0.04
    ctx.fillStyle = i % 3 === 0 ? `rgba(255,250,236,${alpha})` : `rgba(128,104,68,${alpha})`
    ctx.fillRect(x, y, len, 1)
  }

  // Inner antique ink-gold double hairlines framing the painting field
  ctx.strokeStyle = 'rgba(122, 98, 62, 0.34)'
  ctx.lineWidth = 2
  ctx.strokeRect(10, 10, w - 20, h - 20)
  ctx.strokeStyle = 'rgba(176, 142, 76, 0.42)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(16, 16, w - 32, h - 32)

  // Subtle Palace Museum collector vermilion seals (鉴藏印) in lower-left & upper-right scroll margins
  const drawSeal = (x: number, y: number, size: number, chars: string[]) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = 'rgba(168, 44, 34, 0.78)'
    ctx.fillRect(-size / 2, -size / 2, size, size)
    ctx.strokeStyle = '#EFE6D0'
    ctx.lineWidth = 2.2
    ctx.strokeRect(-size / 2 + 3.5, -size / 2 + 3.5, size - 7, size - 7)
    ctx.fillStyle = '#F3EAD4'
    ctx.font = `700 ${Math.round(size * 0.36)}px "Noto Serif CJK SC", "Songti SC", serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (chars.length === 4) {
      ctx.fillText(chars[0], size * 0.19, -size * 0.18)
      ctx.fillText(chars[1], size * 0.19, size * 0.2)
      ctx.fillText(chars[2], -size * 0.19, -size * 0.18)
      ctx.fillText(chars[3], -size * 0.19, size * 0.2)
    } else {
      ctx.fillText(chars[0], 0, -size * 0.18)
      ctx.fillText(chars[1], 0, size * 0.2)
    }
    ctx.restore()
  }
  drawSeal(w - 52, h - 52, 34, ['千', '里', '青', '绿'])
  drawSeal(56, h - 54, 30, ['成', '理'])

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function buildBrocadeBorderTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#BBC8B7'
  ctx.fillRect(0, 0, 512, 512)

  // Subtle Song celadon damask diamond lattice (锦绫暗花)
  ctx.strokeStyle = 'rgba(232, 238, 224, 0.24)'
  ctx.lineWidth = 1.2
  const step = 32
  for (let y = -step; y < 512 + step; y += step) {
    for (let x = -step; x < 512 + step; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, y - step * 0.45)
      ctx.lineTo(x + step * 0.45, y)
      ctx.lineTo(x, y + step * 0.45)
      ctx.lineTo(x - step * 0.45, y)
      ctx.closePath()
      ctx.stroke()
    }
  }
  ctx.fillStyle = 'rgba(84, 102, 86, 0.05)'
  for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 512, 1)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(6, 4)
  tex.anisotropy = 4
  return tex
}

function buildScrollMounting(group: T.Group, depth: T.MeshDepthMaterial, textures: T.Texture[]) {
  const scrollGroup = new T.Group()
  scrollGroup.name = 'handscroll-mounting'
  // Rotate scrollGroup around Y by -SCROLL_ANGLE so local +X aligns with scroll +u and +Z with +v
  scrollGroup.rotation.y = -SCROLL_ANGLE

  const fieldW = FIELD_U_MAX - FIELD_U_MIN
  const fieldD = FIELD_V_MAX - FIELD_V_MIN
  const fieldCU = (FIELD_U_MIN + FIELD_U_MAX) / 2
  const fieldCV = (FIELD_V_MIN + FIELD_V_MAX) / 2

  const xuanTex = buildXuanPaperTexture()
  const brocadeTex = buildBrocadeBorderTexture()
  textures.push(xuanTex, brocadeTex)

  // 1) Aged Xuan Silk Painting Field
  const fieldMat = new T.MeshLambertMaterial({ map: xuanTex })
  const fieldMesh = new T.Mesh(new T.BoxGeometry(fieldW, 0.02, fieldD), fieldMat)
  fieldMesh.position.set(fieldCU, BASE_Y - 0.004, fieldCV)
  fieldMesh.receiveShadow = true
  scrollGroup.add(fieldMesh)

  // 2) Hairline Gold-Ochre Inner Trim (细金线)
  const goldTrimMat = new T.MeshStandardMaterial({
    color: color('#C8A559'),
    roughness: 0.42,
    metalness: 0.48,
  })
  const trimW = fieldW + 0.08
  const trimD = fieldD + 0.08
  const trimMesh = new T.Mesh(new T.BoxGeometry(trimW, 0.022, trimD), goldTrimMat)
  trimMesh.position.set(fieldCU, BASE_Y - 0.008, fieldCV)
  trimMesh.receiveShadow = true
  scrollGroup.add(trimMesh)

  // 3) Pale Celadon-Green Silk Inner Border (锦绫边 & 隔水)
  const celadonMat = new T.MeshLambertMaterial({ map: brocadeTex })
  const innerW = fieldW + 0.86
  const innerD = fieldD + 0.72
  const innerMesh = new T.Mesh(new T.BoxGeometry(innerW, 0.028, innerD), celadonMat)
  innerMesh.position.set(fieldCU, BASE_Y - 0.015, fieldCV)
  innerMesh.receiveShadow = true
  scrollGroup.add(innerMesh)

  // 4) Warm Antique Brocade Outer Mounting (包首 & 天地边)
  const outerMat = new T.MeshLambertMaterial({ color: color('#DCD0B4') })
  const outerW = fieldW + 1.54
  const outerD = fieldD + 1.32
  const outerMesh = new T.Mesh(new T.BoxGeometry(outerW, 0.044, outerD), outerMat)
  outerMesh.position.set(fieldCU, BASE_Y - 0.028, fieldCV)
  outerMesh.receiveShadow = true
  outerMesh.castShadow = true
  outerMesh.customDepthMaterial = depth
  scrollGroup.add(outerMesh)

  // Subtle dark-lacquer underside museum presentation backing
  const backingMat = new T.MeshLambertMaterial({ color: color('#2C1D16') })
  const backingMesh = new T.Mesh(new T.BoxGeometry(outerW + 0.08, 0.036, outerD + 0.08), backingMat)
  backingMesh.position.set(fieldCU, BASE_Y - 0.068, fieldCV)
  backingMesh.receiveShadow = true
  scrollGroup.add(backingMesh)

  // 5) Sculpted Dark-Rosewood Cylindrical Scroll Rollers (紫檀木轴) + Turned Celadon-Jade Endcaps (青玉轴头)
  const rosewoodMat = new T.MeshStandardMaterial({
    color: color('#341913'),
    roughness: 0.36,
    metalness: 0.1,
  })
  const brassMat = new T.MeshStandardMaterial({
    color: color('#CFA654'),
    roughness: 0.28,
    metalness: 0.76,
  })
  const jadeMat = new T.MeshStandardMaterial({
    color: color('#9CC0AC'),
    emissive: color('#1B3830'),
    emissiveIntensity: 0.16,
    roughness: 0.22,
    metalness: 0.06,
  })
  const silkTieMat = new T.MeshStandardMaterial({
    color: color('#D4AC58'),
    roughness: 0.52,
    metalness: 0.22,
  })

  // Turned celadon-jade endcap profile via LatheGeometry (authentic Song baluster finial)
  const jadeProfile = [
    new T.Vector2(0.0, 0.0),
    new T.Vector2(0.185, 0.0),
    new T.Vector2(0.215, 0.06),
    new T.Vector2(0.19, 0.16),
    new T.Vector2(0.235, 0.34),
    new T.Vector2(0.22, 0.52),
    new T.Vector2(0.14, 0.64),
    new T.Vector2(0.0, 0.69),
  ]

  const rollerLen = outerD + 0.22
  const rollerR = 0.22
  const rollerUs = [fieldCU - outerW / 2 - 0.12, fieldCU + outerW / 2 + 0.12]
  const woodParts: T.BufferGeometry[] = []
  const brassParts: T.BufferGeometry[] = []
  const jadeParts: T.BufferGeometry[] = []

  for (const ru of rollerUs) {
    // Main Zitan rosewood cylinder lying along local Z (scroll v axis)
    const cyl = new T.CylinderGeometry(rollerR, rollerR, rollerLen, 28)
    cyl.rotateX(Math.PI / 2)
    cyl.translate(ru, BASE_Y + 0.06, fieldCV)
    woodParts.push(cyl)

    // Decorative turned wooden collar rings near ends
    for (const side of [-1, 1]) {
      const zEnd = fieldCV + side * (rollerLen / 2)
      const ferrule = new T.CylinderGeometry(rollerR + 0.022, rollerR + 0.022, 0.14, 24)
      ferrule.rotateX(Math.PI / 2)
      ferrule.translate(ru, BASE_Y + 0.06, zEnd - side * 0.06)
      brassParts.push(ferrule)

      const ringInner = new T.CylinderGeometry(rollerR + 0.014, rollerR + 0.014, 0.05, 24)
      ringInner.rotateX(Math.PI / 2)
      ringInner.translate(ru, BASE_Y + 0.06, zEnd - side * 0.24)
      brassParts.push(ringInner)

      // Turned celadon-jade endcap protruding cleanly beyond each roller end
      const cap = new T.LatheGeometry(jadeProfile, 24)
      cap.rotateX(side > 0 ? Math.PI / 2 : -Math.PI / 2)
      cap.translate(ru, BASE_Y + 0.06, zEnd)
      jadeParts.push(cap)
    }
  }

  // Braided gold silk scroll tie ribbon & celadon-jade clasp (玉别子) draping gracefully from the right roller
  const rRollerU = rollerUs[1]
  const tieCurve1 = new T.CatmullRomCurve3([
    new T.Vector3(rRollerU - 0.02, BASE_Y + 0.27, fieldCV - 0.12),
    new T.Vector3(rRollerU + 0.36, BASE_Y + 0.18, fieldCV + 0.35),
    new T.Vector3(rRollerU + 0.68, BASE_Y + 0.02, fieldCV + 1.05),
    new T.Vector3(rRollerU + 0.44, BASE_Y - 0.01, fieldCV + 1.85),
    new T.Vector3(rRollerU + 0.78, BASE_Y - 0.02, fieldCV + 2.6),
  ])
  const tieCurve2 = new T.CatmullRomCurve3([
    new T.Vector3(rRollerU - 0.02, BASE_Y + 0.26, fieldCV + 0.12),
    new T.Vector3(rRollerU + 0.26, BASE_Y + 0.14, fieldCV + 0.72),
    new T.Vector3(rRollerU + 0.15, BASE_Y + 0.0, fieldCV + 1.48),
    new T.Vector3(rRollerU + 0.36, BASE_Y - 0.02, fieldCV + 2.15),
  ])
  const tieGeo = mergeNormalized([
    new T.TubeGeometry(tieCurve1, 32, 0.042, 8, false),
    new T.TubeGeometry(tieCurve2, 26, 0.036, 8, false),
  ])
  const tieMesh = new T.Mesh(tieGeo, silkTieMat)
  tieMesh.castShadow = true
  tieMesh.receiveShadow = true
  tieMesh.customDepthMaterial = depth
  scrollGroup.add(tieMesh)

  // Small curved celadon-jade clasp (玉别子) anchored at ribbon tip
  const clasp = new T.CylinderGeometry(0.032, 0.024, 0.42, 12)
  clasp.rotateZ(Math.PI / 2 - 0.22)
  clasp.rotateY(0.35)
  clasp.translate(rRollerU + 0.78, BASE_Y + 0.01, fieldCV + 2.66)
  jadeParts.push(clasp)

  // Also add braided gold silk wrap bands around left & right roller centers
  for (const ru of rollerUs) {
    const band = new T.TorusGeometry(rollerR + 0.016, 0.026, 10, 28)
    band.rotateY(Math.PI / 2)
    band.translate(ru, BASE_Y + 0.06, fieldCV)
    brassParts.push(band)
  }

  for (const [parts, mat] of [
    [woodParts, rosewoodMat],
    [brassParts, brassMat],
    [jadeParts, jadeMat],
  ] as [T.BufferGeometry[], T.Material][]) {
    const mesh = new T.Mesh(mergeNormalized(parts), mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.customDepthMaterial = depth
    scrollGroup.add(mesh)
  }

  group.add(scrollGroup)
}

// ============================================================================
// 2. Continuous Sculpted Song-Dynasty Mountain Ranges (ZERO Party-Hat Cones!)
// ============================================================================
interface PeakNode {
  s: number // position along spine [0..1]
  h: number // peak elevation above BASE_Y
  w: number // Gaussian longitudinal width
  skew?: number // asymmetric cliff skew
}

interface RangeSpec {
  name: string
  spine: [number, number][]
  segsU: number
  segsV: number
  halfWidthBack: number
  halfWidthFront: number
  peaks: PeakNode[]
  noiseScale: number
  seed: number
  cliffSharpness: number
  azuriteBias: number
}

interface MountainSample {
  x: number
  y: number
  z: number
  hAboveBase: number
  crestFactor: number
  frontSide: number
}

interface BuiltRange {
  spec: RangeSpec
  curve: T.CatmullRomCurve3
  evalPoint: (s: number, t: number) => MountainSample
}

function createRangeEvaluator(spec: RangeSpec): BuiltRange {
  const curve = new T.CatmullRomCurve3(
    spec.spine.map(([x, z]) => new T.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.5,
  )
  const tmpP = new T.Vector3()
  const tmpTan = new T.Vector3()

  // Each cross-section shares its spline tangent, peak envelope and meander.
  // Cache the last column, without changing the index grid or a single sample.
  let lastS = NaN, nx = 0, nz = 0, widthScale = 1, ridge = 0, envH = 0
  function evalPoint(s: number, t: number): MountainSample {
    const cs = clamp(s, 0, 1)
    const ct = clamp(t, -1, 1)
    if (cs !== lastS) {
      curve.getPointAt(cs, tmpP)
      curve.getTangentAt(cs, tmpTan)

      // Choose right-hand normal pointing generally SE (+X, +Z, toward campus/camera)
      nx = -tmpTan.z
      nz = tmpTan.x
      if (nx * 0.56 + nz * 0.93 < 0) {
        nx = -nx
        nz = -nz
      }
      const nLen = Math.hypot(nx, nz) || 1
      nx /= nLen
      nz /= nLen

      // Width narrows gracefully at both longitudinal ends of the chain
      const endTaper = smoothstep(0.0, 0.14, cs) * smoothstep(1.0, 0.86, cs)
      widthScale = 0.58 + 0.42 * endTaper
      // Longitudinal peak silhouette envelope (sovereign twin peaks + scenic saddles)
      envH = 0
      for (const pk of spec.peaks) {
        const ds = cs - pk.s
        const wSide = ds < 0 ? pk.w * (1 - (pk.skew ?? 0)) : pk.w * (1 + (pk.skew ?? 0))
        const g = Math.exp(-(ds * ds) / (2 * wSide * wSide))
        envH = Math.max(envH, pk.h * g) + Math.min(envH, pk.h * g) * 0.24
      }
      envH *= smoothstep(0.0, 0.08, cs) * smoothstep(1.0, 0.92, cs)

      ridge = (fbm2D(cs * 4.2 + spec.seed, spec.seed * 0.7, 3) - 0.5) * 0.52
      lastS = cs
    }
    const halfW = (ct >= 0 ? spec.halfWidthFront : spec.halfWidthBack) * widthScale

    // Subtle organic meander of the watershed ridge crest so spines look painted, not ruler-straight
    const ridgeMeander = ridge * (1 - Math.abs(ct))
    const lat = ct * halfW + ridgeMeander
    const wx = tmpP.x + nx * lat
    const wz = tmpP.z + nz * lat

    // Asymmetric cross-section: sheer Song axe-cut face on front (SE) shoulder, smooth sweeping apron at edges
    const absT = Math.abs(ct)
    const expCross = ct >= 0 ? 1.42 : 1.72
    const crossCore = Math.pow(Math.max(0, 1 - absT), expCross)
    // Smooth cosine feathering at |t| -> 1 so mountain skirts melt seamlessly to BASE_Y (-0.31)
    const edgeFeather = smoothstep(1.0, 0.74, absT)

    // Multi-octave ridged multifractal noise (斧劈皴 & 披麻皴 brushwork)
    const ns = spec.noiseScale
    const ridgePrimary = ridgedFbm(wx * ns + spec.seed, wz * ns + spec.seed * 1.7, 4)
    const ridgeDetail = ridgedFbm(wx * ns * 2.35 - spec.seed, wz * ns * 2.35 + spec.seed * 0.5, 3)
    const foldWave = 0.5 + 0.5 * Math.sin(wx * 1.45 - wz * 1.2 + fbm2D(wx * 0.9, wz * 0.9, 2) * 3.1)

    // Secondary foothills/buttresses projecting organically from the main ridge
    const buttress = Math.exp(-Math.pow((absT - 0.44) / 0.26, 2)) * ridgePrimary * 0.36
    let h = envH * (crossCore * (0.58 + 0.58 * ridgePrimary) + buttress) * edgeFeather

    // Sculpted 斧劈皴 (axe-cut) terraced cliff facets on steeper SE-facing upper slopes
    if (ct > 0.04 && ct < 0.78 && h > 0.25) {
      const strata = Math.sin(h * 7.8 + ridgeDetail * 2.4) * 0.055 * spec.cliffSharpness
      h += strata * smoothstep(0.25, 1.1, h) * smoothstep(0.78, 0.25, ct)
    }
    h += (ridgeDetail - 0.42) * 0.16 * envH * crossCore * edgeFeather
    h *= 0.92 + 0.14 * foldWave

    // 1) Exact scroll painting field boundary taper (never spills onto silk borders!)
    const [u, v] = toScrollUV(wx, wz)
    const scrollMask =
      smoothstep(FIELD_U_MIN + 0.12, FIELD_U_MIN + 0.85, u) *
      smoothstep(FIELD_U_MAX - 0.12, FIELD_U_MAX - 0.85, u) *
      smoothstep(FIELD_V_MIN + 0.12, FIELD_V_MIN + 0.82, v) *
      smoothstep(FIELD_V_MAX - 0.12, FIELD_V_MAX - 0.82, v)
    h *= scrollMask

    // 2) Exact campus perimeter SDF clearance (mathematically zero building/road clipping!)
    const dOut = distOutsidePerimeter(wx, wz)
    const campusMask = dOut <= 0 ? 0 : smoothstep(0.1, 0.95, dOut)
    h *= campusMask

    // 3) Title Clearance Composition: keep far-NW valley (x < -4.2, z < -4.5) and top-left screen zone serene (< 0.65)
    const nwCornerMask = 1 - smoothstep(-3.6, -5.0, wx) * smoothstep(-3.6, -5.2, wz) * 0.82
    const titleZoneMask = 1 - smoothstep(-1.4, -3.2, u) * smoothstep(-2.2, -3.8, v) * 0.84
    const maxTitleCap = nwCornerMask * titleZoneMask
    h *= maxTitleCap
    if (wx < -4.2 && wz < -4.5) {
      h = Math.min(h, 0.62)
    }

    h = Math.max(0, h)
    return {
      x: wx,
      y: BASE_Y + h,
      z: wz,
      hAboveBase: h,
      crestFactor: Math.max(0, 1 - absT * 2.4),
      frontSide: ct,
    }
  }

  return { spec, curve, evalPoint }
}

function buildMountainRangeMesh(
  built: BuiltRange,
  mat: T.MeshLambertMaterial,
  inkLineMat: T.LineBasicMaterial,
  depth: T.MeshDepthMaterial,
  group: T.Group,
) {
  const { segsU, segsV, azuriteBias } = built.spec
  const geo = new T.PlaneGeometry(1, 1, segsU, segsV)
  const pos = geo.attributes.position as T.BufferAttribute
  const count = pos.count
  const heights = new Float32Array(count)
  const crests = new Float32Array(count)
  const fronts = new Float32Array(count)
  const maxPeak = Math.max(...built.spec.peaks.map((p) => p.h), 1.5)

  // Deform subdivided PlaneGeometry into organic curving Song mountain range
  for (let ix = 0; ix <= segsU; ix++) {
    const s = ix / segsU
    for (let iy = 0; iy <= segsV; iy++) {
      const t = (iy / segsV) * 2 - 1
      const idx = iy * (segsU + 1) + ix
      const sample = built.evalPoint(s, t)
      pos.setXYZ(idx, sample.x, sample.y, sample.z)
      heights[idx] = sample.hAboveBase
      crests[idx] = sample.crestFactor
      fronts[idx] = sample.frontSide
    }
  }
  geo.computeVertexNormals()

  // Authentic 王希孟《千里江山图》 mineral pigment vertex coloring
  const nrm = geo.attributes.normal as T.BufferAttribute
  const colors = new Float32Array(count * 3)
  const cSilk = color('#E8DFC4')
  const cOchre = color('#BE9154')
  const cCliffOchre = color('#A97942')
  const cMalachite = color('#2C7E63')
  const cDeepGreen = color('#1B5B4D')
  const cAzurite = color('#144A5E')
  const cDeepAzurite = color('#0D3648')
  const cGoldOchre = color('#DCB96C')
  const cValleyInk = color('#19333A')
  const sunDir = new T.Vector3(-0.34, 0.82, 0.46).normalize()
  const tmpN = new T.Vector3()
  const tmpC = new T.Color()

  for (let i = 0; i < count; i++) {
    const h = heights[i]
    const hNorm = clamp(h / (maxPeak * 0.96), 0, 1)
    const wx = pos.getX(i)
    const wz = pos.getZ(i)
    tmpN.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i)).normalize()
    const slopeSteep = clamp(1 - tmpN.y, 0, 1) // 0 = flat, 1 = vertical cliff
    const sunFacing = clamp(tmpN.dot(sunDir), 0, 1)
    const brushTex = fbm2D(wx * 2.1 + built.spec.seed, wz * 2.1 - built.spec.seed, 3)

    // 1) Base Xuan silk -> warm mineral ochre foothills
    tmpC.copy(cSilk).lerp(cOchre, smoothstep(0.015, 0.28, h))

    // 2) Mid-elevation lush stone malachite green (石绿)
    const greenBlend = smoothstep(0.14, 0.44, hNorm + (brushTex - 0.5) * 0.14)
    tmpC.lerp(cMalachite, greenBlend * (1 - slopeSteep * 0.35))

    // 3) Exposed ochre rock belly & axe-cut sheer cliff faces (赭石打底 / 斧劈皴)
    const cliffExpose = smoothstep(0.24, 0.62, slopeSteep) * smoothstep(0.1, 0.45, h) * (1 - smoothstep(0.72, 0.92, hNorm))
    tmpC.lerp(cCliffOchre, cliffExpose * (fronts[i] > 0 ? 0.72 : 0.46))

    // 4) Deep pine-shadow ravines & foothills
    const ravine = smoothstep(0.52, 0.22, brushTex) * smoothstep(0.2, 0.75, hNorm)
    tmpC.lerp(cDeepGreen, ravine * 0.42)

    // 5) High sovereign peaks crowned in deep mineral azurite blue (石青)
    const azurBlend = smoothstep(0.46 - azuriteBias, 0.84 - azuriteBias * 0.5, hNorm + (brushTex - 0.48) * 0.12)
    tmpC.lerp(cAzurite, azurBlend * 0.88)
    tmpC.lerp(cDeepAzurite, smoothstep(0.76, 0.98, hNorm) * 0.55)

    // 6) Delicate sunlit 泥金 (gold-ochre #DCB96C) ridge crests along sunlit peaks & arêtes
    const ridgeGold =
      smoothstep(0.32, 0.88, crests[i]) *
      smoothstep(0.36, 0.82, hNorm) *
      smoothstep(0.35, 0.88, sunFacing)
    tmpC.lerp(cGoldOchre, ridgeGold * 0.58)

    // 7) Subtle ink-wash shadow depth in deep back valleys
    if (fronts[i] < -0.15 && h > 0.25) {
      tmpC.lerp(cValleyInk, smoothstep(-0.15, -0.75, fronts[i]) * 0.22)
    }

    colors[i * 3] = tmpC.r
    colors[i * 3 + 1] = tmpC.g
    colors[i * 3 + 2] = tmpC.b
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))

  const mesh = new T.Mesh(geo, mat)
  mesh.name = built.spec.name
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.customDepthMaterial = depth
  group.add(mesh)

  // Selective sumi-ink cliff & ridge highlight lines (EdgesGeometry with threshold so only sculpted crags draw)
  const edges = new T.EdgesGeometry(geo, 16)
  const inkLines = new T.LineSegments(edges, inkLineMat)
  inkLines.renderOrder = 2
  group.add(inkLines)
}

// ============================================================================
// 3. Silky Painterly Layered Ink-Mist Ribbons (Custom ShaderMaterial, ZERO Balls!)
// ============================================================================
interface MistRibbonSpec {
  pts: [number, number, number][]
  width: number
  tiltRad: number
  phase: number
  opacity: number
}

function buildInkMistRibbons(group: T.Group) {
  const ribbons: MistRibbonSpec[] = [
    // 1) Valley saddle mist weaving BETWEEN Sovereign Back Range 1 and Mid-Ground Ridge 2
    {
      pts: [
        [-2.2, 0.62, -5.85],
        [0.4, 0.78, -6.65],
        [3.2, 0.88, -7.05],
        [5.8, 0.74, -6.25],
        [7.7, 0.54, -4.65],
      ],
      width: 1.55,
      tiltRad: 0.34,
      phase: 0.4,
      opacity: 0.52,
    },
    // 2) Lower foothill veil hugging the north-east mountain base behind Museum & East Campus
    {
      pts: [
        [-1.8, 0.32, -5.05],
        [1.1, 0.42, -5.65],
        [4.2, 0.46, -5.95],
        [6.9, 0.38, -4.85],
        [8.3, 0.26, -2.95],
      ],
      width: 1.38,
      tiltRad: 0.22,
      phase: 2.1,
      opacity: 0.46,
    },
    // 3) Serene far-NW misty valley opening veil (soft Xuan-colored airy layer below title!)
    {
      pts: [
        [-6.4, 0.26, -2.5],
        [-5.2, 0.36, -4.2],
        [-3.4, 0.44, -5.3],
        [-1.3, 0.48, -5.6],
      ],
      width: 1.48,
      tiltRad: 0.16,
      phase: 3.7,
      opacity: 0.38,
    },
    // 4) West Flank cliff-base cloud belt curling gracefully around West Bluffs
    {
      pts: [
        [-7.2, 0.38, -0.6],
        [-7.6, 0.54, 1.3],
        [-7.4, 0.52, 3.2],
        [-6.1, 0.34, 4.9],
      ],
      width: 1.35,
      tiltRad: 0.32,
      phase: 5.2,
      opacity: 0.48,
    },
    // 5) High cloud-belt grazing the Sovereign Twin Peaks upper shoulders (云腰锁峰)
    {
      pts: [
        [-0.8, 1.42, -6.55],
        [1.8, 1.66, -7.25],
        [4.5, 1.54, -7.15],
        [6.7, 1.24, -5.95],
      ],
      width: 1.18,
      tiltRad: 0.42,
      phase: 1.3,
      opacity: 0.44,
    },
    // 6) West Bluff mid-shoulder translucent cloud scarf
    {
      pts: [
        [-7.8, 0.96, 0.8],
        [-8.0, 1.16, 2.3],
        [-7.3, 0.94, 3.9],
      ],
      width: 0.96,
      tiltRad: 0.38,
      phase: 4.4,
      opacity: 0.42,
    },
    // 7) Gentle East-edge drifting ink-mist ribbon trailing toward the right roller
    {
      pts: [
        [6.8, 0.48, -5.4],
        [7.9, 0.56, -3.5],
        [8.4, 0.38, -1.3],
      ],
      width: 1.15,
      tiltRad: 0.26,
      phase: 6.1,
      opacity: 0.42,
    },
  ]

  const positions: number[] = []
  const uvs: number[] = []
  const phases: number[] = []
  const indices: number[] = []
  let vertOffset = 0

  const segsU = 44
  const segsV = 6
  const p = new T.Vector3()
  const tan = new T.Vector3()
  const side = new T.Vector3()
  const upVec = new T.Vector3(0, 1, 0)
  const bitan = new T.Vector3()

  for (const rb of ribbons) {
    const curve = new T.CatmullRomCurve3(rb.pts.map(([x, y, z]) => new T.Vector3(x, y, z)))
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU
      curve.getPointAt(u, p)
      curve.getTangentAt(u, tan).normalize()
      // Horizontal perpendicular vector pointing generally toward camera (SE)
      side.crossVectors(upVec, tan).normalize()
      if (side.x * 0.56 + side.z * 0.93 < 0) side.negate()
      // Tilt strip gently upward on its back edge so mist ribbons read with volumetric softness in ortho view
      bitan.copy(side).multiplyScalar(Math.cos(rb.tiltRad)).addScaledVector(upVec, Math.sin(rb.tiltRad))

      for (let iv = 0; iv <= segsV; iv++) {
        const v = iv / segsV
        const vOff = (v - 0.5) * rb.width
        // Subtle undulating wave along ribbon height
        const waveY = Math.sin(u * Math.PI * 3 + rb.phase) * 0.06 * (1 - Math.abs(v - 0.5) * 2)
        positions.push(p.x + bitan.x * vOff, p.y + bitan.y * vOff + waveY, p.z + bitan.z * vOff)
        uvs.push(u, v)
        phases.push(rb.phase, rb.opacity)
      }
    }

    const row = segsV + 1
    for (let iu = 0; iu < segsU; iu++) {
      for (let iv = 0; iv < segsV; iv++) {
        const a = vertOffset + iu * row + iv
        const b = a + row
        const c = b + 1
        const d = a + 1
        indices.push(a, b, d, b, c, d)
      }
    }
    vertOffset += (segsU + 1) * (segsV + 1)
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aPhase', new T.Float32BufferAttribute(phases, 2))
  geo.setIndex(indices)

  const mistMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      attribute vec2 aPhase;
      varying vec2 vUv;
      varying vec2 vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec3 pos = position;
        float drift = sin(uTime * 0.34 + uv.x * 5.2 + aPhase.x) * 0.045;
        pos.y += drift * sin(uv.x * 3.14159265);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      varying vec2 vUv;
      varying vec2 vPhase;

      float h21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = h21(i);
        float b = h21(i + vec2(1.0, 0.0));
        float c = h21(i + vec2(0.0, 1.0));
        float d = h21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float s = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          s += a * vnoise(p);
          p = p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        // Feather ALL 4 edges smoothly so zero geometric ribbon edges ever appear
        float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float edgeY = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.52, vUv.y);
        float envelope = edgeX * edgeY * vPhase.y * mix(1.0, 0.72, uDusk);
        if (envelope < 0.01) discard; // cloud is bounded by one
        // Silky slow-drifting curled cloud domain warp (云烟缥缈)
        vec2 q = vec2(vUv.x * 3.8 - uTime * 0.028 + vPhase.x, vUv.y * 2.2);
        float warp = fbm(q + vec2(0.0, sin(vUv.x * 6.0 + uTime * 0.14) * 0.18));
        float wisp = fbm(q * 1.45 + vec2(warp * 1.35, -warp * 0.65));
        float strand = 0.5 + 0.5 * sin(vUv.y * 6.283 + warp * 4.2 + uTime * 0.12);
        float cloud = smoothstep(0.24, 0.78, wisp * 0.76 + strand * 0.24);

        float alpha = cloud * envelope;
        if (alpha < 0.01) discard;

        vec3 dayWarm = mix(vec3(0.95, 0.92, 0.84), vec3(0.84, 0.90, 0.86), vUv.y * 0.55 + warp * 0.3);
        vec3 duskCool = mix(vec3(0.36, 0.48, 0.54), vec3(0.62, 0.74, 0.76), vUv.y * 0.55 + warp * 0.3);
        vec3 col = mix(dayWarm, duskCool, uDusk);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const mistMesh = new T.Mesh(geo, mistMat)
  mistMesh.name = 'shanshui-ink-mist-ribbons'
  mistMesh.renderOrder = 3
  mistMesh.frustumCulled = false
  group.add(mistMesh)

  return mistMat
}

// ============================================================================
// 4. Genuine Sweeping Upturned-Eave Pavilions (飞檐重檐六角亭)
// ============================================================================
function buildCurvedHexRoofGeometry(
  outerR: number,
  topR: number,
  height: number,
  flareUp: number,
  angSegs = 6,
  radSegs = 7,
) {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const sides = 6
  const cApex = color('#154741')
  const cMid = color('#1E6053')
  const cEave = color('#2D7A63')
  const cGoldEdge = color('#B99A58')
  const tmpC = new T.Color()

  const evalRoofPt = (side: number, u: number, v: number): [number, number, number] => {
    const a0 = (side * Math.PI * 2) / sides
    const a1 = ((side + 1) * Math.PI * 2) / sides
    const corner = Math.abs(u - 0.5) * 2 // 0 at edge midpoint, 1 at hip corner
    // Outward flare along the 6 corners as we reach the flying eaves
    const rScale = topR + (outerR - topR) * v
    const cornerOut = 1 + 0.16 * Math.pow(corner, 2.2) * Math.pow(v, 2.1)
    const dirX = (1 - u) * Math.cos(a0) + u * Math.cos(a1)
    const dirZ = (1 - u) * Math.sin(a0) + u * Math.sin(a1)
    const x = dirX * rScale * cornerOut
    const z = dirZ * rScale * cornerOut
    // Concave Song 举折 roof profile + dramatic upturned 飞檐翘角 corner lift
    const baseY = height * Math.pow(1 - v, 1.55)
    const liftY = flareUp * Math.pow(corner, 2.4) * Math.pow(v, 2.5)
    return [x, baseY + liftY, z]
  }

  let baseIdx = 0
  for (let side = 0; side < sides; side++) {
    for (let iv = 0; iv <= radSegs; iv++) {
      const v = iv / radSegs
      for (let iu = 0; iu <= angSegs; iu++) {
        const u = iu / angSegs
        const [x, y, z] = evalRoofPt(side, u, v)
        positions.push(x, y, z)
        const corner = Math.abs(u - 0.5) * 2
        // Glazed malachite roof tiles shifting darker near apex and glinting warm jade-gold at upturned corners
        tmpC.copy(cApex).lerp(cMid, smoothstep(0.0, 0.55, v)).lerp(cEave, smoothstep(0.5, 1.0, v))
        tmpC.lerp(cGoldEdge, Math.pow(corner, 3) * Math.pow(v, 2.4) * 0.45)
        colors.push(tmpC.r, tmpC.g, tmpC.b)
      }
    }
    const row = angSegs + 1
    for (let iv = 0; iv < radSegs; iv++) {
      for (let iu = 0; iu < angSegs; iu++) {
        const a = baseIdx + iv * row + iu
        const b = a + 1
        const c = a + row + 1
        const d = a + row
        indices.push(a, d, b, b, d, c)
      }
    }
    baseIdx += (radSegs + 1) * (angSegs + 1)
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return { geo, evalRoofPt }
}

interface PavilionPlacement {
  pos: T.Vector3
  scale: number
  rotY: number
  embedDepth: number // stone masonry sub-foundation embedded solidly into mountain rock or island
}

function buildPavilions(
  placements: PavilionPlacement[],
  group: T.Group,
  depth: T.MeshDepthMaterial,
) {
  const stoneParts: T.BufferGeometry[] = []
  const vermilionParts: T.BufferGeometry[] = []
  const goldParts: T.BufferGeometry[] = []
  const roofParts: T.BufferGeometry[] = []
  const ridgeInkPts: number[] = []

  // Turned gilded-bronze lotus-gourd finial profile (鎏金宝顶)
  const finialProfile = [
    new T.Vector2(0.0, 0.0),
    new T.Vector2(0.022, 0.004),
    new T.Vector2(0.015, 0.015),
    new T.Vector2(0.02, 0.026),
    new T.Vector2(0.012, 0.039),
    new T.Vector2(0.006, 0.052),
    new T.Vector2(0.0, 0.064),
  ]

  const mXform = new T.Matrix4()
  const qRot = new T.Quaternion()
  const eRot = new T.Euler()
  const sVec = new T.Vector3()
  const vA = new T.Vector3()
  const vB = new T.Vector3()

  for (const pl of placements) {
    qRot.setFromEuler(eRot.set(0, pl.rotY, 0))
    mXform.compose(pl.pos, qRot, sVec.set(pl.scale, pl.scale, pl.scale))

    const addPart = (list: T.BufferGeometry[], g: T.BufferGeometry) => {
      g.applyMatrix4(mXform)
      list.push(g)
    }

    // 1) Solid stone masonry foundation anchored into mountain/island + stepped white marble pedestal (须弥座)
    const subH = pl.embedDepth / pl.scale
    if (subH > 0.01) {
      const sub = new T.CylinderGeometry(0.132, 0.165, subH, 6)
      sub.translate(0, -subH / 2 + 0.005, 0)
      addPart(stoneParts, sub)
    }
    const base1 = new T.CylinderGeometry(0.132, 0.138, 0.018, 6)
    base1.translate(0, 0.009, 0)
    addPart(stoneParts, base1)
    const base2 = new T.CylinderGeometry(0.118, 0.124, 0.018, 6)
    base2.translate(0, 0.027, 0)
    addPart(stoneParts, base2)

    // 2) 6 Vermilion Lacquer Pillars (朱红漆柱) + Carved White-Marble Balustrades (汉白玉栏杆)
    const colR = 0.088
    const railR = 0.112
    const colH = 0.145
    const colBaseY = 0.036

    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI * 2) / 6
      const a1 = ((i + 1) * Math.PI * 2) / 6
      const cx0 = Math.cos(a0) * colR
      const cz0 = Math.sin(a0) * colR

      const pillar = new T.CylinderGeometry(0.0095, 0.011, colH, 8)
      pillar.translate(cx0, colBaseY + colH / 2, cz0)
      addPart(vermilionParts, pillar)

      // Carved stone pillar drum base (柱础)
      const drum = new T.CylinderGeometry(0.014, 0.016, 0.014, 8)
      drum.translate(cx0, colBaseY + 0.007, cz0)
      addPart(stoneParts, drum)

      // Balustrade corner post & horizontal rails (skip 1 side as entrance stair opening)
      const rx0 = Math.cos(a0) * railR
      const rz0 = Math.sin(a0) * railR
      const rx1 = Math.cos(a1) * railR
      const rz1 = Math.sin(a1) * railR
      const post = new T.BoxGeometry(0.011, 0.034, 0.011)
      post.translate(rx0, colBaseY + 0.017, rz0)
      addPart(stoneParts, post)

      if (i !== 1) {
        const dx = rx1 - rx0
        const dz = rz1 - rz0
        const segL = Math.hypot(dx, dz)
        const segA = Math.atan2(dz, dx)
        for (const ry of [0.015, 0.03]) {
          const rail = new T.BoxGeometry(segL, 0.0065, 0.007)
          rail.rotateY(-segA)
          rail.translate((rx0 + rx1) / 2, colBaseY + ry, (rz0 + rz1) / 2)
          addPart(stoneParts, rail)
        }
      }

      // Upper bracket architrave beam (额枋) connecting pillars
      const cx1 = Math.cos(a1) * colR
      const cz1 = Math.sin(a1) * colR
      const bLen = Math.hypot(cx1 - cx0, cz1 - cz0)
      const bAng = Math.atan2(cz1 - cz0, cx1 - cx0)
      const beam = new T.BoxGeometry(bLen, 0.018, 0.014)
      beam.rotateY(-bAng)
      beam.translate((cx0 + cx1) / 2, colBaseY + colH - 0.008, (cz0 + cz1) / 2)
      addPart(vermilionParts, beam)
    }

    // 3) Lower Sweeping Upturned-Eave Hexagonal Roof (下层飞檐)
    const lowerY = colBaseY + colH - 0.01
    const lowerRoof = buildCurvedHexRoofGeometry(0.162, 0.062, 0.095, 0.036)
    lowerRoof.geo.translate(0, lowerY, 0)
    addPart(roofParts, lowerRoof.geo)

    // Raised curved hip-ridges & gilded upturned corner tips (垂脊 & 翘角)
    for (const [roofObj, ryOffset, radEnd] of [
      [lowerRoof, lowerY, 7],
    ] as const) {
      for (let side = 0; side < 6; side++) {
        const pts: T.Vector3[] = []
        for (let iv = 0; iv <= radEnd; iv++) {
          const [rx, ry, rz] = roofObj.evalRoofPt(side, 0, iv / radEnd)
          pts.push(new T.Vector3(rx, ry + ryOffset + 0.004, rz))
        }
        const ridgeCurve = new T.CatmullRomCurve3(pts)
        addPart(goldParts, new T.TubeGeometry(ridgeCurve, 8, 0.0042, 5, false))
        for (let k = 0; k < pts.length - 1; k++) {
          vA.copy(pts[k]).applyMatrix4(mXform)
          vB.copy(pts[k + 1]).applyMatrix4(mXform)
          ridgeInkPts.push(vA.x, vA.y + 0.002, vA.z, vB.x, vB.y + 0.002, vB.z)
        }
      }
    }

    // 4) Upper Clerestory Vermilion Drum (重檐平座)
    const upperDrumY = lowerY + 0.072
    const upperDrum = new T.CylinderGeometry(0.064, 0.068, 0.056, 6)
    upperDrum.translate(0, upperDrumY + 0.028, 0)
    addPart(vermilionParts, upperDrum)

    // Gold collar frieze around upper drum
    const collar = new T.CylinderGeometry(0.071, 0.071, 0.011, 6)
    collar.translate(0, upperDrumY + 0.05, 0)
    addPart(goldParts, collar)

    // 5) Upper Sweeping Upturned-Eave Hexagonal Roof (上层重檐飞角)
    const upperRoofY = upperDrumY + 0.048
    const upperRoof = buildCurvedHexRoofGeometry(0.122, 0.005, 0.105, 0.032)
    upperRoof.geo.translate(0, upperRoofY, 0)
    addPart(roofParts, upperRoof.geo)

    for (let side = 0; side < 6; side++) {
      const pts: T.Vector3[] = []
      for (let iv = 0; iv <= 7; iv++) {
        const [rx, ry, rz] = upperRoof.evalRoofPt(side, 0, iv / 7)
        pts.push(new T.Vector3(rx, ry + upperRoofY + 0.004, rz))
      }
      const ridgeCurve = new T.CatmullRomCurve3(pts)
      addPart(goldParts, new T.TubeGeometry(ridgeCurve, 8, 0.0038, 5, false))
      for (let k = 0; k < pts.length - 1; k++) {
        vA.copy(pts[k]).applyMatrix4(mXform)
        vB.copy(pts[k + 1]).applyMatrix4(mXform)
        ridgeInkPts.push(vA.x, vA.y + 0.002, vA.z, vB.x, vB.y + 0.002, vB.z)
      }
    }

    // 6) Turned Gilded-Bronze Lotus-Gourd Finial (鎏金宝顶)
    const finial = new T.LatheGeometry(finialProfile, 14)
    finial.translate(0, upperRoofY + 0.102, 0)
    addPart(goldParts, finial)
  }

  const stoneMat = new T.MeshLambertMaterial({ color: color('#EAE3D3') })
  const vermilionMat = new T.MeshLambertMaterial({ color: color('#A62D24') })
  const goldMat = new T.MeshStandardMaterial({
    color: color('#E0B552'),
    roughness: 0.3,
    metalness: 0.65,
  })
  const roofMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })

  for (const [parts, mat] of [
    [stoneParts, stoneMat],
    [vermilionParts, vermilionMat],
    [goldParts, goldMat],
  ] as [T.BufferGeometry[], T.Material][]) {
    const mesh = new T.Mesh(mergeNormalized(parts), mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.customDepthMaterial = depth
    group.add(mesh)
  }

  // Roof parts carry vertex colors so merge with color attribute preserved
  const nonIndexedRoofs = roofParts.map((r) => {
    const g = r.index ? r.toNonIndexed() : r.clone()
    r.dispose()
    return g
  })
  const mergedRoofs = mergeGeometries(nonIndexedRoofs, false)!
  for (const g of nonIndexedRoofs) g.dispose()
  const roofMesh = new T.Mesh(mergedRoofs, roofMat)
  roofMesh.castShadow = true
  roofMesh.receiveShadow = true
  roofMesh.customDepthMaterial = depth
  group.add(roofMesh)

  const ridgeGeo = new T.BufferGeometry()
  ridgeGeo.setAttribute('position', new T.Float32BufferAttribute(ridgeInkPts, 3))
  const ridgeLines = new T.LineSegments(
    ridgeGeo,
    new T.LineBasicMaterial({ color: color('#142426'), transparent: true, opacity: 0.56 }),
  )
  ridgeLines.renderOrder = 2
  group.add(ridgeLines)
}

// ============================================================================
// 5. Curved Vermilion-and-Stone Arched Footbridge Spanning Yan Lake (朱栏石拱桥)
// ============================================================================
function buildArchedBridge(group: T.Group, depth: T.MeshDepthMaterial) {
  // Spans cleanly over Yan Lake NW open water from shore (-3.76, 0.59) to island NW edge (-3.31, 0.73)
  const a = new T.Vector3(-3.76, 0.025, 0.59)
  const b = new T.Vector3(-3.31, 0.025, 0.73)
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const span = a.distanceTo(b)
  const angle = Math.atan2(b.z - a.z, b.x - a.x)
  const width = 0.088
  const archRise = 0.105
  const segs = 16

  const stoneParts: T.BufferGeometry[] = []
  const vermilionParts: T.BufferGeometry[] = []
  const goldParts: T.BufferGeometry[] = []

  const deckY = (u: number) => 0.018 + archRise * Math.cos((u - 0.5) * Math.PI)
  const soffitY = (u: number) => 0.002 + (archRise - 0.016) * Math.cos((u - 0.5) * Math.PI)

  // Arched stone deck segments & spandrel arch side cheeks (石拱券与踏步)
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs
    const u1 = (i + 1) / segs
    const um = (u0 + u1) / 2
    const x0 = (u0 - 0.5) * span
    const x1 = (u1 - 0.5) * span
    const y0 = deckY(u0)
    const y1 = deckY(u1)
    const dx = x1 - x0
    const dy = y1 - y0
    const segLen = Math.hypot(dx, dy) + 0.004
    const pitch = Math.atan2(dy, dx)

    // Carved limestone deck block
    const deck = new T.BoxGeometry(segLen, 0.018, width)
    deck.rotateZ(pitch)
    deck.translate((x0 + x1) / 2, (y0 + y1) / 2 - 0.006, 0)
    stoneParts.push(deck)

    // Stepped stone treads along steeper bridge flanks
    if (i > 0 && i < segs - 1) {
      const step = new T.BoxGeometry(span / segs * 0.85, 0.007, width * 0.86)
      step.translate((x0 + x1) / 2, (y0 + y1) / 2 + 0.004, 0)
      stoneParts.push(step)
    }

    // Semicircular limestone arch voussoir ribs flanking both edges
    const sy0 = soffitY(u0)
    const sy1 = soffitY(u1)
    const spitch = Math.atan2(sy1 - sy0, dx)
    for (const side of [-1, 1]) {
      const voussoir = new T.BoxGeometry(segLen, 0.016, 0.014)
      voussoir.rotateZ(spitch)
      voussoir.translate((x0 + x1) / 2, (sy0 + sy1) / 2, side * (width * 0.44))
      stoneParts.push(voussoir)
    }
    void um
  }

  // Solid stone abutments resting firmly on both lake shores
  for (const side of [-1, 1]) {
    const abut = new T.BoxGeometry(0.064, 0.044, width + 0.024)
    abut.translate(side * (span * 0.48), 0.008, 0)
    stoneParts.push(abut)
  }

  // Sweeping curved vermilion lacquer balustrades (朱红拱桥栏杆) + vertical posts & gilded lotus finials
  const postCount = 9
  for (const side of [-1, 1]) {
    const zSide = side * (width * 0.45)
    const topPts: T.Vector3[] = []
    const midPts: T.Vector3[] = []
    for (let i = 0; i <= 14; i++) {
      const u = i / 14
      const x = (u - 0.5) * span
      const y = deckY(u)
      topPts.push(new T.Vector3(x, y + 0.038, zSide))
      midPts.push(new T.Vector3(x, y + 0.02, zSide))
    }
    vermilionParts.push(new T.TubeGeometry(new T.CatmullRomCurve3(topPts), 20, 0.0045, 6, false))
    vermilionParts.push(new T.TubeGeometry(new T.CatmullRomCurve3(midPts), 20, 0.0032, 6, false))

    for (let i = 0; i < postCount; i++) {
      const u = i / (postCount - 1)
      const x = (u - 0.5) * span
      const y = deckY(u)
      const isMajor = i === 0 || i === postCount - 1 || i === Math.floor(postCount / 2)
      const postH = isMajor ? 0.048 : 0.04
      const post = new T.BoxGeometry(isMajor ? 0.01 : 0.0075, postH, isMajor ? 0.01 : 0.0075)
      post.translate(x, y + postH / 2, zSide)
      vermilionParts.push(post)
      if (isMajor) {
        const cap = new T.SphereGeometry(0.0075, 8, 6)
        cap.translate(x, y + postH + 0.005, zSide)
        goldParts.push(cap)
      }
    }
  }

  const bridgeGroup = new T.Group()
  bridgeGroup.name = 'yan-lake-arched-bridge'
  bridgeGroup.position.copy(mid)
  bridgeGroup.rotation.y = -angle

  const stoneMat = new T.MeshLambertMaterial({ color: color('#E1D8C4') })
  const vermilionMat = new T.MeshLambertMaterial({ color: color('#AA2E24') })
  const goldMat = new T.MeshStandardMaterial({ color: color('#DFB552'), roughness: 0.3, metalness: 0.68 })

  for (const [parts, mat] of [
    [stoneParts, stoneMat],
    [vermilionParts, vermilionMat],
    [goldParts, goldMat],
  ] as [T.BufferGeometry[], T.Material][]) {
    const mesh = new T.Mesh(mergeNormalized(parts), mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.customDepthMaterial = depth
    bridgeGroup.add(mesh)
  }

  group.add(bridgeGroup)
}

// ============================================================================
// 6. Sculpted Azurite-and-Ochre Lakeside & Foothill Scholar Rocks (青绿坡石)
// ============================================================================
function buildScholarRocks(
  ranges: BuiltRange[],
  group: T.Group,
  depth: T.MeshDepthMaterial,
) {
  const specs: { x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number; seed: number }[] = []

  // Lakeside scholar rocks nestled organically along Yan Lake banks & island coves
  const lakesideCoords: [number, number, number, number][] = [
    [-3.12, 0.66, 0.13, 0.09],
    [-3.36, 0.85, 0.12, 0.085],
    [-3.84, 0.56, 0.16, 0.11],
    [-3.72, 0.52, 0.11, 0.075],
    [-3.24, 0.36, 0.15, 0.1],
    [-2.74, 0.22, 0.18, 0.12],
    [-2.62, 0.48, 0.14, 0.095],
    [-2.48, 0.86, 0.17, 0.12],
    [-2.78, 0.94, 0.13, 0.085],
    [-3.05, 1.12, 0.15, 0.105],
    [-3.52, 1.24, 0.16, 0.11],
    [-3.98, 0.72, 0.15, 0.1],
    [-3.14, 0.91, 0.11, 0.075],
  ]
  for (let i = 0; i < lakesideCoords.length; i++) {
    const [x, z, r, h] = lakesideCoords[i]
    specs.push({
      x,
      y: 0.022 + h * 0.28,
      z,
      sx: r * (0.9 + hash(i * 3.1) * 0.45),
      sy: h * (0.85 + hash(i * 5.3) * 0.5),
      sz: r * (0.75 + hash(i * 7.7) * 0.45),
      rot: hash(i * 11.1) * Math.PI * 2,
      seed: i * 17.3 + 5,
    })
  }

  // Foothill azurite-and-ochre rock outcrops anchoring mountain ranges into Xuan silk
  for (let rIdx = 0; rIdx < ranges.length; rIdx++) {
    const rng = ranges[rIdx]
    const nRocks = rIdx === 0 ? 8 : 7
    for (let i = 0; i < nRocks; i++) {
      const s = 0.14 + (i / (nRocks - 1)) * 0.72 + (hash(rIdx * 31 + i * 7) - 0.5) * 0.05
      const t = 0.56 + hash(rIdx * 19 + i * 13) * 0.24
      const pt = rng.evalPoint(s, t)
      if (pt.hAboveBase < 0.05 || distOutsidePerimeter(pt.x, pt.z) < 0.35) continue
      const sc = 0.24 + hash(rIdx * 43 + i * 11) * 0.22
      specs.push({
        x: pt.x,
        y: pt.y + sc * 0.18,
        z: pt.z,
        sx: sc * 1.15,
        sy: sc * 0.85,
        sz: sc * 0.9,
        rot: hash(rIdx * 29 + i * 5) * Math.PI * 2,
        seed: rIdx * 100 + i * 23.7,
      })
    }
  }

  const cOchre = color('#BE9052')
  const cMalach = color('#2B7B60')
  const cAzur = color('#164B5E')
  const cGold = color('#D8B56A')
  const tmpC = new T.Color()
  const rockParts: T.BufferGeometry[] = []

  for (const sp of specs) {
    const g = new T.IcosahedronGeometry(1, 2).toNonIndexed()
    const pos = g.attributes.position as T.BufferAttribute
    const cols = new Float32Array(pos.count * 3)
    const cosR = Math.cos(sp.rot)
    const sinR = Math.sin(sp.rot)

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i)
      const vy = pos.getY(i)
      const vz = pos.getZ(i)
      // Craggy Song Taihu / axe-cut vertical rock folds
      const n1 = ridgedFbm(vx * 1.8 + sp.seed, vz * 1.8 + vy * 1.4, 3)
      const crease = 0.72 + 0.52 * n1
      // Flatten underside so rock seats naturally into shore/paper
      const flatY = vy < -0.25 ? -0.25 + (vy + 0.25) * 0.35 : vy
      const lx = vx * crease * sp.sx
      const ly = flatY * crease * sp.sy
      const lz = vz * crease * sp.sz
      pos.setXYZ(i, sp.x + lx * cosR - lz * sinR, sp.y + ly, sp.z + lx * sinR + lz * cosR)

      const hFrac = clamp((flatY + 0.35) / 1.35, 0, 1)
      tmpC.copy(cOchre).lerp(cMalach, smoothstep(0.18, 0.62, hFrac))
      tmpC.lerp(cAzur, smoothstep(0.58, 0.95, hFrac) * 0.8)
      tmpC.lerp(cGold, smoothstep(0.78, 1.0, hFrac) * 0.28)
      cols[i * 3] = tmpC.r
      cols[i * 3 + 1] = tmpC.g
      cols[i * 3 + 2] = tmpC.b
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3))
    if (g.attributes.uv) g.deleteAttribute('uv')
    g.computeVertexNormals()
    rockParts.push(g)
  }

  const merged = mergeGeometries(rockParts, false)!
  for (const g of rockParts) g.dispose()
  const rockMesh = new T.Mesh(merged, new T.MeshLambertMaterial({ vertexColors: true }))
  rockMesh.name = 'shanshui-scholar-rocks'
  rockMesh.castShadow = true
  rockMesh.receiveShadow = true
  rockMesh.customDepthMaterial = depth
  group.add(rockMesh)

  const rockEdges = new T.LineSegments(
    new T.EdgesGeometry(merged, 28),
    new T.LineBasicMaterial({ color: color('#152527'), transparent: true, opacity: 0.32 }),
  )
  rockEdges.renderOrder = 2
  group.add(rockEdges)
}

// ============================================================================
// 7. Multi-Layer Ink-Dot Pine Groves (层叠古松 & 点苔) — Campus + Mountain Foothills
// ============================================================================
function createGnarledTrunkGeo() {
  // Crooked Chinese scholar-pine trunk via curved CatmullRomCurve3 (not a straight stick!)
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(0.016, 0.32, 0.008),
    new T.Vector3(-0.012, 0.68, -0.006),
    new T.Vector3(0.018, 1.0, 0.01),
  ])
  const tube = new T.TubeGeometry(curve, 7, 0.017, 6, false)
  // Taper smoothly from gnarled base to slender upper bough
  const pos = tube.attributes.position as T.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const y = clamp(pos.getY(i), 0, 1)
    const pt = curve.getPoint(y)
    const taper = 1.28 - y * 0.56
    pos.setX(i, pt.x + (pos.getX(i) - pt.x) * taper)
    pos.setZ(i, pt.z + (pos.getZ(i) - pt.z) * taper)
  }
  tube.computeVertexNormals()
  return tube
}

function createPineCloudPadGeo() {
  // Sculpted flat-topped lobed Song pine cloud pad (松针云片)
  const g = new T.CylinderGeometry(0.52, 0.36, 0.24, 11, 2)
  const pos = g.attributes.position as T.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const a = Math.atan2(z, x)
    const r = Math.hypot(x, z)
    const lobe = 1 + 0.14 * Math.sin(a * 3 + 0.5) + 0.09 * Math.cos(a * 5 - 0.8)
    // Gently domed flat-ish crown top, crisp flat underside
    const domeY = y > 0 ? y * (0.85 + 0.35 * (1 - clamp(r / 0.52, 0, 1))) : y * 0.72
    pos.setXYZ(i, x * lobe, domeY, z * lobe)
  }
  g.computeVertexNormals()
  return g
}

function buildPineGroves(
  k: Kit,
  plants: Plant[],
  ranges: BuiltRange[],
  group: T.Group,
  depth: T.MeshDepthMaterial,
) {
  // Sample miniature mountain-slope pines & 点苔 moss-dot tufts along foothills & ridges
  const mtnPines: { x: number; y: number; z: number; scale: number; seed: number }[] = []
  for (let rIdx = 0; rIdx < ranges.length; rIdx++) {
    const rng = ranges[rIdx]
    const samples = rIdx === 0 ? 44 : rIdx === 1 ? 32 : 26
    for (let i = 0; i < samples; i++) {
      const s = 0.1 + (i / samples) * 0.8 + (hash(rIdx * 53 + i * 11) - 0.5) * 0.04
      const t = 0.18 + hash(rIdx * 29 + i * 17) * 0.56 // SE-facing scenic slopes & foothills
      const pt = rng.evalPoint(s, t)
      if (pt.hAboveBase < 0.08 || pt.hAboveBase > 1.75) continue
      if (distOutsidePerimeter(pt.x, pt.z) < 0.32) continue
      mtnPines.push({
        x: pt.x,
        y: pt.y,
        z: pt.z,
        scale: 0.055 + hash(rIdx * 71 + i * 9) * 0.052,
        seed: rIdx * 100 + i,
      })
    }
  }

  const campusTrees = plants.filter((v) => v.tree)
  const totalTrunks = campusTrees.length + mtnPines.length
  const totalPads = campusTrees.length * 4 + (plants.length - campusTrees.length) + mtnPines.length * 2

  const tGeo = createGnarledTrunkGeo()
  const cGeo = createPineCloudPadGeo()
  const tInfo = new Float32Array(totalTrunks * 4)
  const cInfo = new Float32Array(totalPads * 4)
  for (let i = 0; i < totalTrunks; i++) {
    tInfo[i * 4] = -1
    tInfo[i * 4 + 2] = 6
  }
  for (let i = 0; i < totalPads; i++) {
    cInfo[i * 4] = -1
    cInfo[i * 4 + 2] = 6
  }
  tGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(tInfo, 4))
  cGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(cInfo, 4))

  const trunks = new T.InstancedMesh(tGeo, k.instanceMaterial, totalTrunks)
  const crowns = new T.InstancedMesh(cGeo, k.instanceMaterial, totalPads)
  trunks.customDepthMaterial = crowns.customDepthMaterial = depth
  trunks.castShadow = crowns.castShadow = true
  trunks.receiveShadow = crowns.receiveShadow = true

  const pineColors = ['#14423E', '#1E5D4E', '#113638', '#2B7059', '#1D5054', '#246452']
  const ochreAccent = '#7C653A' // Occasional Song autumn-ochre pine accent (点赭)
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()
  let ti = 0
  let ci = 0

  // 1) Campus Ink-Dot Pine Groves (replacing default spheres)
  for (const pl of plants) {
    const h = pl.r * 2.55
    const r = pl.r / 115
    const yaw = hash(pl.i * 11.3) * Math.PI * 2
    p.copy(V([pl.x, 0, pl.z]))

    if (pl.tree) {
      const lean = (hash(pl.i * 3.7) - 0.5) * 0.24
      p.y = 1.4 / 115
      q.setFromEuler(e.set(lean * 0.4, yaw, lean))
      trunks.setMatrixAt(ti, m.compose(p, q, s.set(1.1, (h * 0.9) / 115, 1.1)))
      trunks.setColorAt(ti++, color('#28221D'))

      // 4 Asymmetric cantilevered flat pine cloud tiers (层叠云松)
      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)
      const tiers: [number, number, number, number, number][] = [
        [0.0, 0.56, 0.0, 1.92, 0.68],
        [r * 0.52, 0.72, r * 0.22, 1.48, 0.6],
        [-r * 0.42, 0.86, -r * 0.26, 1.24, 0.56],
        [r * 0.14, 1.01, -r * 0.08, 0.92, 0.52],
      ]
      const isOchre = pl.i % 13 === 0
      for (let t = 0; t < tiers.length; t++) {
        const [ox, hy, oz, ws, hs] = tiers[t]
        p.copy(V([pl.x, 1.9 + h * hy, pl.z]))
        p.x += ox * cosY - oz * sinY
        p.z += ox * sinY + oz * cosY
        q.setFromEuler(e.set(0, yaw + t * 1.1, 0))
        crowns.setMatrixAt(ci, m.compose(p, q, s.set(ws * r, hs * r, ws * r * 0.84)))
        crowns.setColorAt(ci++, color(isOchre && t > 1 ? ochreAccent : pineColors[(pl.i + t) % pineColors.length]))
      }
    } else {
      // Ink-dot shrub & moss-dot pad (点苔)
      p.y = (1.9 + pl.r * 0.34) / 115
      q.setFromEuler(e.set(0, yaw, 0))
      crowns.setMatrixAt(ci, m.compose(p, q, s.set(1.45 * r, 0.65 * r, 1.32 * r)))
      crowns.setColorAt(ci++, color(pineColors[pl.i % pineColors.length]))
    }
  }

  // 2) Miniature Mountain Foothill & Ridge Pine Groves (山腰古松点苔)
  for (const mp of mtnPines) {
    const yaw = hash(mp.seed * 7.3) * Math.PI * 2
    const th = mp.scale * 2.1
    q.setFromEuler(e.set((hash(mp.seed * 2.1) - 0.5) * 0.2, yaw, (hash(mp.seed * 5.7) - 0.5) * 0.2))
    trunks.setMatrixAt(ti, m.compose(p.set(mp.x, mp.y - 0.015, mp.z), q, s.set(0.85, th, 0.85)))
    trunks.setColorAt(ti++, color('#241F1B'))

    for (let kTier = 0; kTier < 2; kTier++) {
      const ws = kTier === 0 ? 2.15 : 1.38
      const py = mp.y + th * (kTier === 0 ? 0.64 : 0.94)
      const ox = kTier === 0 ? 0 : Math.cos(yaw) * mp.scale * 0.35
      const oz = kTier === 0 ? 0 : Math.sin(yaw) * mp.scale * 0.35
      q.setFromEuler(e.set(0, yaw + kTier * 1.4, 0))
      crowns.setMatrixAt(ci, m.compose(p.set(mp.x + ox, py, mp.z + oz), q, s.set(ws * mp.scale, 0.62 * mp.scale, ws * mp.scale * 0.88)))
      crowns.setColorAt(ci++, color(pineColors[(mp.seed + kTier) % pineColors.length]))
    }
  }

  group.add(trunks, crowns)
}

// ============================================================================
// 8. 3 Detailed Animated Wooden Sampan Boats (乌篷小舟) with Glowing Bow Lanterns
// ============================================================================
interface SampanHandle {
  group: T.Group
  cx: number
  cz: number
  rx: number
  rz: number
  tilt: number
  speed: number
  phase: number
  haloMat: T.MeshBasicMaterial
  lanternMat: T.MeshBasicMaterial
}

function buildCurvedSampanHullGeo() {
  // Sculpted tapered wooden sampan hull with upturned bow & stern
  const shape = new T.Shape()
  shape.moveTo(-0.075, 0)
  shape.quadraticCurveTo(-0.032, 0.024, 0, 0.025)
  shape.quadraticCurveTo(0.038, 0.024, 0.082, 0)
  shape.quadraticCurveTo(0.038, -0.024, 0, -0.025)
  shape.quadraticCurveTo(-0.032, -0.024, -0.075, 0)

  const geo = new T.ExtrudeGeometry(shape, { depth: 0.017, bevelEnabled: false, curveSegments: 8 })
  geo.rotateX(-Math.PI / 2)
  // Bend bow & stern smoothly upward like a classic Jiangnan/Song wooden boat
  const pos = geo.attributes.position as T.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const curveLift = (x * x) * 2.4
    // Narrow the keel slightly on bottom vertices
    const z = pos.getZ(i) * (y < 0.005 ? 0.68 : 1.0)
    pos.setXYZ(i, x, y + curveLift, z)
  }
  geo.computeVertexNormals()
  return geo
}

function buildSampanBoats(group: T.Group, depth: T.MeshDepthMaterial): SampanHandle[] {
  const hullGeo = buildCurvedSampanHullGeo()
  const hullMat = new T.MeshLambertMaterial({ color: color('#3C251A') })
  const deckMat = new T.MeshLambertMaterial({ color: color('#C9B48B') })
  const canopyMat = new T.MeshLambertMaterial({ color: color('#2A241E'), side: T.DoubleSide })
  const bambooRibMat = new T.MeshLambertMaterial({ color: color('#9A815C') })
  const hatMat = new T.MeshLambertMaterial({ color: color('#D6BD88') })
  const robeMat = new T.MeshLambertMaterial({ color: color('#1E3947') })
  const wakeMat = new T.MeshBasicMaterial({
    color: color('#E9E4D2'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: T.DoubleSide,
  })

  // Verified 100% open-water Yan Lake loops (0/64 shore collisions, clear of island, Water Library & bridges)
  const boatConfigs = [
    { cx: -3.48, cz: 0.99, rx: 0.125, rz: 0.088, tilt: -0.35, speed: 0.16, phase: 0.4 }, // SW open basin
    { cx: -2.84, cz: 0.42, rx: 0.095, rz: 0.055, tilt: -0.22, speed: -0.14, phase: 2.3 }, // NE bay
    { cx: -2.65, cz: 0.81, rx: 0.055, rz: 0.052, tilt: 0.35, speed: 0.12, phase: 4.5 }, // SE lagoon
  ]

  const handles: SampanHandle[] = []
  for (const cfg of boatConfigs) {
    const boat = new T.Group()
    boat.name = 'wupeng-sampan'

    const hull = new T.Mesh(hullGeo.clone(), hullMat)
    hull.castShadow = true
    hull.receiveShadow = true
    hull.customDepthMaterial = depth
    boat.add(hull)

    // Interior bamboo deck board
    const deck = new T.Mesh(new T.BoxGeometry(0.11, 0.005, 0.032), deckMat)
    deck.position.set(0.002, 0.014, 0)
    boat.add(deck)

    // Curved arched woven-bamboo rain canopy (乌篷)
    const canopy = new T.Mesh(
      new T.CylinderGeometry(0.022, 0.022, 0.068, 12, 1, true, 0, Math.PI),
      canopyMat,
    )
    canopy.rotation.z = Math.PI / 2
    canopy.rotation.x = -Math.PI / 2
    canopy.position.set(-0.004, 0.017, 0)
    canopy.castShadow = true
    canopy.customDepthMaterial = depth
    boat.add(canopy)

    // Light bamboo ribs across the canopy arch
    for (const rx of [-0.032, 0, 0.032]) {
      const rib = new T.TorusGeometry(0.0225, 0.0022, 5, 10, Math.PI)
      rib.rotateY(Math.PI / 2)
      rib.translate(rx - 0.004, 0.017, 0)
      boat.add(new T.Mesh(rib, bambooRibMat))
    }

    // Poetic Song boatman with bamboo conical hat (斗笠渔翁) & stern oar
    const body = new T.Mesh(new T.CylinderGeometry(0.005, 0.009, 0.022, 7), robeMat)
    body.position.set(-0.052, 0.026, 0)
    boat.add(body)
    const hat = new T.Mesh(new T.ConeGeometry(0.014, 0.008, 8), hatMat)
    hat.position.set(-0.052, 0.04, 0)
    boat.add(hat)
    const oar = new T.Mesh(new T.BoxGeometry(0.045, 0.003, 0.004), bambooRibMat)
    oar.position.set(-0.072, 0.018, 0.012)
    oar.rotation.set(0.1, 0.35, -0.35)
    boat.add(oar)

    // Tiny warm glowing bow lantern (船头渔火) hanging from curved wooden bow post
    const pole = new T.Mesh(new T.BoxGeometry(0.003, 0.028, 0.003), hullMat)
    pole.position.set(0.062, 0.032, 0)
    pole.rotation.z = -0.25
    boat.add(pole)

    const lanternMat = new T.MeshBasicMaterial({ color: color('#FFE094') })
    const lantern = new T.Mesh(new T.SphereGeometry(0.0068, 8, 8), lanternMat)
    lantern.position.set(0.07, 0.039, 0)
    boat.add(lantern)

    const haloMat = new T.MeshBasicMaterial({
      color: color('#FFAF4D'),
      transparent: true,
      opacity: 0.28,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    const halo = new T.Mesh(new T.SphereGeometry(0.024, 8, 8), haloMat)
    halo.position.set(0.07, 0.039, 0)
    boat.add(halo)

    // Delicate calligraphic wake ripple under the sampan
    const wake = new T.Mesh(new T.RingGeometry(0.032, 0.044, 18).rotateX(-Math.PI / 2), wakeMat)
    wake.scale.set(1.9, 1, 0.85)
    wake.position.set(-0.01, 0.002, 0)
    boat.add(wake)

    // Position boat slightly above Yan Lake water surface (2.5/115 = 0.0217)
    batchStatic(boat, { pigments: true })
    boat.position.set(cfg.cx, 0.024, cfg.cz)
    group.add(boat)

    handles.push({
      group: boat,
      ...cfg,
      haloMat,
      lanternMat,
    })
  }
  hullGeo.dispose()
  return handles
}

// ============================================================================
// Main Exported World Builder
// ============================================================================
// A scroll always uses the Song paint schedule. Specialize the two shared
// campus pipelines once: the driver can eliminate the other six editions,
// including the LEGO fragment discard, without changing the ink calculation.
function scrollPaint(base: T.MeshLambertMaterial, k: Kit) {
  const mat = base.clone()
  mat.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer)
    const fixedStyle = '#define uStyle 2.0\nvoid main()'
    shader.vertexShader = shader.vertexShader.replace('void main()', fixedStyle)
    shader.fragmentShader = shader.fragmentShader.replace('void main()', fixedStyle)
  }
  k.materials.add(mat)
  return mat
}

// Three's stock unrolled point-light loop evaluates the BRDF even when a
// practical is off or out of range. Use exactly the same BRDF and attenuation
// for contributing lights, including at twilight. Leave shadowed rigs alone.
const lightChunk = T.ShaderChunk.lights_fragment_begin
const startPoint = lightChunk.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )')
const endPoint = lightChunk.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )', startPoint)
const scrollLights = lightChunk.slice(0, startPoint) + `
#if NUM_POINT_LIGHTS > 0 && defined(RE_Direct) && NUM_POINT_LIGHT_SHADOWS == 0
  for (int j = 0; j < NUM_POINT_LIGHTS; j++) {
    PointLight lamp = pointLights[j];
    vec3 offset = lamp.position - geometryPosition;
    if (lamp.color != vec3(0.) && (lamp.distance == 0. || dot(offset, offset) < lamp.distance * lamp.distance)) {
      getPointLightInfo(lamp, geometryPosition, directLight);
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  }
#else
` + lightChunk.slice(startPoint, endPoint) + '\n#endif\n' + lightChunk.slice(endPoint)
function shadeScrollProp(shader: T.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', scrollLights)
}

export function buildShanshuiWorld(k: Kit, plants: Plant[], depth: T.MeshDepthMaterial): WorldHandle {
  const group = new T.Group()
  group.name = 'shanshui-world'
  const textures: T.Texture[] = []

  // 1) Crisp sumi-ink architectural outlines + subtle atmospheric scroll mist
  group.add(buildArchOutlines(k, '#162426', 0.52, 22))
  scrollMist(k, group)

  // 2) Refined Palace Museum Handscroll Mounting (Xuan silk, celadon border, rosewood rollers & jade endcaps)
  buildScrollMounting(group, depth, textures)

  // 3) 3 Overlapping High-Resolution Sculpted Song-Dynasty Mountain Ranges (ZERO cones!)
  const rangeSpecs: RangeSpec[] = [
    // Range 1: Grand Sovereign Back Chain behind Natural Museum & East Campus (twin peaks 2.5–3.3, serene low NW valley)
    {
      name: 'shanshui-range-sovereign-north',
      spine: [
        [-4.9, -5.0],
        [-2.5, -6.1],
        [-0.5, -7.0],
        [2.0, -7.8],
        [4.6, -7.7],
        [6.7, -6.4],
        [8.0, -4.3],
      ],
      segsU: 104,
      segsV: 30,
      halfWidthBack: 2.0,
      halfWidthFront: 2.35,
      peaks: [
        { s: 0.14, h: 0.52, w: 0.09, skew: 0.1 }, // Low NW misty valley shoulder
        { s: 0.34, h: 2.15, w: 0.11, skew: -0.15 }, // West Sovereign Twin Peak (~2.45 sculpted)
        { s: 0.53, h: 2.68, w: 0.13, skew: 0.12 }, // Grand Central Sovereign Peak (~3.20 sculpted)
        { s: 0.72, h: 2.38, w: 0.12, skew: -0.1 }, // East Sovereign Twin Peak (~2.85 sculpted)
        { s: 0.87, h: 1.95, w: 0.1, skew: 0.15 }, // NE Crag Peak (~2.25 sculpted)
      ],
      noiseScale: 0.52,
      seed: 11.4,
      cliffSharpness: 1.05,
      azuriteBias: 0.06,
    },
    // Range 2: Overlapping Mid-Ground Malachite-Ochre Ridge (青绿叠嶂) creating misty mountain saddle in front of Range 1
    {
      name: 'shanshui-range-midground-jade',
      spine: [
        [-2.2, -5.3],
        [0.8, -6.05],
        [3.8, -6.45],
        [6.3, -5.45],
        [8.1, -3.15],
      ],
      segsU: 96,
      segsV: 28,
      halfWidthBack: 1.45,
      halfWidthFront: 1.85,
      peaks: [
        { s: 0.24, h: 1.65, w: 0.14, skew: 0.1 }, // Mid-ground scenic bluff (holds Overlook Pavilion #1)
        { s: 0.52, h: 2.08, w: 0.15, skew: -0.12 }, // Bold ochre-cliff mid peak
        { s: 0.77, h: 1.82, w: 0.13, skew: 0.12 }, // East jade crag
        { s: 0.92, h: 1.25, w: 0.09, skew: 0.0 },
      ],
      noiseScale: 0.62,
      seed: 37.8,
      cliffSharpness: 0.92,
      azuriteBias: -0.04,
    },
    // Range 3: Lower-West Flank Rugged Bluffs (西崖翠壁), safely below top-left title zone
    {
      name: 'shanshui-range-west-bluffs',
      spine: [
        [-7.0, -1.5],
        [-7.75, 0.65],
        [-7.95, 2.35],
        [-7.3, 4.05],
        [-5.7, 5.45],
      ],
      segsU: 84,
      segsV: 28,
      halfWidthBack: 1.45,
      halfWidthFront: 1.75,
      peaks: [
        { s: 0.14, h: 0.58, w: 0.1, skew: 0.15 }, // Gentle low start below title
        { s: 0.34, h: 1.78, w: 0.13, skew: -0.1 }, // North West-Flank Bluff
        { s: 0.55, h: 2.48, w: 0.15, skew: 0.12 }, // Main West Bluff (~2.05 sculpted, holds Overlook Pavilion #2)
        { s: 0.78, h: 1.88, w: 0.14, skew: -0.08 }, // SW Crag Shoulder
      ],
      noiseScale: 0.6,
      seed: 73.2,
      cliffSharpness: 0.95,
      azuriteBias: 0.0,
    },
  ]

  const builtRanges = rangeSpecs.map(createRangeEvaluator)
  const mountainMat = new T.MeshLambertMaterial({ vertexColors: true })
  const mountainInkMat = new T.LineBasicMaterial({
    color: color('#142428'),
    transparent: true,
    opacity: 0.28,
  })
  for (const br of builtRanges) {
    buildMountainRangeMesh(br, mountainMat, mountainInkMat, depth, group)
  }

  // 4) Silky Painterly Layered Ink-Mist Ribbons (ShaderMaterial weaving through mountain saddles)
  const mistMat = buildInkMistRibbons(group)

  // 5) Genuine Sweeping Upturned-Eave Double-Tier Pavilions (飞檐重檐六角亭):
  //    - Yan Lake Island (如许亭) + 2 Sovereign Mountain Ridge Overlooks (seated flush on sampled rock!)
  const mtnOverlook1 = builtRanges[1].evalPoint(0.27, 0.12)
  const mtnOverlook2 = builtRanges[2].evalPoint(0.54, 0.16)
  buildPavilions(
    [
      // Yan Lake Island 如许亭 (envelops base pavilion cleanly at [609, 928])
      {
        pos: V([609, 5.2, 928]),
        scale: 1.02,
        rotY: 0.25,
        embedDepth: 0.03,
      },
      // Sovereign North-Mid Mountain Ridge Overlook Pavilion (望云亭)
      {
        pos: new T.Vector3(mtnOverlook1.x, mtnOverlook1.y - 0.04, mtnOverlook1.z),
        scale: 1.52,
        rotY: 0.42,
        embedDepth: 0.28,
      },
      // West Bluff Cliff Overlook Pavilion (翠微亭)
      {
        pos: new T.Vector3(mtnOverlook2.x, mtnOverlook2.y - 0.04, mtnOverlook2.z),
        scale: 1.42,
        rotY: -0.35,
        embedDepth: 0.26,
      },
    ],
    group,
    depth,
  )

  // 6) Curved Vermilion-and-Stone Arched Footbridge spanning Yan Lake
  buildArchedBridge(group, depth)

  // 7) Sculpted Azurite-and-Ochre Lakeside & Foothill Scholar Rocks (青绿坡石)
  buildScholarRocks(builtRanges, group, depth)

  // 8) Multi-Layer Ink-Dot Pine Groves (Campus Gnarled Pines + Mountain Foothill Pines)
  buildPineGroves(k, plants, builtRanges, group, depth)

  // 9) 3 Animated Wooden Sampan Boats (乌篷小舟) gliding peacefully across Yan Lake
  batchStatic(group)
  const boats = buildSampanBoats(group, depth)
  void center(survey.lake)

  const dayLantern = color('#FFE094')
  const duskLantern = color('#FFBC58')

  const update = (time: number, dusk: number) => {
    mistMat.uniforms.uTime.value = time
    mistMat.uniforms.uDusk.value = dusk

    for (const b of boats) {
      const a = time * b.speed + b.phase
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const ct = Math.cos(b.tilt)
      const st = Math.sin(b.tilt)
      const lx = ca * b.rx
      const lz = sa * b.rz
      const vx = -sa * b.rx * b.speed
      const vz = ca * b.rz * b.speed
      const wx = b.cx + lx * ct - lz * st
      const wz = b.cz + lx * st + lz * ct
      const wvx = vx * ct - vz * st
      const wvz = vx * st + vz * ct

      // Gentle buoyant water bob & subtle roll
      b.group.position.set(wx, 0.0245 + Math.sin(time * 2.1 + b.phase) * 0.0022, wz)
      b.group.rotation.y = -Math.atan2(wvz, wvx)
      b.group.rotation.x = Math.sin(time * 1.7 + b.phase * 1.3) * 0.032
      b.group.rotation.z = Math.cos(time * 1.4 + b.phase) * 0.024

      // Bow lantern flickers warmly and brightens softly at dusk
      const flicker = 0.88 + 0.12 * Math.sin(time * 6.5 + b.phase * 3.1)
      b.haloMat.opacity = (0.24 + 0.44 * dusk) * flicker
      b.lanternMat.color.copy(dayLantern).lerp(duskLantern, dusk)
    }
  }

  const campusPaint = { surface: scrollPaint(k.material, k), instances: scrollPaint(k.instanceMaterial, k) }
  group.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    if (o.material === k.instanceMaterial) o.material = campusPaint.instances
    else {
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshLambertMaterial) {
          mat.onBeforeCompile = shadeScrollProp
        }
      }
    }
  })
  return { group, update, textures, campusPaint }
}

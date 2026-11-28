// Golden Ginkgo Autumn Botanical Diorama World for CDUT (owned by autumn-sculptor).
// Museum-grade seasonal sculpture: stepped cedar & antique-brass botanical plinth,
// lush 4-tier sweeping pagoda-fan Chengdu ginkgos & 5-lobe crimson Japanese maples,
// ceremonial double-row Golden Ginkgo Avenue, 550+ layered 3D golden fallen-leaf carpets
// & wind-curled roadside drifts, Yan Lake timber boardwalk pier & autumn pergola gazebo
// with glowing hanging lanterns, lakeside/canal golden reeds & cattails, miniature wooden
// park benches, 42 vintage autumn lampposts with soft shader-faded amber light pools,
// diagonal golden-hour Tyndall sunbeams, and an animated V-formation of 11 wild geese.
import * as T from 'three'
import { batchStatic } from './cdut-world-batch'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  survey,
  roadWidth,
  bridges,
  ringLawn,
  triangle,
  circle,
  rectangle,
  type P,
  type Ring,
} from './cdut-layout'
import { gateApron, gateApproach, bridgeLanding, gates } from './cdut-gates'
import { insidePolygon, lineClearance } from './cdut-clearance'
import { V, color, hash, scaleRing, type Kit } from './cdut-zone-kit'
import { makePlaqueMesh, makeSoftBeamMaterial, type WorldHandle } from './cdut-world-shared'
import type { Plant } from './cdut-planting'

const SURVEY_CENTER: P = [980, 840]
const SCALE = 115

type SamplePt = {
  x: number
  z: number
  tx: number
  tz: number
  nx: number
  nz: number
}

type Obstacle = {
  pts: Ring
  bounds: [number, number, number, number]
  near: ReturnType<typeof lineClearance>
  pad: number
  solid: boolean
}

function makeObstacle(pts: Ring, pad: number, solid = true): Obstacle {
  let minX = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxZ = -Infinity
  for (const [x, z] of pts) {
    if (x < minX) minX = x
    if (z < minZ) minZ = z
    if (x > maxX) maxX = x
    if (z > maxZ) maxZ = z
  }
  return {
    pts,
    bounds: [minX, minZ, maxX, maxZ],
    near: lineClearance(pts, solid),
    pad,
    solid,
  }
}

function hitsAny(obs: Obstacle[], x: number, z: number, extra = 0) {
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i]
    const d = o.pad + extra
    const b = o.bounds
    if (x < b[0] - d || x > b[2] + d || z < b[1] - d || z > b[3] + d) continue
    if (o.near(x, z, d) || (o.solid && insidePolygon(x, z, o.pts))) return true
  }
  return false
}

function samplePolyline(pts: Ring, stepDist: number, closed = false): SamplePt[] {
  const out: SamplePt[] = []
  let acc = stepDist * 0.45
  const count = closed ? pts.length : pts.length - 1
  for (let i = 0; i < count; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len = Math.hypot(dx, dz)
    if (len < 0.01) continue
    const tx = dx / len
    const tz = dz / len
    const nx = -tz
    const nz = tx
    let d = acc
    while (d < len) {
      const t = d / len
      out.push({
        x: a[0] + dx * t,
        z: a[1] + dz * t,
        tx,
        tz,
        nx,
        nz,
      })
      d += stepDist
    }
    acc = d - len
  }
  return out
}

function mergeParts(parts: T.BufferGeometry[]): T.BufferGeometry {
  const normalized = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone()
    if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals()
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count
      nonIdx.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(count * 2), 2))
    }
    g.dispose()
    return nonIdx
  })
  const merged = mergeGeometries(normalized, false)!
  for (const g of normalized) g.dispose()
  return merged
}

function makeKitInstanced(
  geo: T.BufferGeometry,
  mat: T.Material,
  count: number,
  depth: T.MeshDepthMaterial,
  castShadow = true,
) {
  const info = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    info[i * 4] = -1
    info[i * 4 + 2] = 6
  }
  geo.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4))
  const mesh = new T.InstancedMesh(geo, mat, count)
  mesh.customDepthMaterial = depth
  mesh.castShadow = castShadow
  mesh.receiveShadow = true
  return mesh
}

/** Procedural warm oiled dark-cedar wood grain texture for the botanical display plinth. */
function makeCedarGrainTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#4B2B18'
  ctx.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y += 2) {
    const band = Math.sin(y * 0.085) * 0.5 + Math.sin(y * 0.29 + 1.3) * 0.35 + (hash(y * 7.1) - 0.5) * 0.3
    const alpha = 0.06 + Math.abs(band) * 0.12
    ctx.fillStyle = band > 0 ? `rgba(118, 69, 36, ${alpha.toFixed(3)})` : `rgba(32, 16, 9, ${alpha.toFixed(3)})`
    ctx.fillRect(0, y, 512, 2.2)
  }
  ctx.strokeStyle = 'rgba(26, 13, 7, 0.14)'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 42; i++) {
    const y0 = hash(i * 19.3) * 512
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 16) {
      const y = y0 + Math.sin(x * 0.018 + i) * 7 + Math.cos(x * 0.043 - i * 0.7) * 3
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.repeat.set(0.32, 0.32)
  tex.anisotropy = 4
  return tex
}

/** Sculpted scalloped pagoda-fan ginkgo foliage tier (organic ruffled fan silhouette, never a bare primitive). */
function makeGinkgoFanGeo() {
  const geo = new T.CylinderGeometry(0.18, 0.64, 0.28, 12, 2, false)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.01) {
      const ang = Math.atan2(z, x)
      const scallop = 1 + 0.15 * Math.sin(ang * 5 + 0.4) + 0.08 * Math.cos(ang * 9 - 0.7)
      const skirtLift = y < 0 ? 0.055 * Math.sin(ang * 5 + 0.9) + 0.03 * (r / 0.64) : 0.03 * Math.cos(ang * 4)
      const flare = y < -0.02 ? 1.05 : y > 0.02 ? 0.92 : 1.12
      pos.setXYZ(i, x * scallop * flare, y + skirtLift, z * scallop * flare)
    } else if (y > 0) {
      pos.setY(i, y + 0.07)
    }
  }
  geo.computeVertexNormals()
  return geo
}

/** Sculpted billowing Japanese maple foliage lobe (ruffled organic dome with flattened umbrella base). */
function makeMapleLobeGeo() {
  const geo = new T.IcosahedronGeometry(0.56, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i)
    let y = pos.getY(i)
    let z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const ruffle = 1 + 0.13 * Math.sin(ang * 4 + y * 5.2) + 0.08 * Math.cos(ang * 7 - y * 4.1)
    x *= ruffle
    z *= ruffle
    y = y < 0 ? y * 0.52 : y * 0.88 + 0.04 * Math.sin(ang * 3)
    pos.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  return geo
}

/** Sculpted low-profile 3D fallen-leaf carpet mat (organic scalloped mound with gentle thickness). */
function makeLeafCarpetGeo() {
  const geo = new T.CylinderGeometry(0.42, 0.56, 0.026, 11, 1, false)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.01) {
      const ang = Math.atan2(z, x)
      const edge = 1 + 0.22 * Math.sin(ang * 3 + 0.7) + 0.12 * Math.cos(ang * 5 - 0.5)
      const ripple = y > 0 ? 0.008 * Math.sin(ang * 4 + r * 6) : 0
      pos.setXYZ(i, x * edge, y + ripple, z * edge)
    } else if (y > 0) {
      pos.setY(i, y + 0.012)
    }
  }
  geo.computeVertexNormals()
  return geo
}

/** Sculpted wind-curled elongated roadside leaf-drift bank (asymmetrical pillowy crest). */
function makeLeafDriftGeo() {
  const geo = new T.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const curl = Math.sin(x * 4.5) * 0.08
    const pinch = 1 - 0.18 * Math.abs(x)
    pos.setXYZ(i, x * 1.45, y * 0.16 * pinch, (z + curl) * 0.44)
  }
  geo.computeVertexNormals()
  return geo
}

/** Soft radial Gaussian shader material for warm amber light pools beneath vintage lampposts. */
function makeAmberPoolMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uColor: { value: color('#FFB84A').clone() },
      uCore: { value: color('#FFE49C').clone() },
      uStrength: { value: 0.28 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING
          mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uCore;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        float soft = exp(-r2 * 4.4) * smoothstep(1.0, 0.18, sqrt(r2));
        float core = exp(-r2 * 13.0);
        vec3 col = mix(uColor, uCore, core * 0.55);
        gl_FragColor = vec4(col, soft * uStrength);
      }
    `,
  })
}

/** Build extruded ring shape matching survey perimeter coordinates (world XZ, extruded along +Y). */
function makePerimeterExtrude(
  ring: Ring,
  depthY: number,
  yBottom: number,
  bevelThickness = 0,
  bevelSize = 0,
  holeRing?: Ring,
) {
  const toVec2 = ([x, z]: P) => new T.Vector2((x - SURVEY_CENTER[0]) / SCALE, -(z - SURVEY_CENTER[1]) / SCALE)
  const shape = new T.Shape(ring.map(toVec2))
  if (holeRing) shape.holes.push(new T.Path(holeRing.map(toVec2)))
  const geo = new T.ExtrudeGeometry(shape, {
    depth: depthY,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 1,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, yBottom + bevelThickness, 0)
  return geo
}

/** Sculpted miniature park bench geometry split into warm cedar slats and dark cast-iron frame. */
function makeBenchGeometries() {
  const woodParts: T.BufferGeometry[] = []
  const ironParts: T.BufferGeometry[] = []
  const W = 0.145

  // 3 cedar seat slats
  for (const dz of [-0.017, 0, 0.017]) {
    const slat = new T.BoxGeometry(W, 0.006, 0.013)
    slat.translate(0, 0.029, dz)
    woodParts.push(slat)
  }
  // 2 tilted cedar backrest slats
  for (const [dy, dz] of [
    [0.046, -0.025],
    [0.060, -0.029],
  ] as [number, number][]) {
    const back = new T.BoxGeometry(W, 0.011, 0.006)
    back.rotateX(-0.22)
    back.translate(0, dy, dz)
    woodParts.push(back)
  }
  // Cast-iron legs, crossbars & armrests on both ends
  for (const sx of [-1, 1]) {
    const x = sx * (W * 0.43)
    const frontLeg = new T.BoxGeometry(0.008, 0.044, 0.008)
    frontLeg.translate(x, 0.022, 0.02)
    ironParts.push(frontLeg)

    const backLeg = new T.BoxGeometry(0.008, 0.066, 0.008)
    backLeg.rotateX(-0.14)
    backLeg.translate(x, 0.033, -0.023)
    ironParts.push(backLeg)

    const arm = new T.BoxGeometry(0.008, 0.006, 0.048)
    arm.translate(x, 0.043, 0.0)
    ironParts.push(arm)

    const brace = new T.BoxGeometry(0.006, 0.006, 0.044)
    brace.translate(x, 0.016, 0.0)
    ironParts.push(brace)
  }

  return {
    woodGeo: mergeParts(woodParts),
    ironGeo: mergeParts(ironParts),
  }
}

/** Custom swept-wing wild goose geometries (body + outstretched neck + articulated left/right wings). */
function makeGooseGeometries() {
  // Streamlined body + outstretched neck + wedge tail along +Z forward
  const bodyParts: T.BufferGeometry[] = []

  const torso = new T.SphereGeometry(0.022, 8, 6)
  torso.scale(0.85, 0.65, 2.25)
  bodyParts.push(torso)

  const neck = new T.CylinderGeometry(0.006, 0.011, 0.058, 6)
  neck.rotateX(Math.PI / 2 - 0.12)
  neck.translate(0, 0.005, 0.062)
  bodyParts.push(neck)

  const head = new T.SphereGeometry(0.0095, 6, 5)
  head.scale(0.85, 0.85, 1.35)
  head.translate(0, 0.009, 0.092)
  bodyParts.push(head)

  const beak = new T.ConeGeometry(0.0045, 0.016, 5)
  beak.rotateX(Math.PI / 2)
  beak.translate(0, 0.007, 0.107)
  bodyParts.push(beak)

  const tail = new T.ConeGeometry(0.014, 0.038, 4)
  tail.scale(1.25, 0.25, 1)
  tail.rotateX(-Math.PI / 2)
  tail.translate(0, 0.001, -0.056)
  bodyParts.push(tail)

  const bodyGeo = mergeParts(bodyParts)

  // Swept-back tapered airfoil wing (side = +1 right wing, -1 left wing, pivoted at shoulder x=0)
  const buildWing = (side: 1 | -1) => {
    const s = side
    // 6-vertex swept-back goose wing: root lead/trail -> mid-elbow -> swept tip (upper + lower thickness)
    const p0: [number, number, number] = [0, 0.005, 0.028] // root leading
    const p1: [number, number, number] = [0, 0.002, -0.024] // root trailing
    const p2: [number, number, number] = [s * 0.068, 0.013, 0.016] // wrist leading (forward sweep)
    const p3: [number, number, number] = [s * 0.062, 0.008, -0.030] // wrist trailing
    const p4: [number, number, number] = [s * 0.145, 0.002, -0.042] // primary wingtip (swept back)
    const p5: [number, number, number] = [s * 0.118, 0.004, -0.052] // outer trailing edge

    const tris: [number, number, number][] =
      side === 1
        ? [
            p0,
            p2,
            p1,
            p2,
            p3,
            p1,
            p2,
            p4,
            p3,
            p4,
            p5,
            p3,
          ]
        : [
            p0,
            p1,
            p2,
            p2,
            p1,
            p3,
            p2,
            p3,
            p4,
            p4,
            p3,
            p5,
          ]

    const posArr: number[] = []
    const colArr: number[] = []
    const cRoot = color('#4A392C')
    const cMid = color('#68513E')
    const cTip = color('#231A15')
    for (const v of tris) {
      posArr.push(v[0], v[1], v[2])
      const spanFrac = Math.min(1, Math.abs(v[0]) / 0.145)
      const c = spanFrac < 0.5 ? cRoot.clone().lerp(cMid, spanFrac * 2) : cMid.clone().lerp(cTip, (spanFrac - 0.5) * 2)
      colArr.push(c.r, c.g, c.b)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(posArr, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colArr, 3))
    g.computeVertexNormals()
    return g
  }

  return {
    bodyGeo,
    leftWingGeo: buildWing(-1),
    rightWingGeo: buildWing(1),
  }
}

export function buildAutumnWorld(k: Kit, plants: Plant[], depth: T.MeshDepthMaterial): WorldHandle {
  const group = new T.Group()
  group.name = 'autumn-world'
  const textures: T.Texture[] = []

  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()

  // =========================================================================
  // 1. EXQUISITE STEPPED CEDAR-WOOD & ANTIQUE-BRASS BOTANICAL PLINTH + PLAQUE
  // =========================================================================
  const cedarTex = makeCedarGrainTexture()
  textures.push(cedarTex)

  const darkCedarMat = new T.MeshStandardMaterial({
    color: color('#59341E'),
    map: cedarTex,
    roughness: 0.44,
    metalness: 0.08,
  })
  const warmCedarMat = new T.MeshStandardMaterial({
    color: color('#75472A'),
    map: cedarTex,
    roughness: 0.48,
    metalness: 0.06,
  })
  const plinthFootMat = new T.MeshStandardMaterial({
    color: color('#26150C'),
    roughness: 0.58,
    metalness: 0.08,
  })
  const brassMat = new T.MeshStandardMaterial({
    color: color('#D8AC54'),
    roughness: 0.28,
    metalness: 0.78,
  })

  const perim = survey.perimeter
  // Shadow reveal base pad seated flush at y = -0.278 (above studio shadow plane at -0.280)
  const footGeo = makePerimeterExtrude(scaleRing(perim, SURVEY_CENTER, 1.047), 0.022, -0.278, 0, 0)
  const footMesh = new T.Mesh(footGeo, plinthFootMat)
  footMesh.customDepthMaterial = depth
  footMesh.castShadow = true
  footMesh.receiveShadow = true
  group.add(footMesh)

  // Tier 1: Lower beveled dark-cedar museum display plinth (scale 1.042)
  const lowerCedarGeo = makePerimeterExtrude(
    scaleRing(perim, SURVEY_CENTER, 1.042),
    0.094,
    -0.262,
    0.016,
    0.028,
  )
  const lowerCedar = new T.Mesh(lowerCedarGeo, darkCedarMat)
  lowerCedar.customDepthMaterial = depth
  lowerCedar.castShadow = true
  lowerCedar.receiveShadow = true
  group.add(lowerCedar)

  // Inset brushed-brass trim molding strip (scale 1.024) gleaming between the two cedar tiers
  const brassMoldGeo = makePerimeterExtrude(
    scaleRing(perim, SURVEY_CENTER, 1.024),
    0.032,
    -0.144,
    0.007,
    0.011,
  )
  const brassMold = new T.Mesh(brassMoldGeo, brassMat)
  brassMold.customDepthMaterial = depth
  brassMold.castShadow = true
  brassMold.receiveShadow = true
  group.add(brassMold)

  // Tier 2: Upper beveled warm-cedar botanical collar (scale 1.020)
  const upperCedarGeo = makePerimeterExtrude(
    scaleRing(perim, SURVEY_CENTER, 1.02),
    0.076,
    -0.105,
    0.009,
    0.015,
  )
  const upperCedar = new T.Mesh(upperCedarGeo, warmCedarMat)
  upperCedar.customDepthMaterial = depth
  upperCedar.castShadow = true
  upperCedar.receiveShadow = true
  group.add(upperCedar)

  // Top hairline antique-brass specimen bezel (hollow ring outside 1.001 so zero z-fighting with turf)
  const topBezelGeo = makePerimeterExtrude(
    scaleRing(perim, SURVEY_CENTER, 1.012),
    0.022,
    -0.015,
    0,
    0,
    scaleRing(perim, SURVEY_CENTER, 1.001),
  )
  const topBezel = new T.Mesh(topBezelGeo, brassMat)
  topBezel.receiveShadow = true
  group.add(topBezel)

  // Angled engraved antique-brass collector's plaque cleanly on Southeast / right-of-center perimeter edge
  // (100% clear of the bottom-center Style Dock, backed solidly along SE perimeter facet 8->9->10!)
  const plaqueAnchor = new T.Group()
  plaqueAnchor.position.copy(V([1448, -14, 1218]))
  plaqueAnchor.rotation.order = 'YXZ'
  plaqueAnchor.rotation.y = 0.265

  // Stepped dark-cedar pedestal cradle + brass ledge supporting the angled plaque
  const cradleBase = new T.Mesh(new T.BoxGeometry(2.68, 0.14, 0.34), darkCedarMat)
  cradleBase.position.set(0, -0.075, -0.06)
  cradleBase.customDepthMaterial = depth
  cradleBase.castShadow = true
  cradleBase.receiveShadow = true
  plaqueAnchor.add(cradleBase)

  const cradleTrim = new T.Mesh(new T.BoxGeometry(2.62, 0.028, 0.36), brassMat)
  cradleTrim.position.set(0, -0.012, -0.05)
  plaqueAnchor.add(cradleTrim)

  const autumnPlaque = makePlaqueMesh(
    '成都理工大学 · 金秋银杏',
    'GOLDEN GINKGO SEASON · 1956',
    '#341E11',
    '#E0B052',
    '#FCE9B8',
    2.5,
    0.36,
    0.07,
  )
  textures.push(autumnPlaque.tex)
  autumnPlaque.mesh.position.set(0, 0.045, 0.03)
  autumnPlaque.mesh.rotation.x = -0.38
  autumnPlaque.mesh.customDepthMaterial = depth
  autumnPlaque.mesh.castShadow = true
  autumnPlaque.mesh.receiveShadow = true
  plaqueAnchor.add(autumnPlaque.mesh)
  group.add(plaqueAnchor)

  // =========================================================================
  // SPATIAL OBSTACLE TABLES (STRICT ZERO-COLLISION CLEARANCE)
  // =========================================================================
  const perimEdge = lineClearance(perim, true)
  const buildingObs: Obstacle[] = [
    ...survey.buildings.map((b) => makeObstacle(b.pts, 5.5, true)),
    ...survey.relations.map((r) => makeObstacle(r.outer, 6.8, true)),
    ...survey.leisure.filter((l) => l.kind !== 'park').map((l) => makeObstacle(l.pts, 6.8, true)),
    makeObstacle(circle(1334, 621, 22, 24), 3, true),
    makeObstacle(circle(1306, 589, 15, 20), 3, true),
    makeObstacle(triangle, 3, true),
    makeObstacle(bridgeLanding, 3, true),
    ...gates.map((g) => makeObstacle(gateApron(g), 2.5, true)),
    ...gates.map((g) => makeObstacle(gateApproach(g), 2.5, true)),
    makeObstacle(rectangle(469, 987, 38, 20), 2, true),
  ]
  const waterObs: Obstacle[] = [
    makeObstacle(survey.lake, 5.0, true),
    makeObstacle(survey.canal, 5.2, true),
    ...survey.waters.map((w) => makeObstacle(w.pts, 4.5, true)),
  ]
  const roadObs: Obstacle[] = [
    ...survey.roads.map((r) => makeObstacle(r.pts, roadWidth(r) / 2 + 2.2, false)),
    ...bridges.map((r) => makeObstacle(r.pts, 7.5, false)),
  ]
  const roadCoreObs: Obstacle[] = [
    ...survey.roads.map((r) => makeObstacle(r.pts, roadWidth(r) / 2 + 0.5, false)),
    ...bridges.map((r) => makeObstacle(r.pts, 6.0, false)),
  ]

  const isTreeSpotClear = (x: number, z: number, extra = 0) =>
    insidePolygon(x, z, perim) &&
    !perimEdge(x, z, 9.5) &&
    !hitsAny(buildingObs, x, z, extra) &&
    !hitsAny(waterObs, x, z, extra) &&
    !hitsAny(roadObs, x, z, extra)

  const isGroundSpotClear = (x: number, z: number, allowRoadEdge = false) =>
    insidePolygon(x, z, perim) &&
    !perimEdge(x, z, 5) &&
    !hitsAny(buildingObs, x, z, -1.6) &&
    !hitsAny(waterObs, x, z, -1.2) &&
    !hitsAny(allowRoadEdge ? roadCoreObs : roadObs, x, z, 0)

  const ringRoad = survey.roads.find((r) => r.id === 506338671)?.pts ?? []
  const outerRoad = survey.roads.find((r) => r.id === 263178804)?.pts ?? []

  // =========================================================================
  // 2. ICONIC LUSH MULTI-TIER CHENGDU GINKGO & CRIMSON MAPLE BOULEVARDS
  // =========================================================================
  type AutumnTree = { x: number; z: number; r: number; maple: boolean; seed: number }
  const trees: AutumnTree[] = []
  const shrubs: { x: number; z: number; r: number; seed: number }[] = []

  // Classify existing surveyed plants: ~28% Fiery Japanese Maples concentrated around
  // Yan Lake, Natural Museum & Soviet Red-Brick Core; ~72% Tall Chengdu Ginkgo Trees!
  for (const pl of plants) {
    if (!pl.tree) {
      shrubs.push({ x: pl.x, z: pl.z, r: pl.r, seed: pl.i + 7 })
      continue
    }
    const nearLake = Math.hypot(pl.x - 609, pl.z - 928) < 175
    const nearMuseum = Math.hypot(pl.x - 722, pl.z - 459) < 165
    const nearSoviet = Math.hypot(pl.x - 688, pl.z - 807) < 155
    const hVal = hash(pl.i * 17.3 + 4.1)
    const maple = nearLake || nearMuseum || nearSoviet ? hVal < 0.56 : hVal < 0.14
    trees.push({ x: pl.x, z: pl.z, r: pl.r, maple, seed: pl.i })
  }

  // Plant extra ceremonial double-row Golden Ginkgo Avenue (银杏大道) lining the main
  // concentric ring road, outer ring road, Yan Lake walk, Tongyin Core, and Dongfeng Canal!
  const addAvenueTrees = (
    pts: Ring,
    stepDist: number,
    offsets: number[],
    closed: boolean,
    mapleProb: number,
    minSpacing: number,
    baseRadius: number,
    seedBias: number,
  ) => {
    const samples = samplePolyline(pts, stepDist, closed)
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i]
      for (let oi = 0; oi < offsets.length; oi++) {
        const off = offsets[oi]
        const x = sp.x + sp.nx * off
        const z = sp.z + sp.nz * off
        if (!isTreeSpotClear(x, z, 1.2)) continue
        let tooClose = false
        for (let t = 0; t < trees.length; t++) {
          if (Math.hypot(trees[t].x - x, trees[t].z - z) < minSpacing) {
            tooClose = true
            break
          }
        }
        if (tooClose) continue
        const sd = seedBias + i * 3 + oi
        const r = baseRadius + hash(sd * 11.7) * 2.6
        const maple = hash(sd * 23.1) < mapleProb
        trees.push({ x, z, r, maple, seed: sd })
      }
    }
  }

  // Sweeping double-row Golden Ginkgo Boulevard around concentric Inner Ring & Outer Ring
  addAvenueTrees(ringRoad, 27, [-11.5, 11.5], true, 0.08, 17, 10.6, 500)
  addAvenueTrees(outerRoad, 31, [-12, 12], false, 0.1, 18, 10.4, 900)
  // Yan Lake perimeter golden ginkgos & fiery shoreline maples
  addAvenueTrees(survey.lake, 25, [11.5, -11.5], true, 0.55, 16, 10.2, 1400)
  // Dongfeng Canal golden ginkgo promenade
  for (let bi = 0; bi < survey.banks.length; bi++) {
    addAvenueTrees(survey.banks[bi], 42, [-12, 12], false, 0.22, 19, 10.0, 1700 + bi * 150)
  }
  // Tongyin Heritage & Yan Lake linking avenues (selective crimson-gold boulevard framing)
  for (let ri = 0; ri < survey.roads.length; ri++) {
    const r = survey.roads[ri]
    if (r.id === 506338671 || r.id === 263178804 || r.bridge) continue
    if (r.pts.length < 4) continue
    const inCore = r.pts.some((pt) => pt[0] > 380 && pt[0] < 830 && pt[1] > 740 && pt[1] < 1060)
    if (!inCore) continue
    addAvenueTrees(r.pts, 36, [-11, 11], false, 0.34, 21, 9.8, 2200 + ri * 41)
  }

  const ginkgoTrees = trees.filter((t) => !t.maple)
  const mapleTrees = trees.filter((t) => t.maple)

  const ginkgoGoldPalette = ['#FFD94A', '#F6B81A', '#E69214', '#FFE47A']
  const mapleCrimsonPalette = ['#C6281E', '#DF4B22', '#EA6E24']
  const shrubAutumnPalette = ['#F6B81A', '#E69214', '#DF4B22', '#FFD94A', '#C6281E']

  // Trunks: tapered warm dark bark (extra subtle branch fork for maples)
  const trunkGeo = new T.CylinderGeometry(0.011, 0.027, 1, 7)
  const trunkCount = trees.length + mapleTrees.length
  const trunksMesh = makeKitInstanced(trunkGeo, k.instanceMaterial, trunkCount, depth, true)

  // Ginkgo 4-tier sweeping pagoda-fan canopies (1.6x fuller sculpted crowns!)
  const ginkgoGeo = makeGinkgoFanGeo()
  const ginkgoMesh = makeKitInstanced(ginkgoGeo, k.instanceMaterial, ginkgoTrees.length * 4, depth, true)

  // Fiery Japanese Maple 5-lobe billowing dome canopies + lush 2-lobe autumn shrubs
  const mapleGeo = makeMapleLobeGeo()
  const mapleAndShrubCount = mapleTrees.length * 5 + shrubs.length * 2
  const mapleMesh = makeKitInstanced(mapleGeo, k.instanceMaterial, mapleAndShrubCount, depth, true)

  let ti = 0
  let gi = 0
  let mi = 0

  // Populate Tall Chengdu Ginkgo Trees (4-tier wide sweeping pagoda-fan golden canopies)
  for (const tr of ginkgoTrees) {
    const h = tr.r * 3.15
    const r = tr.r / SCALE
    const leanX = (hash(tr.seed * 3.7) - 0.5) * 0.08
    const leanZ = (hash(tr.seed * 5.9) - 0.5) * 0.08

    // Graceful tapered trunk
    p.copy(V([tr.x, 1.5 + h * 0.38, tr.z]))
    q.setFromEuler(e.set(leanX, hash(tr.seed * 2.1) * Math.PI * 2, leanZ))
    trunksMesh.setMatrixAt(ti, m.compose(p, q, s.set(1.0 + r * 2.4, (h * 0.78) / SCALE, 1.0 + r * 2.4)))
    trunksMesh.setColorAt(ti++, color(tr.seed % 2 === 0 ? '#5A3A22' : '#4C301B'))

    // 4 sweeping pagoda-fan golden tiers tapering upward to a luminous sunlit crown tip
    const tiers: [number, number, number, number, string][] = [
      [0.52, 2.58, 0.82, 0.16, ginkgoGoldPalette[tr.seed % 2 === 0 ? 2 : 1]], // Broad lower golden skirt
      [0.72, 2.28, 0.78, 0.12, ginkgoGoldPalette[tr.seed % 3 === 0 ? 0 : 1]], // Sweeping mid-lower fan
      [0.91, 1.76, 0.72, 0.09, ginkgoGoldPalette[0]], // Luminous upper pagoda fan
      [1.08, 1.14, 0.7, 0.05, ginkgoGoldPalette[3]], // Radiant sunlit golden crown tip
    ]
    for (let kTier = 0; kTier < 4; kTier++) {
      const [hy, radScale, yScale, drift, hex] = tiers[kTier]
      const ang = hash(tr.seed * 13.7 + kTier * 4.3) * Math.PI * 2
      p.copy(V([tr.x, 2 + h * hy, tr.z]))
      p.x += Math.cos(ang) * r * drift
      p.z += Math.sin(ang) * r * drift
      q.setFromEuler(e.set(leanX * 0.6, ang, leanZ * 0.6))
      ginkgoMesh.setMatrixAt(gi, m.compose(p, q, s.set(radScale * r, yScale * r, radScale * r * 0.96)))
      ginkgoMesh.setColorAt(gi++, color(hex))
    }
  }

  // Populate Fiery Japanese Maples (picturesque forked trunk + 5-lobe rich crimson/vermilion canopy)
  for (const tr of mapleTrees) {
    const h = tr.r * 2.75
    const r = tr.r / SCALE
    const yaw = hash(tr.seed * 6.3) * Math.PI * 2
    const lean = 0.1 + hash(tr.seed * 9.1) * 0.12

    // Main sculpted dark-espresso trunk with gentle picturesque lean
    p.copy(V([tr.x, 1.5 + h * 0.34, tr.z]))
    q.setFromEuler(e.set(Math.sin(yaw) * lean, yaw, Math.cos(yaw) * lean))
    trunksMesh.setMatrixAt(ti, m.compose(p, q, s.set(0.95 + r * 2.0, (h * 0.68) / SCALE, 0.95 + r * 2.0)))
    trunksMesh.setColorAt(ti++, color('#422619'))

    // Secondary forked bough
    p.copy(V([tr.x, 1.5 + h * 0.44, tr.z]))
    p.x += Math.cos(yaw + 2.1) * r * 0.24
    p.z += Math.sin(yaw + 2.1) * r * 0.24
    q.setFromEuler(e.set(Math.sin(yaw + 2.1) * 0.36, yaw, Math.cos(yaw + 2.1) * 0.36))
    trunksMesh.setMatrixAt(ti, m.compose(p, q, s.set(0.58 + r * 1.1, (h * 0.38) / SCALE, 0.58 + r * 1.1)))
    trunksMesh.setColorAt(ti++, color('#4B2C1D'))

    // 5-lobe billowing crimson/vermilion canopy dome
    const lobes: [number, number, number, number, number, string][] = [
      [0, 0.72, 0, 2.32, 1.24, mapleCrimsonPalette[1]], // Core billowing scarlet dome
      [Math.cos(yaw) * 0.66, 0.62, Math.sin(yaw) * 0.66, 1.72, 0.94, mapleCrimsonPalette[0]], // Deep crimson lower lobe
      [
        Math.cos(yaw + 2.12) * 0.64,
        0.67,
        Math.sin(yaw + 2.12) * 0.64,
        1.66,
        0.96,
        mapleCrimsonPalette[tr.seed % 2 === 0 ? 0 : 1],
      ],
      [
        Math.cos(yaw + 4.24) * 0.6,
        0.74,
        Math.sin(yaw + 4.24) * 0.6,
        1.58,
        0.92,
        mapleCrimsonPalette[2],
      ],
      [Math.cos(yaw + 1.0) * 0.2, 0.96, Math.sin(yaw + 1.0) * 0.2, 1.44, 0.88, mapleCrimsonPalette[2]], // Sunlit flame crest
    ]
    for (let li = 0; li < 5; li++) {
      const [ox, hy, oz, ws, hs, hex] = lobes[li]
      p.copy(V([tr.x, 2 + h * hy, tr.z]))
      p.x += ox * r
      p.z += oz * r
      q.setFromEuler(e.set(0, yaw + li * 1.15, 0))
      mapleMesh.setMatrixAt(mi, m.compose(p, q, s.set(ws * r, hs * r, ws * r * 0.94)))
      mapleMesh.setColorAt(mi++, color(hex))
    }
  }

  // Populate Lush 2-lobe Autumn Ornamental Shrubs
  for (const sh of shrubs) {
    const r = sh.r / SCALE
    const yaw = hash(sh.seed * 8.3) * Math.PI * 2
    const c1 = shrubAutumnPalette[sh.seed % shrubAutumnPalette.length]
    const c2 = shrubAutumnPalette[(sh.seed + 2) % shrubAutumnPalette.length]

    p.copy(V([sh.x, 2.0 + sh.r * 0.44, sh.z]))
    q.setFromEuler(e.set(0, yaw, 0))
    mapleMesh.setMatrixAt(mi, m.compose(p, q, s.set(1.85 * r, 0.98 * r, 1.72 * r)))
    mapleMesh.setColorAt(mi++, color(c1))

    p.copy(V([sh.x, 2.1 + sh.r * 0.56, sh.z]))
    p.x += Math.cos(yaw) * r * 0.34
    p.z += Math.sin(yaw) * r * 0.34
    q.setFromEuler(e.set(0, yaw + 1.6, 0))
    mapleMesh.setMatrixAt(mi, m.compose(p, q, s.set(1.32 * r, 0.82 * r, 1.24 * r)))
    mapleMesh.setColorAt(mi++, color(c2))
  }

  group.add(trunksMesh, ginkgoMesh, mapleMesh)

  // =========================================================================
  // 3. THICK PHYSICAL 3D GOLDEN FALLEN-LEAF CARPETS & ROADSIDE LEAF DRIFTS
  // =========================================================================
  const leafTones = ['#F5BE24', '#E48E18', '#CF531E']
  type CarpetSpec = { x: number; z: number; rx: number; rz: number; h: number; y: number; rot: number; col: string }
  const carpets: CarpetSpec[] = []
  const drifts: CarpetSpec[] = []

  // A) Thick golden leaf blankets across East Ring Lawn (ringLawn)
  for (let i = 0; i < 46; i++) {
    const x = 1198 + hash(i * 13.7 + 1.1) * 130
    const z = 626 + hash(i * 19.3 + 2.7) * 57
    if (!insidePolygon(x, z, ringLawn)) continue
    const rx = 14 + hash(i * 7.9) * 15
    const rz = 11 + hash(i * 11.3) * 13
    const layer = i % 3
    carpets.push({
      x,
      z,
      rx,
      rz,
      h: 0.72 + layer * 0.26,
      y: 2.26 + layer * 0.24,
      rot: hash(i * 29.1) * Math.PI * 2,
      col: layer === 2 ? '#FFD54A' : leafTones[i % leafTones.length],
    })
  }

  // B) Lush leaf carpets beneath every autumn tree (layered 1–2 overlapping golden rugs!)
  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i]
    const radBase = tr.r * 1.45
    const baseHex = tr.maple ? (i % 2 === 0 ? '#CF531E' : '#E48E18') : leafTones[i % 2]
    carpets.push({
      x: tr.x + (hash(i * 5.3) - 0.5) * 4,
      z: tr.z + (hash(i * 8.1) - 0.5) * 4,
      rx: radBase * (0.95 + hash(i * 3.1) * 0.45),
      rz: radBase * (0.85 + hash(i * 6.7) * 0.45),
      h: 0.78 + hash(i * 4.9) * 0.42,
      y: 2.15 + (i % 3) * 0.16,
      rot: hash(i * 15.1) * Math.PI * 2,
      col: baseHex,
    })
    if (i % 2 === 0) {
      const ang = hash(i * 21.7) * Math.PI * 2
      const ox = tr.x + Math.cos(ang) * tr.r * 0.7
      const oz = tr.z + Math.sin(ang) * tr.r * 0.7
      if (isGroundSpotClear(ox, oz, true)) {
        carpets.push({
          x: ox,
          z: oz,
          rx: radBase * 0.78,
          rz: radBase * 0.68,
          h: 0.92,
          y: 2.38 + (i % 2) * 0.18,
          rot: ang,
          col: tr.maple ? '#E48E18' : '#F5BE24',
        })
      }
    }
  }

  // C) Campus parks, arboretum lawns & Yan Lake island golden carpets
  for (const park of survey.leisure.filter((l) => l.kind === 'park')) {
    for (let i = 0; i < 16; i++) {
      const x = park.cx + (hash(park.id + i * 17.1) - 0.5) * park.w * 0.9
      const z = park.cy + (hash(park.id + i * 23.7) - 0.5) * park.d * 0.9
      if (!insidePolygon(x, z, park.pts) || !isGroundSpotClear(x, z, false)) continue
      carpets.push({
        x,
        z,
        rx: 12 + hash(i * 9.3 + park.id) * 14,
        rz: 10 + hash(i * 12.7 + park.id) * 12,
        h: 0.78 + (i % 3) * 0.22,
        y: 2.15 + (i % 3) * 0.18,
        rot: hash(i * 19.9 + park.id) * Math.PI * 2,
        col: leafTones[(i + park.id) % leafTones.length],
      })
    }
  }

  // Yan Lake island golden fallen-leaf accents (staying off center pavilion base)
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.3
    const x = 609 + Math.cos(ang) * 11.5
    const z = 928 + Math.sin(ang) * 11.5
    if (!insidePolygon(x, z, survey.island)) continue
    carpets.push({
      x,
      z,
      rx: 6.5,
      rz: 5.2,
      h: 0.75,
      y: 5.42,
      rot: ang,
      col: leafTones[i % leafTones.length],
    })
  }

  // D) Curled wind-blown roadside & lakeside golden leaf-drift banks (~180+ drifts!)
  const addDriftsAlong = (pts: Ring, stepDist: number, offsets: number[], closed: boolean, seedBias: number) => {
    const samples = samplePolyline(pts, stepDist, closed)
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i]
      const off = offsets[i % offsets.length]
      const x = sp.x + sp.nx * off
      const z = sp.z + sp.nz * off
      if (!isGroundSpotClear(x, z, true)) continue
      const rot = -Math.atan2(sp.tz, sp.tx) + (hash(seedBias + i * 7.3) - 0.5) * 0.28
      drifts.push({
        x,
        z,
        rx: 11 + hash(seedBias + i * 11.1) * 10,
        rz: 7.5 + hash(seedBias + i * 13.9) * 5.5,
        h: 1.0 + hash(seedBias + i * 17.7) * 0.85,
        y: 2.42 + (i % 2) * 0.14,
        rot,
        col: leafTones[(i + seedBias) % leafTones.length],
      })
    }
  }

  addDriftsAlong(ringRoad, 16, [-6.5, 6.5, -8.0, 8.0], true, 300)
  addDriftsAlong(outerRoad, 20, [-7.2, 7.2, -8.8, 8.8], false, 600)
  addDriftsAlong(survey.lake, 18, [6.2, -6.2], true, 900)
  for (let bi = 0; bi < survey.banks.length; bi++) {
    addDriftsAlong(survey.banks[bi], 28, [7.2, -7.2], false, 1100 + bi * 90)
  }

  const carpetGeo = makeLeafCarpetGeo()
  const carpetMesh = makeKitInstanced(carpetGeo, k.instanceMaterial, carpets.length, depth, false)
  for (let i = 0; i < carpets.length; i++) {
    const c = carpets[i]
    p.copy(V([c.x, c.y, c.z]))
    q.setFromEuler(e.set(0, c.rot, 0))
    carpetMesh.setMatrixAt(i, m.compose(p, q, s.set(c.rx / SCALE, c.h, c.rz / SCALE)))
    carpetMesh.setColorAt(i, color(c.col))
  }

  const driftGeo = makeLeafDriftGeo()
  const driftMesh = makeKitInstanced(driftGeo, k.instanceMaterial, drifts.length, depth, false)
  for (let i = 0; i < drifts.length; i++) {
    const d = drifts[i]
    p.copy(V([d.x, d.y, d.z]))
    q.setFromEuler(e.set(0, d.rot, 0))
    driftMesh.setMatrixAt(i, m.compose(p, q, s.set(d.rx / SCALE, (d.h * 14) / SCALE, d.rz / SCALE)))
    driftMesh.setColorAt(i, color(d.col))
  }
  group.add(carpetMesh, driftMesh)

  // =========================================================================
  // 4. COZY AUTUMN PARK STORYTELLING & YAN LAKE TIMBER ARCHITECTURE
  // =========================================================================
  // A) Wooden Lakeside Boardwalk Pier & Autumn Pergola Gazebo on Yan Lake
  //    NW open bay pier ([556, 899] -> [570, 926]) + Autumn Pergola Gazebo at [570, 926]
  //    PLUS East Cove Timber Viewing Deck ([648, 936] -> [648, 948]) & Island lanterns!
  const timberLightParts: T.BufferGeometry[] = []
  const timberDarkParts: T.BufferGeometry[] = []
  const pergolaLeafParts: T.BufferGeometry[] = []
  const lanternPositions: T.Vector3[] = []

  const addTimberBox = (
    target: T.BufferGeometry[],
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY = 0,
  ) => {
    const g = new T.BoxGeometry(w / SCALE, h / SCALE, d / SCALE)
    if (rotY !== 0) g.rotateY(rotY)
    const wp = V([x, y, z])
    g.translate(wp.x, wp.y, wp.z)
    target.push(g)
  }

  const addTimberCyl = (
    target: T.BufferGeometry[],
    x: number,
    y: number,
    z: number,
    rTop: number,
    rBot: number,
    h: number,
  ) => {
    const g = new T.CylinderGeometry(rTop / SCALE, rBot / SCALE, h / SCALE, 7)
    const wp = V([x, y, z])
    g.translate(wp.x, wp.y, wp.z)
    target.push(g)
  }

  // NW Boardwalk Pier: [556, 899] -> [570, 926]
  const pierA: P = [556, 899]
  const pierB: P = [570, 926]
  const pierDx = pierB[0] - pierA[0]
  const pierDz = pierB[1] - pierA[1]
  const pierLen = Math.hypot(pierDx, pierDz)
  const pierRotY = -Math.atan2(pierDz, pierDx)
  const pierDirX = pierDx / pierLen
  const pierDirZ = pierDz / pierLen
  const pierPerpX = -pierDirZ
  const pierPerpZ = pierDirX

  // Pier longitudinal stringers & plank decking
  addTimberBox(
    timberDarkParts,
    (pierA[0] + pierB[0]) * 0.5,
    4.2,
    (pierA[1] + pierB[1]) * 0.5,
    pierLen + 2,
    1.1,
    6.4,
    pierRotY,
  )
  const plankCount = 12
  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount
    const px = pierA[0] + pierDx * t
    const pz = pierA[1] + pierDz * t
    addTimberBox(
      i % 2 === 0 ? timberLightParts : timberDarkParts,
      px,
      5.1,
      pz,
      1.95,
      0.7,
      7.4,
      pierRotY,
    )
  }
  // Pier pilings & timber railing posts + top rail
  for (let i = 0; i <= 4; i++) {
    const t = i / 4
    const px = pierA[0] + pierDx * t
    const pz = pierA[1] + pierDz * t
    for (const side of [-1, 1]) {
      const rx = px + pierPerpX * side * 3.3
      const rz = pz + pierPerpZ * side * 3.3
      addTimberCyl(timberDarkParts, rx, 2.8, rz, 0.65, 0.78, 5.2)
      addTimberBox(timberLightParts, rx, 7.2, rz, 0.85, 4.2, 0.85, pierRotY)
    }
  }
  for (const side of [-1, 1]) {
    addTimberBox(
      timberLightParts,
      (pierA[0] + pierB[0]) * 0.5 + pierPerpX * side * 3.3,
      9.2,
      (pierA[1] + pierB[1]) * 0.5 + pierPerpZ * side * 3.3,
      pierLen + 0.8,
      0.7,
      0.9,
      pierRotY,
    )
  }

  // Lakeside Autumn Pergola Gazebo at pier head [570, 926]
  const gx = 570
  const gz = 926
  const gRot = pierRotY
  const gHalf = 9.5
  const localToSurvey = (u: number, v: number): P => [
    gx + u * Math.cos(-gRot) - v * Math.sin(-gRot),
    gz + u * Math.sin(-gRot) + v * Math.cos(-gRot),
  ]

  // Elevated cedar deck + lower fascia frame
  addTimberBox(timberDarkParts, gx, 4.4, gz, gHalf * 2 + 1.0, 1.3, gHalf * 2 + 1.0, gRot)
  addTimberBox(timberLightParts, gx, 5.35, gz, gHalf * 2, 0.75, gHalf * 2, gRot)

  // Corner pilings + tall pergola posts + eaves tie beams + open rafters + hanging golden lanterns!
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const [px, pz] = localToSurvey(su * (gHalf - 1.4), sv * (gHalf - 1.4))
      addTimberCyl(timberDarkParts, px, 2.6, pz, 0.85, 1.05, 5.4)
      addTimberBox(timberDarkParts, px, 13.6, pz, 1.35, 16.2, 1.35, gRot)
      // Hanging golden paper lantern suspended under each pergola corner eave!
      const [lx, lz] = localToSurvey(su * (gHalf - 0.6), sv * (gHalf - 0.6))
      addTimberCyl(timberDarkParts, lx, 19.6, lz, 0.16, 0.16, 3.6)
      lanternPositions.push(V([lx, 17.2, lz]))
    }
  }
  // Low lakeside cedar railings along the 3 water-facing sides (open on pier entry -u side!)
  for (const [u, v, rw, rd] of [
    [gHalf - 0.8, 0, 0.8, gHalf * 1.9],
    [0, gHalf - 0.8, gHalf * 1.9, 0.8],
    [0, -(gHalf - 0.8), gHalf * 1.9, 0.8],
  ] as [number, number, number, number][]) {
    const [rx, rz] = localToSurvey(u, v)
    addTimberBox(timberLightParts, rx, 9.1, rz, rw, 0.8, rd, gRot)
    addTimberBox(timberDarkParts, rx, 7.2, rz, rw * 0.8, 0.55, rd * 0.8, gRot)
  }
  // Pergola perimeter tie beams & cantilevered timber rafters
  for (const sv of [-1, 1]) {
    const [bx, bz] = localToSurvey(0, sv * (gHalf - 1.4))
    addTimberBox(timberDarkParts, bx, 21.8, bz, gHalf * 2 + 4.4, 1.35, 1.25, gRot)
  }
  for (let i = -2; i <= 2; i++) {
    const [rx, rz] = localToSurvey(i * 4.1, 0)
    addTimberBox(timberLightParts, rx, 23.0, rz, 1.05, 1.15, gHalf * 2 + 4.8, gRot)
  }
  for (let i = -2; i <= 2; i++) {
    const [px, pz] = localToSurvey(0, i * 4.2)
    addTimberBox(timberDarkParts, px, 23.9, pz, gHalf * 2 + 3.6, 0.65, 0.72, gRot)
  }
  // Golden autumn vine foliage clusters cascading across the pergola rafters!
  for (let i = 0; i < 11; i++) {
    const u = -6.5 + hash(i * 11.3) * 14
    const v = -7.5 + hash(i * 17.9) * 15
    const [fx, fz] = localToSurvey(u, v)
    const leafGeo = new T.IcosahedronGeometry((2.1 + hash(i * 5.1) * 1.4) / SCALE, 0)
    leafGeo.scale(1.3, 0.55, 1.1)
    const wp = V([fx, 24.4 + hash(i * 9.7) * 1.1, fz])
    leafGeo.translate(wp.x, wp.y, wp.z)
    pergolaLeafParts.push(leafGeo)
  }

  // East Cove Timber Viewing Deck jutting cleanly into the SE bay ([648, 936] -> [648, 949])
  addTimberBox(timberDarkParts, 648, 4.3, 944, 14.5, 1.2, 16.0, 0.08)
  addTimberBox(timberLightParts, 648, 5.2, 944, 13.6, 0.7, 15.2, 0.08)
  for (const sx of [-6.0, 6.0]) {
    for (const sz of [937.5, 950.5]) {
      addTimberCyl(timberDarkParts, 648 + sx, 2.5, sz, 0.75, 0.9, 5.0)
    }
    // Two lakeside timber lantern posts at the SE water corners
    addTimberBox(timberDarkParts, 648 + sx, 11.2, 950.5, 1.0, 12.2, 1.0, 0.08)
    addTimberBox(timberLightParts, 648 + sx * 0.92, 16.8, 951.2, 2.6, 0.75, 0.85, 0.08)
    lanternPositions.push(V([648 + sx * 0.88, 15.2, 951.6]))
  }

  // 6 Warm Hanging Autumn Lantern Posts softly framing Yan Lake Island shore
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.45
    const lx = 609 + Math.cos(ang) * 13.4
    const lz = 928 + Math.sin(ang) * 13.4
    if (!insidePolygon(lx, lz, survey.island)) continue
    addTimberBox(timberDarkParts, lx, 10.6, lz, 0.85, 11.2, 0.85, ang)
    addTimberBox(timberLightParts, lx + Math.cos(ang) * 0.9, 15.8, lz + Math.sin(ang) * 0.9, 2.2, 0.65, 0.75, -ang)
    lanternPositions.push(V([lx + Math.cos(ang) * 1.4, 14.3, lz + Math.sin(ang) * 1.4]))
  }

  const warmTimberMat = new T.MeshLambertMaterial({ color: color('#A66534') })
  const darkTimberMat = new T.MeshLambertMaterial({ color: color('#5D351B') })
  const vineLeafMat = new T.MeshLambertMaterial({ color: color('#F4B41F') })

  const pierLightMesh = new T.Mesh(mergeParts(timberLightParts), warmTimberMat)
  const pierDarkMesh = new T.Mesh(mergeParts(timberDarkParts), darkTimberMat)
  const vineMesh = new T.Mesh(mergeParts(pergolaLeafParts), vineLeafMat)
  for (const mesh of [pierLightMesh, pierDarkMesh, vineMesh]) {
    mesh.customDepthMaterial = depth
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // Glowing golden hanging paper lanterns (body + dark bronze cap + soft additive halo)
  const lanternBodyGeo = new T.CylinderGeometry(0.017, 0.015, 0.036, 8)
  const lanternCapGeo = new T.ConeGeometry(0.022, 0.014, 8)
  const lanternHaloGeo = new T.SphereGeometry(0.072, 10, 8)
  const lanternBodyMat = new T.MeshBasicMaterial({ color: color('#FFD76E') })
  const lanternCapMat = new T.MeshLambertMaterial({ color: color('#3A2314') })
  const lanternHaloMat = new T.MeshBasicMaterial({
    color: color('#FFB43E'),
    transparent: true,
    opacity: 0.34,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const lanternBodies = new T.InstancedMesh(lanternBodyGeo, lanternBodyMat, lanternPositions.length)
  const lanternCaps = new T.InstancedMesh(lanternCapGeo, lanternCapMat, lanternPositions.length)
  const lanternHalos = new T.InstancedMesh(lanternHaloGeo, lanternHaloMat, lanternPositions.length)
  for (let i = 0; i < lanternPositions.length; i++) {
    const lp = lanternPositions[i]
    lanternBodies.setMatrixAt(i, m.compose(lp, q.identity(), s.set(1, 1, 1)))
    lanternCaps.setMatrixAt(i, m.compose(p.set(lp.x, lp.y + 0.022, lp.z), q.identity(), s.set(1, 1, 1)))
    lanternHalos.setMatrixAt(i, m.compose(lp, q.identity(), s.set(1, 1, 1)))
  }
  group.add(lanternBodies, lanternCaps, lanternHalos)

  // B) Golden Autumn Reed & Cattail Clusters along Yan Lake & Dongfeng Canal edges
  type ReedStalk = { x: number; y: number; z: number; h: number; tiltX: number; tiltZ: number; col: string }
  const reedStalks: ReedStalk[] = []
  const cattails: { x: number; y: number; z: number; tiltX: number; tiltZ: number }[] = []

  const addReedCluster = (cx: number, cz: number, waterY: number, seed: number) => {
    const nStalks = 4 + (seed % 3)
    const reedCols = ['#DFB858', '#CEA142', '#EAC970', '#BD8E38']
    for (let j = 0; j < nStalks; j++) {
      const a = hash(seed * 13.1 + j * 4.7) * Math.PI * 2
      const dist = hash(seed * 7.3 + j * 9.1) * 3.2
      const rx = cx + Math.cos(a) * dist
      const rz = cz + Math.sin(a) * dist
      const h = 0.085 + hash(seed * 17.7 + j * 3.3) * 0.068
      const tiltX = Math.cos(a) * (0.14 + hash(seed + j * 5.1) * 0.22)
      const tiltZ = Math.sin(a) * (0.14 + hash(seed + j * 6.9) * 0.22)
      reedStalks.push({
        x: rx,
        y: waterY,
        z: rz,
        h,
        tiltX,
        tiltZ,
        col: reedCols[(seed + j) % reedCols.length],
      })
      if (j < 2) {
        cattails.push({
          x: rx + Math.sin(tiltZ) * h * 0.78 * SCALE,
          y: waterY + h * 0.82 * SCALE,
          z: rz + Math.sin(tiltX) * h * 0.78 * SCALE,
          tiltX,
          tiltZ,
        })
      }
    }
  }

  // Yan Lake outer shoreline clusters (keep clear of WaterLib, bridges & our pier)
  const wlObs = makeObstacle(survey.relations.find((r) => r.id === 16663795)!.outer, 5, true)
  const lakeShoreSamples = samplePolyline(survey.lake, 15, true)
  for (let i = 0; i < lakeShoreSamples.length; i++) {
    const sp = lakeShoreSamples[i]
    // Nudge 2.2 survey units into shallow water inside the lake edge
    let wx = sp.x + sp.nx * 2.2
    let wz = sp.z + sp.nz * 2.2
    if (!insidePolygon(wx, wz, survey.lake)) {
      wx = sp.x - sp.nx * 2.2
      wz = sp.z - sp.nz * 2.2
    }
    if (!insidePolygon(wx, wz, survey.lake)) continue
    if (hitsAny([wlObs], wx, wz, 2)) continue
    if (Math.hypot(wx - 558, wz - 900) < 12 || Math.hypot(wx - 610, wz - 962) < 10) continue
    if (Math.hypot(wx - 648, wz - 942) < 12) continue
    addReedCluster(wx, wz, 2.55, i + 10)
  }

  // Yan Lake Island shallow rim clusters
  const islandSamples = samplePolyline(survey.island, 14, true)
  for (let i = 0; i < islandSamples.length; i++) {
    const sp = islandSamples[i]
    let wx = sp.x + sp.nx * 2.4
    let wz = sp.z + sp.nz * 2.4
    if (insidePolygon(wx, wz, survey.island)) {
      wx = sp.x - sp.nx * 2.4
      wz = sp.z - sp.nz * 2.4
    }
    if (!insidePolygon(wx, wz, survey.lake)) continue
    if (Math.hypot(wx - 610, wz - 944) < 8) continue
    addReedCluster(wx, wz, 2.55, i + 200)
  }

  // Dongfeng Canal shallow water edges along both banks
  for (let bi = 0; bi < survey.banks.length; bi++) {
    const bankSamples = samplePolyline(survey.banks[bi], 38, false)
    for (let i = 0; i < bankSamples.length; i++) {
      const sp = bankSamples[i]
      let wx = sp.x + sp.nx * 2.2
      let wz = sp.z + sp.nz * 2.2
      if (!insidePolygon(wx, wz, survey.canal)) {
        wx = sp.x - sp.nx * 2.2
        wz = sp.z - sp.nz * 2.2
      }
      if (!insidePolygon(wx, wz, survey.canal)) continue
      if (hitsAny(roadCoreObs, wx, wz, 4)) continue
      addReedCluster(wx, wz, 2.35, 400 + bi * 100 + i)
    }
  }

  const reedGeo = new T.CylinderGeometry(0.0022, 0.0052, 1, 4)
  const reedMesh = makeKitInstanced(reedGeo, k.instanceMaterial, reedStalks.length, depth, false)
  for (let i = 0; i < reedStalks.length; i++) {
    const rk = reedStalks[i]
    p.copy(V([rk.x, rk.y, rk.z]))
    p.y += rk.h * 0.48
    q.setFromEuler(e.set(rk.tiltX, 0, -rk.tiltZ))
    reedMesh.setMatrixAt(i, m.compose(p, q, s.set(1, rk.h, 1)))
    reedMesh.setColorAt(i, color(rk.col))
  }

  const cattailGeo = new T.CylinderGeometry(0.0068, 0.0064, 0.032, 6)
  const cattailMesh = makeKitInstanced(cattailGeo, k.instanceMaterial, cattails.length, depth, false)
  for (let i = 0; i < cattails.length; i++) {
    const ct = cattails[i]
    p.copy(V([ct.x, ct.y, ct.z]))
    q.setFromEuler(e.set(ct.tiltX, 0, -ct.tiltZ))
    cattailMesh.setMatrixAt(i, m.compose(p, q, s.set(1, 1, 1)))
    cattailMesh.setColorAt(i, color('#5B3419'))
  }
  group.add(reedMesh, cattailMesh)

  // C) Miniature Wooden Park Benches (~38 sculpted benches beside lakeside walk & golden avenues!)
  type BenchSpec = { x: number; y: number; z: number; rotY: number }
  const benches: BenchSpec[] = []

  const tryAddBench = (x: number, z: number, rotY: number, y = 2.45, skipRoadCheck = false) => {
    if (!insidePolygon(x, z, perim) || perimEdge(x, z, 7)) return
    if (hitsAny(buildingObs, x, z, -0.5)) return
    if (!skipRoadCheck && (hitsAny(waterObs, x, z, -1.5) || hitsAny(roadCoreObs, x, z, 1.0))) return
    if (benches.some((b) => Math.hypot(b.x - x, b.z - z) < 28)) return
    benches.push({ x, y, z, rotY })
  }

  // Bench right on the East Cove Timber Viewing Deck facing Yan Lake!
  benches.push({ x: 648, y: 5.55, z: 944, rotY: Math.PI + 0.08 })
  // Benches along Yan Lake promenade (facing lake water)
  for (const sp of samplePolyline(survey.lake, 52, true)) {
    let bx = sp.x + sp.nx * 7.8
    let bz = sp.z + sp.nz * 7.8
    let faceX = -sp.nx
    let faceZ = -sp.nz
    if (insidePolygon(bx, bz, survey.lake)) {
      bx = sp.x - sp.nx * 7.8
      bz = sp.z - sp.nz * 7.8
      faceX = sp.nx
      faceZ = sp.nz
    }
    tryAddBench(bx, bz, Math.atan2(faceX, faceZ))
  }
  // Benches tucked around East Ring Lawn (ringLawn) & Golden Ginkgo Inner Ring Avenue
  for (const sp of samplePolyline(ringRoad, 84, true)) {
    const off = benches.length % 2 === 0 ? 7.6 : -7.6
    tryAddBench(sp.x + sp.nx * off, sp.z + sp.nz * off, Math.atan2(-sp.nx * off, -sp.nz * off))
  }
  // Benches along Outer Ring Golden Ginkgo Avenue & Dongfeng Canal banks
  for (const sp of samplePolyline(outerRoad, 175, false)) {
    const off = benches.length % 2 === 0 ? 7.8 : -7.8
    tryAddBench(sp.x + sp.nx * off, sp.z + sp.nz * off, Math.atan2(-sp.nx * off, -sp.nz * off))
  }
  for (let bi = 0; bi < survey.banks.length; bi++) {
    for (const sp of samplePolyline(survey.banks[bi], 160, false)) {
      let bx = sp.x + sp.nx * 7.5
      let bz = sp.z + sp.nz * 7.5
      let fx = -sp.nx
      let fz = -sp.nz
      if (insidePolygon(bx, bz, survey.canal)) {
        bx = sp.x - sp.nx * 7.5
        bz = sp.z - sp.nz * 7.5
        fx = sp.nx
        fz = sp.nz
      }
      tryAddBench(bx, bz, Math.atan2(fx, fz), 4.75, false)
    }
  }

  const { woodGeo: benchWoodGeo, ironGeo: benchIronGeo } = makeBenchGeometries()
  const benchWood = makeKitInstanced(benchWoodGeo, k.instanceMaterial, benches.length, depth, true)
  const benchIron = makeKitInstanced(benchIronGeo, k.instanceMaterial, benches.length, depth, true)
  for (let i = 0; i < benches.length; i++) {
    const b = benches[i]
    p.copy(V([b.x, b.y, b.z]))
    q.setFromEuler(e.set(0, b.rotY, 0))
    const mat4 = m.compose(p, q, s.set(1, 1, 1))
    benchWood.setMatrixAt(i, mat4)
    benchWood.setColorAt(i, color(i % 2 === 0 ? '#A56330' : '#945527'))
    benchIron.setMatrixAt(i, mat4)
    benchIron.setColorAt(i, color('#2C241E'))
  }
  group.add(benchWood, benchIron)

  // D) 42 Warm Vintage Autumn Lampposts + Soft Shader-Faded Amber Light Pools!
  const lampCoords: T.Vector3[] = []
  const tryAddLamp = (x: number, z: number, y = 2.45, maxCount = 42, minDist = 42) => {
    if (lampCoords.length >= maxCount) return
    if (!insidePolygon(x, z, perim) || perimEdge(x, z, 7)) return
    if (hitsAny(buildingObs, x, z, -0.5) || hitsAny(waterObs, x, z, -1.5)) return
    const wp = V([x, y, z])
    if (lampCoords.some((c) => Math.hypot((c.x - wp.x) * SCALE, (c.z - wp.z) * SCALE) < minDist)) return
    lampCoords.push(wp)
  }

  // 14 vintage lamps along Concentric Inner Ring Golden Ginkgo Avenue
  for (const sp of samplePolyline(ringRoad, 80, true)) {
    const side = lampCoords.length % 2 === 0 ? 6.2 : -6.2
    tryAddLamp(sp.x + sp.nx * side, sp.z + sp.nz * side, 2.5, 14, 58)
  }
  // 12 vintage lamps along Outer Ring Golden Ginkgo Avenue
  for (const sp of samplePolyline(outerRoad, 145, false)) {
    const side = lampCoords.length % 2 === 0 ? 6.8 : -6.8
    tryAddLamp(sp.x + sp.nx * side, sp.z + sp.nz * side, 2.5, 26, 80)
  }
  // 10 vintage lamps along Yan Lake Promenade & Tongyin Heritage Boulevard
  for (const sp of samplePolyline(survey.lake, 48, true)) {
    let lx = sp.x + sp.nx * 6.0
    let lz = sp.z + sp.nz * 6.0
    if (insidePolygon(lx, lz, survey.lake)) {
      lx = sp.x - sp.nx * 6.0
      lz = sp.z - sp.nz * 6.0
    }
    tryAddLamp(lx, lz, 3.2, 34, 42)
  }
  // Fill remaining up to 42 along Dongfeng Canal waterfront & Tongyin Heritage walk
  for (let bi = 0; bi < survey.banks.length; bi++) {
    for (const sp of samplePolyline(survey.banks[bi], 120, false)) {
      let lx = sp.x + sp.nx * 5.8
      let lz = sp.z + sp.nz * 5.8
      if (insidePolygon(lx, lz, survey.canal)) {
        lx = sp.x - sp.nx * 5.8
        lz = sp.z - sp.nz * 5.8
      }
      tryAddLamp(lx, lz, 4.7, 42, 65)
    }
  }

  const lampCount = lampCoords.length
  const poleParts = [
    (() => {
      const base = new T.CylinderGeometry(0.022, 0.03, 0.04, 6)
      base.translate(0, 0.02, 0)
      return base
    })(),
    (() => {
      const shaft = new T.CylinderGeometry(0.009, 0.016, 0.23, 7)
      shaft.translate(0, 0.14, 0)
      return shaft
    })(),
    (() => {
      const collar = new T.CylinderGeometry(0.024, 0.014, 0.018, 6)
      collar.translate(0, 0.252, 0)
      return collar
    })(),
    (() => {
      const cap = new T.ConeGeometry(0.035, 0.026, 6)
      cap.translate(0, 0.308, 0)
      return cap
    })(),
  ]
  const poleGeo = mergeParts(poleParts)
  const poleMesh = makeKitInstanced(poleGeo, k.instanceMaterial, lampCount, depth, true)

  const globeGeo = new T.SphereGeometry(0.026, 8, 8)
  globeGeo.scale(1, 1.18, 1)
  const globeMat = new T.MeshBasicMaterial({ color: color('#FFD475') })
  const globeMesh = new T.InstancedMesh(globeGeo, globeMat, lampCount)

  const haloGeo = new T.SphereGeometry(0.092, 10, 8)
  const haloMat = new T.MeshBasicMaterial({
    color: color('#FFB448'),
    transparent: true,
    opacity: 0.24,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const haloMesh = new T.InstancedMesh(haloGeo, haloMat, lampCount)

  // Soft shader-faded radial amber light pools glowing on the golden leaf carpets beneath each lamp!
  const poolGeo = new T.PlaneGeometry(0.84, 0.84)
  poolGeo.rotateX(-Math.PI / 2)
  const poolMat = makeAmberPoolMaterial()
  const poolMesh = new T.InstancedMesh(poolGeo, poolMat, lampCount)
  poolMesh.renderOrder = 3

  for (let i = 0; i < lampCount; i++) {
    const c = lampCoords[i]
    poleMesh.setMatrixAt(i, m.compose(c, q.identity(), s.set(1, 1, 1)))
    poleMesh.setColorAt(i, color('#2C231C'))
    globeMesh.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.278, c.z), q.identity(), s.set(1, 1, 1)))
    haloMesh.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.278, c.z), q.identity(), s.set(1, 1, 1)))
    poolMesh.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.016, c.z), q.identity(), s.set(1, 1, 1)))
  }
  group.add(poleMesh, globeMesh, haloMesh, poolMesh)

  // =========================================================================
  // 5. GOLDEN-HOUR ATMOSPHERIC POETRY: DIAGONAL SUNBEAMS & 11 WILD GEESE
  // =========================================================================
  // A) Soft Shader-Faded Diagonal Golden Sunbeams slanting across Natural Museum,
  //    Yan Lake & East Ring Lawn (zero hard rectangular edges!)
  const sunDir = new T.Vector3(-5, 12, 7).normalize()
  const sunQuat = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), sunDir)
  const beamMat = makeSoftBeamMaterial('#FFD678', 0.14)
  const beamTargets: [number, number, number, number, number][] = [
    [722, 459, 2.9, 5.2, 0.35], // Natural History Museum golden shaft
    [738, 472, 2.4, 4.9, 1.38], // Crossed Natural Museum shaft
    [592, 928, 2.8, 4.8, 0.42], // Yan Lake & Water Library golden shaft
    [605, 938, 2.3, 4.5, 1.45], // Crossed Yan Lake shaft
    [1292, 622, 2.7, 4.7, 0.52], // Lingnan Pavilion & East Ring Lawn shaft
  ]
  const spinQ = new T.Quaternion()
  const upAxis = new T.Vector3(0, 1, 0)
  for (const [sx, sz, bw, bh, twist] of beamTargets) {
    const beamGeo = new T.PlaneGeometry(bw, bh)
    const beam = new T.Mesh(beamGeo, beamMat)
    const base = V([sx, 8, sz])
    beam.position.copy(base).addScaledVector(sunDir, bh * 0.44)
    spinQ.setFromAxisAngle(upAxis, twist)
    beam.quaternion.copy(sunQuat).multiply(spinQ)
    beam.renderOrder = 4
    group.add(beam)
  }

  batchStatic(group)

  // B) Animated V-Formation Flock of 11 Autumn Wild Geese (南飞秋雁)
  const { bodyGeo: gooseBodyGeo, leftWingGeo, rightWingGeo } = makeGooseGeometries()
  const gooseBodyMat = new T.MeshLambertMaterial({ color: color('#342820') })
  const gooseWingMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })

  const flockGroup = new T.Group()
  flockGroup.name = 'autumn-wild-geese'
  type GooseRig = {
    root: T.Group
    leftWing: T.Object3D
    rightWing: T.Object3D
    localOffset: T.Vector3
    phase: number
    speedMul: number
  }
  const geese: GooseRig[] = []
  const bodies = new T.InstancedMesh(gooseBodyGeo, gooseBodyMat, 11)
  const leftWings = new T.InstancedMesh(leftWingGeo, gooseWingMat, 11)
  const rightWings = new T.InstancedMesh(rightWingGeo, gooseWingMat, 11)
  flockGroup.add(bodies, leftWings, rightWings)
  for (const mesh of [bodies, leftWings, rightWings]) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }

  // 1 lead goose + 5 left echelon + 5 right echelon = 11 wild geese in classic chevron V!
  for (let i = 0; i < 11; i++) {
    const rank = Math.ceil(i / 2)
    const side = i === 0 ? 0 : i % 2 === 1 ? -1 : 1
    const jitterX = (hash(i * 19.7) - 0.5) * 0.05
    const jitterY = (hash(i * 23.1) - 0.5) * 0.045
    const jitterZ = (hash(i * 31.3) - 0.5) * 0.05

    const bird = new T.Group()
    const lWing = new T.Object3D()
    const rWing = new T.Object3D()

    const scaleBird = i === 0 ? 1.12 : 0.94 + hash(i * 11.9) * 0.14
    bird.scale.setScalar(scaleBird)
    const localOffset = new T.Vector3(
      side * rank * 0.215 + jitterX,
      -rank * 0.018 + jitterY,
      -rank * 0.235 + jitterZ,
    )
    bird.position.copy(localOffset)
    geese.push({
      root: bird,
      leftWing: lWing,
      rightWing: rWing,
      localOffset,
      phase: i * 0.68,
      speedMul: 5.8 + (hash(i * 7.7) - 0.5) * 0.65,
    })
  }
  group.add(flockGroup)

  const flockPos = new T.Vector3()
  const flockNext = new T.Vector3()
  const flockTan = new T.Vector3()

  // Start angle chosen so at t = 0 the V-formation glides photogenically over central campus
  const evalFlightPath = (theta: number, out: T.Vector3) => {
    const x = 0.1 + 2.85 * Math.cos(theta)
    const z = 0.15 + 1.95 * Math.sin(theta)
    const y = 2.28 + 0.13 * Math.sin(theta * 2.0 + 0.4)
    return out.set(x, y, z)
  }

  const update = (time: number, dusk: number) => {
    // 1. Animate warm twilight lamp light pools, lantern halos & golden-hour sunbeams
    const d = Math.max(0, Math.min(1, dusk))
    const warmPulse = 0.94 + 0.06 * Math.sin(time * 2.1)
    poolMat.uniforms.uStrength.value = (0.26 + 0.36 * d) * warmPulse
    haloMat.opacity = (0.22 + 0.26 * d) * warmPulse
    lanternHaloMat.opacity = (0.3 + 0.28 * d) * warmPulse
    beamMat.uniforms.uOpacity.value = (0.14 - 0.075 * d) * (0.93 + 0.07 * Math.sin(time * 0.75))

    // 2. Smooth soaring flight of the 11-goose V-formation with realistic wing-beat oscillation
    const theta = -2.18 + time * 0.14
    evalFlightPath(theta, flockPos)
    evalFlightPath(theta + 0.04, flockNext)
    flockTan.copy(flockNext).sub(flockPos)

    flockGroup.position.copy(flockPos)
    const heading = Math.atan2(flockTan.x, flockTan.z)
    const pitch = -Math.atan2(flockTan.y, Math.hypot(flockTan.x, flockTan.z))
    const bank = -0.14 * Math.cos(theta)
    flockGroup.rotation.order = 'YXZ'
    flockGroup.rotation.set(pitch, heading, bank)

    for (let i = 0; i < geese.length; i++) {
      const g = geese[i]
      const flap = Math.sin(time * g.speedMul + g.phase)
      const wingAngle = flap * 0.44 + 0.08
      g.leftWing.rotation.z = -wingAngle
      g.rightWing.rotation.z = wingAngle
      g.root.position.y = g.localOffset.y - flap * 0.012
      g.root.updateMatrix()
      g.leftWing.updateMatrix()
      g.rightWing.updateMatrix()
      bodies.setMatrixAt(i, g.root.matrix)
      leftWings.setMatrixAt(i, m.multiplyMatrices(g.root.matrix, g.leftWing.matrix))
      rightWings.setMatrixAt(i, m.multiplyMatrices(g.root.matrix, g.rightWing.matrix))
    }
    bodies.instanceMatrix.needsUpdate = leftWings.instanceMatrix.needsUpdate = rightWings.instanceMatrix.needsUpdate = true
  }

  // Initialize animated poses immediately so frame 0 is photogenic!
  update(0, 0)

  return { group, update, textures }
}

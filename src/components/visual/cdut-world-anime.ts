// Makoto Shinkai / Studio Ghibli Hand-Inked Cel-Shaded Anime World for CDUT.
// Features:
//  1. 3 dramatic hierarchical Shinkai cumulonimbus anvil cloud towers (~220 sculpted lobes)
//     with a custom 3-band painterly cel shader + silver lining + horizon base fade
//  2. Lush 5-lobe Ghibli sakura & emerald camphor cloud-canopy groves zoned across campus
//  3. Bold deep-indigo hand-inked architectural outlines
//  4. ~76 GPU-twinkling 4-point Shinkai diamond-cross water star sparkles on Yan Lake & Canal
//  5. 5 graceful wide diagonal shader-faded crepuscular Tyndall sunbeam shafts
//  6. Flock of 9 stylized white GPU-flapping anime seabirds banking smoothly across the sky
//  7. Overhanging Ghibli emerald grass-tuft perimeter trim & bright wildflower clusters
import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey, bridges } from './cdut-layout'
import { insidePolygon, lineClearance } from './cdut-clearance'
import { gates } from './cdut-gates'
import { V, color, hash, type Kit } from './cdut-zone-kit'
import { buildArchOutlines, type WorldHandle } from './cdut-world-shared'
import type { Plant } from './cdut-planting'

// Hero camera viewing vector (Southeast looking Northwest) for back-to-front cloud lobe ordering.
const HERO_VIEW_DIR = new T.Vector3(0.56, 0.98, 0.93).normalize()

/** Organic sculpted smooth cumulus lobe geometry (zero plain-sphere look, smooth normals). */
function createCumulusLobeGeometry() {
  const base = new T.IcosahedronGeometry(1.0, 2)
  const geo = mergeVertices(base, 1e-4)
  base.dispose()
  const pos = geo.attributes.position
  const v = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const dir = v.clone().normalize()
    // Layered harmonic cauliflower billow perturbation
    const b1 = Math.sin(dir.x * 3.1 + 0.5) * Math.cos(dir.y * 2.8 - 0.3) * Math.sin(dir.z * 3.0 + 0.9)
    const b2 = Math.cos(dir.x * 5.2 - dir.z * 4.4) * Math.sin(dir.y * 4.7 + 1.1)
    const puff = 1.0 + b1 * 0.14 + b2 * 0.055
    v.multiplyScalar(puff)
    // Gently flatten underside so overlapping lobes form authentic flat-bottomed cumulus billows
    if (v.y < 0) v.y *= 0.74
    else v.y *= 1.04
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

/** Organic sculpted Studio Ghibli cloud-canopy puff geometry with smooth painterly normals. */
function createGhibliCanopyGeometry() {
  const base = new T.IcosahedronGeometry(0.56, 2)
  const geo = mergeVertices(base, 1e-4)
  base.dispose()
  const pos = geo.attributes.position
  const v = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const dir = v.clone().normalize()
    const billow =
      1.0 +
      0.11 * Math.sin(dir.x * 3.6 + 0.7) * Math.cos(dir.z * 3.4 - 0.5) +
      0.07 * Math.cos(dir.y * 4.2 + dir.x * 2.5)
    v.multiplyScalar(billow)
    v.y *= v.y < 0 ? 0.68 : 0.94
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

/** Sculpted 4-point Makoto Shinkai diamond-cross water starlight glint (crossed dual planes). */
function createStarSparkleGeometry() {
  const makeStar = (tiltX: number, rotY: number) => {
    const shape = new T.Shape()
    const longArm = 0.115
    const shortArm = 0.076
    const waist = 0.014
    shape.moveTo(0, longArm)
    shape.lineTo(waist, waist)
    shape.lineTo(shortArm, 0)
    shape.lineTo(waist, -waist)
    shape.lineTo(0, -longArm)
    shape.lineTo(-waist, -waist)
    shape.lineTo(-shortArm, 0)
    shape.lineTo(-waist, waist)
    shape.closePath()
    const g = new T.ShapeGeometry(shape, 1)
    g.rotateX(tiltX)
    g.rotateY(rotY)
    return g
  }
  // One horizontal glint hugging the water + one gently angled glint catching the hero camera
  const flat = makeStar(-Math.PI / 2, 0)
  const tilted = makeStar(-Math.PI * 0.24, 0.56)
  const merged = mergeGeometries([flat, tilted], false)!
  flat.dispose()
  tilted.dispose()
  return merged
}

/** Sculpted stylized anime V-wing seabird/swallow with vertex wing-articulation metadata. */
function createAnimeBirdGeometry() {
  // Coordinates: +Z forward (beak), +X right wingtip, -X left wingtip, +Y up
  // Each vertex carries aWing = (wingSign: -1/0/+1, wingSpanRatio: 0..1)
  const positions: number[] = []
  const wings: number[] = []
  const pushTri = (
    a: [number, number, number, number, number],
    b: [number, number, number, number, number],
    c: [number, number, number, number, number],
  ) => {
    for (const v of [a, b, c]) {
      positions.push(v[0], v[1], v[2])
      wings.push(v[3], v[4])
    }
  }

  // Slender aerodynamic body & forked swallow tail
  const nose: [number, number, number, number, number] = [0, 0.008, 0.145, 0, 0]
  const chestL: [number, number, number, number, number] = [-0.022, 0.0, 0.045, -1, 0.06]
  const chestR: [number, number, number, number, number] = [0.022, 0.0, 0.045, 1, 0.06]
  const back: [number, number, number, number, number] = [0, 0.024, 0.015, 0, 0]
  const tailBase: [number, number, number, number, number] = [0, 0.005, -0.075, 0, 0]
  const tailL: [number, number, number, number, number] = [-0.036, 0.002, -0.145, -1, 0.12]
  const tailR: [number, number, number, number, number] = [0.036, 0.002, -0.145, 1, 0.12]
  const tailMid: [number, number, number, number, number] = [0, 0.003, -0.105, 0, 0]

  pushTri(nose, back, chestL)
  pushTri(nose, chestR, back)
  pushTri(back, tailBase, chestL)
  pushTri(back, chestR, tailBase)
  pushTri(tailBase, tailMid, tailL)
  pushTri(tailBase, tailR, tailMid)

  // Graceful swept gull/swallow wings (inner shoulder + swept outer primary tip)
  for (const s of [-1, 1] as const) {
    const rootF: [number, number, number, number, number] = [s * 0.018, 0.012, 0.055, s, 0.06]
    const rootB: [number, number, number, number, number] = [s * 0.015, 0.007, -0.042, s, 0.06]
    const midF: [number, number, number, number, number] = [s * 0.135, 0.038, 0.038, s, 0.52]
    const midB: [number, number, number, number, number] = [s * 0.12, 0.024, -0.048, s, 0.5]
    const tip: [number, number, number, number, number] = [s * 0.265, 0.012, -0.078, s, 1.0]

    if (s > 0) {
      pushTri(rootF, midF, rootB)
      pushTri(rootB, midF, midB)
      pushTri(midF, tip, midB)
    } else {
      pushTri(rootF, rootB, midF)
      pushTri(rootB, midB, midF)
      pushTri(midF, midB, tip)
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('aWing', new T.Float32BufferAttribute(wings, 2))
  geo.computeVertexNormals()
  return geo
}

/** Overhanging multi-blade Ghibli meadow grass tuft + rounded moss cushion. */
function createGrassTuftGeometry() {
  const parts: T.BufferGeometry[] = []
  // Soft rounded moss cushion clinging to the slab rim (non-indexed to match blades cleanly)
  const cushionRaw = new T.IcosahedronGeometry(0.056, 1)
  const cushion = cushionRaw.index ? cushionRaw.toNonIndexed() : cushionRaw
  if (cushion !== cushionRaw) cushionRaw.dispose()
  cushion.scale(1.25, 0.58, 1.05)
  cushion.translate(0, -0.008, 0.012)
  parts.push(cushion)

  // 5 graceful outward-arcing grass blades overhanging the floating diorama edge
  const blades: [number, number, number, number, number][] = [
    [-0.036, 0.058, 0.018, 0.32, -0.28],
    [-0.012, 0.072, 0.024, 0.42, -0.1],
    [0.016, 0.066, 0.02, 0.36, 0.14],
    [0.038, 0.052, 0.012, 0.28, 0.32],
    [0.0, 0.048, -0.014, 0.12, 0.05],
  ]
  for (const [bx, bh, bz, pitch, roll] of blades) {
    const rawBlade = new T.ConeGeometry(0.017, bh, 4, 1)
    const blade = rawBlade.toNonIndexed()
    rawBlade.dispose()
    blade.translate(0, bh * 0.45, 0)
    blade.rotateX(pitch)
    blade.rotateZ(roll)
    blade.translate(bx, 0, bz)
    parts.push(blade)
  }

  const merged = mergeGeometries(parts, false)!
  for (const g of parts) g.dispose()
  return merged
}

/** Delicate 3-head Ghibli wildflower blossom cluster geometry. */
function createWildflowerClusterGeometry() {
  const parts: T.BufferGeometry[] = []
  const heads: [number, number, number, number, number][] = [
    [0.0, 0.044, 0.0, 0.024, 0.15],
    [-0.032, 0.036, 0.018, 0.019, -0.25],
    [0.028, 0.032, -0.015, 0.018, 0.28],
  ]
  for (const [fx, fy, fz, r, tilt] of heads) {
    const blossom = new T.CylinderGeometry(r, r * 0.45, r * 0.55, 5)
    blossom.rotateZ(tilt)
    blossom.rotateX(tilt * 0.6)
    blossom.translate(fx, fy, fz)
    parts.push(blossom)
  }
  const merged = mergeGeometries(parts, false)!
  for (const g of parts) g.dispose()
  return merged
}

interface CloudLobe {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  rotX: number
  rotY: number
  rotZ: number
  heightNorm: number
  baseY: number
  towerH: number
  role: number // 0=base shelf, 0.35=body/shoulder, 0.7=anvil crown, 1.0=cauliflower edge turret
  cx: number
  cy: number
  cz: number
}

/** Sculpt 3 dramatic Shinkai cumulonimbus anvil castles + bridging horizon cumulus bank (~220 lobes). */
function buildShinkaiClouds(group: T.Group) {
  const lobes: CloudLobe[] = []
  let seed = 109

  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Sculpt a full hierarchical cumulonimbus tower:
  //  Tier A: Wide flat-bottomed horizon bank
  //  Tier B: Rising stepped convective column & sculpted windward/leeward shoulders
  //  Tier C: Dramatic flaring incus anvil crown
  //  Tier D: Crisp dense rings of small/tiny cauliflower edge turrets
  function addCumulonimbusTower(cfg: {
    x: number
    baseY: number
    z: number
    height: number
    baseRadius: number
    anvilRadius: number
    leanX: number
    leanZ: number
    turretCount: number
  }) {
    const { x, baseY, z, height, baseRadius, anvilRadius, leanX, leanZ, turretCount } = cfg
    const cx = x + leanX * 0.32
    const cy = baseY + height * 0.36
    const cz = z + leanZ * 0.32

    const pushLobe = (
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      role: number,
    ) => {
      const heightNorm = T.MathUtils.clamp((ly - baseY) / height, 0, 1.15)
      lobes.push({
        x: lx,
        y: ly,
        z: lz,
        sx,
        sy,
        sz,
        rotX: (rnd() - 0.5) * 0.38,
        rotY: rnd() * Math.PI * 2,
        rotZ: (rnd() - 0.5) * 0.38,
        heightNorm,
        baseY,
        towerH: height,
        role,
        cx,
        cy,
        cz,
      })
    }

    // Tier A: Wide flat-bottomed atmospheric horizon cloud bank (13 tightly fused flattened billows)
    pushLobe(x, baseY + height * 0.11, z, baseRadius * 0.88, height * 0.24, baseRadius * 0.72, 0.0)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (rnd() - 0.5) * 0.22
      const rad = baseRadius * (0.48 + rnd() * 0.44)
      const px = x + Math.cos(a) * rad * 1.12
      const pz = z + Math.sin(a) * rad * 0.68
      const py = baseY + height * (0.04 + rnd() * 0.14)
      const r = baseRadius * (0.32 + rnd() * 0.19)
      pushLobe(px, py, pz, r * 1.32, r * 0.56, r * 1.02, 0.0)
    }

    // Tier B: Rising convective trunk & asymmetric shoulder steps (16 sculpted overlapping billows)
    for (let tier = 0; tier < 4; tier++) {
      const t = 0.24 + tier * 0.165
      const ringR = T.MathUtils.lerp(baseRadius * 0.62, anvilRadius * 0.48, tier / 3)
      const coreX = x + leanX * t
      const coreY = baseY + height * t
      const coreZ = z + leanZ * t
      // Inner solid convective core
      pushLobe(coreX, coreY, coreZ, ringR * 0.92, ringR * 0.76, ringR * 0.84, 0.32)
      const count = 3 + (tier % 2)
      for (let j = 0; j < count; j++) {
        const a = (j / count) * Math.PI * 2 + tier * 1.15 + (rnd() - 0.5) * 0.35
        const dist = ringR * (0.58 + rnd() * 0.38)
        const s = ringR * (0.44 + rnd() * 0.24)
        pushLobe(
          coreX + Math.cos(a) * dist * 1.08,
          coreY + (rnd() - 0.35) * s * 0.5,
          coreZ + Math.sin(a) * dist * 0.76,
          s * 1.08,
          s * 0.92,
          s * 0.98,
          0.4,
        )
      }
    }

    // Tier C: Dramatic flaring incus anvil crown & twin sunlit summit domes (14 lobes)
    const topX = x + leanX * 0.95
    const topY = baseY + height * 0.82
    const topZ = z + leanZ * 0.95
    // Primary summit dome & secondary sunlit peak
    pushLobe(topX - anvilRadius * 0.16, topY + height * 0.13, topZ + 0.12, anvilRadius * 0.56, anvilRadius * 0.48, anvilRadius * 0.5, 0.75)
    pushLobe(topX + anvilRadius * 0.26, topY + height * 0.06, topZ - 0.14, anvilRadius * 0.48, anvilRadius * 0.4, anvilRadius * 0.44, 0.72)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (rnd() - 0.5) * 0.25
      const reach = anvilRadius * (0.45 + rnd() * 0.52)
      const flare = 1.0 + Math.max(0, Math.cos(a - 0.3)) * 0.26 // Wind-sheared anvil overhang
      const sx = anvilRadius * (0.28 + rnd() * 0.18)
      pushLobe(
        topX + Math.cos(a) * reach * flare,
        topY + (rnd() - 0.35) * anvilRadius * 0.28,
        topZ + Math.sin(a) * reach * 0.72,
        sx * 1.24,
        sx * 0.74,
        sx * 0.96,
        0.72,
      )
    }

    // Tier D: Crisp tightly clustered tiny cauliflower edge turrets (breaks EVERY smooth contour!)
    for (let i = 0; i < turretCount; i++) {
      const u = rnd()
      const hFrac = 0.22 + Math.pow(u, 0.72) * 0.79
      // Envelope radius widens at base, narrows slightly in waist, flares dramatically at anvil crest
      const env =
        hFrac < 0.62
          ? T.MathUtils.lerp(baseRadius * 0.95, baseRadius * 0.62, (hFrac - 0.22) / 0.4)
          : T.MathUtils.lerp(baseRadius * 0.68, anvilRadius * 1.08, (hFrac - 0.62) / 0.39)
      // Bias slightly toward sunlit front-left & crown silhouette facing the hero camera
      const a = (i / turretCount) * Math.PI * 2 + (rnd() - 0.5) * 0.45
      const rad = env * (0.76 + rnd() * 0.34)
      const turretR = (0.15 + rnd() * 0.24) * (hFrac > 0.76 ? 1.12 : 0.94)
      const px = x + leanX * hFrac + Math.cos(a) * rad * 1.04
      const py = baseY + height * hFrac + (rnd() - 0.4) * 0.18
      const pz = z + leanZ * hFrac + Math.sin(a) * rad * 0.72
      pushLobe(px, py, pz, turretR * (1.02 + rnd() * 0.2), turretR * (0.9 + rnd() * 0.22), turretR, 1.0)
    }
  }

  // 1. Hero Grand Cumulonimbus Anvil Castle (North-East skyline behind East First Teach & Lingnan)
  addCumulonimbusTower({
    x: 1.55,
    baseY: -1.85,
    z: -8.35,
    height: 3.35,
    baseRadius: 1.95,
    anvilRadius: 1.72,
    leanX: 0.36,
    leanZ: -0.18,
    turretCount: 38,
  })

  // 2. North Museum Cumulus Spire (North skyline behind Natural Museum & Canal — keeps top-left title airy!)
  addCumulonimbusTower({
    x: -2.75,
    baseY: -2.36,
    z: -7.68,
    height: 2.55,
    baseRadius: 1.54,
    anvilRadius: 1.3,
    leanX: 0.22,
    leanZ: -0.14,
    turretCount: 28,
  })

  // 3. Far-East Horizon Cumulus Castle (East skyline framing right flank behind Camphor Residences)
  addCumulonimbusTower({
    x: 4.48,
    baseY: -1.94,
    z: -7.68,
    height: 2.68,
    baseRadius: 1.56,
    anvilRadius: 1.34,
    leanX: 0.3,
    leanZ: -0.12,
    turretCount: 28,
  })

  // 4. Sweeping bridging horizon cumulus shelf connecting all 3 towers into one epic Shinkai sky range
  const bridgeSeeds: [number, number, number, number, number][] = [
    [-0.95, -2.06, -8.15, 1.05, 0.46],
    [-0.25, -1.94, -8.28, 1.12, 0.56],
    [0.42, -1.86, -8.35, 0.98, 0.52],
    [2.98, -1.86, -7.98, 1.12, 0.54],
    [3.58, -1.86, -7.84, 1.0, 0.48],
    [-4.12, -2.32, -7.42, 0.84, 0.36],
    [5.78, -1.86, -7.32, 0.86, 0.38],
  ]
  for (const [bx, by, bz, bw, bh] of bridgeSeeds) {
    lobes.push({
      x: bx,
      y: by + bh * 0.42,
      z: bz,
      sx: bw,
      sy: bh,
      sz: bw * 0.74,
      rotX: (rnd() - 0.5) * 0.2,
      rotY: rnd() * Math.PI * 2,
      rotZ: (rnd() - 0.5) * 0.2,
      heightNorm: 0.26,
      baseY: by,
      towerH: 2.4,
      role: 0.15,
      cx: bx,
      cy: by + 0.5,
      cz: bz,
    })
    // Pair of crisp crest puffs riding each horizon bridge ridge
    for (let kIdx = 0; kIdx < 2; kIdx++) {
      const ox = (kIdx === 0 ? -0.38 : 0.36) * bw
      const r = 0.26 + rnd() * 0.2
      lobes.push({
        x: bx + ox,
        y: by + bh * 0.92 + rnd() * 0.2,
        z: bz + (rnd() - 0.5) * 0.35,
        sx: r * 1.2,
        sy: r * 0.92,
        sz: r,
        rotX: (rnd() - 0.5) * 0.3,
        rotY: rnd() * Math.PI * 2,
        rotZ: (rnd() - 0.5) * 0.3,
        heightNorm: 0.48 + rnd() * 0.16,
        baseY: by,
        towerH: 2.4,
        role: 0.88,
        cx: bx,
        cy: by + 0.5,
        cz: bz,
      })
    }
  }

  // Sort back-to-front relative to hero view so horizon base fades composite cleanly without depth seams
  lobes.sort(
    (a, b) =>
      a.x * HERO_VIEW_DIR.x +
      a.y * HERO_VIEW_DIR.y +
      a.z * HERO_VIEW_DIR.z -
      (b.x * HERO_VIEW_DIR.x + b.y * HERO_VIEW_DIR.y + b.z * HERO_VIEW_DIR.z),
  )

  const geo = createCumulusLobeGeometry()
  const n = lobes.length
  const metaArr = new Float32Array(n * 4)
  const centerArr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const l = lobes[i]
    metaArr[i * 4] = l.heightNorm
    metaArr[i * 4 + 1] = l.baseY
    metaArr[i * 4 + 2] = l.towerH
    metaArr[i * 4 + 3] = l.role
    centerArr[i * 3] = l.cx
    centerArr[i * 3 + 1] = l.cy
    centerArr[i * 3 + 2] = l.cz
  }
  geo.setAttribute('aCloudMeta', new T.InstancedBufferAttribute(metaArr, 4))
  geo.setAttribute('aTowerCenter', new T.InstancedBufferAttribute(centerArr, 3))

  const uniforms = {
    uTime: { value: 0 },
    uDusk: { value: 0 },
    uSunDay: { value: new T.Vector3(-0.34, 0.81, 0.47).normalize() },
    uSunDusk: { value: new T.Vector3(-0.62, 0.44, 0.65).normalize() },
  }

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      attribute vec4 aCloudMeta;
      attribute vec3 aTowerCenter;
      varying vec3 vWorldPos;
      varying float vLocalY;
      varying vec3 vLobeNormal;
      varying vec3 vMacroNormal;
      varying vec4 vMeta;
      void main() {
        vMeta = aCloudMeta;
        vec4 instPos = instanceMatrix * vec4(position, 1.0);
        vLocalY = instPos.y;
        vec4 wp = modelMatrix * instPos;
        vWorldPos = wp.xyz;

        // World-space lobe normal via exact inverse-transpose of R*S instance matrix
        mat3 instM = mat3(instanceMatrix);
        vec3 instN = normalize(vec3(
          normal.x / max(dot(instM[0], instM[0]), 1e-4),
          normal.y / max(dot(instM[1], instM[1]), 1e-4),
          normal.z / max(dot(instM[2], instM[2]), 1e-4)
        ));
        vLobeNormal = normalize(mat3(modelMatrix) * (instM * instN));

        // Tower-wide macro dome normal unifies 220+ lobes into one painted Shinkai cloud castle
        vec3 fromCore = wp.xyz - (modelMatrix * vec4(aTowerCenter, 1.0)).xyz;
        fromCore.y += 0.35;
        vMacroNormal = normalize(fromCore);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      uniform vec3 uSunDay;
      uniform vec3 uSunDusk;
      varying vec3 vWorldPos;
      varying float vLocalY;
      varying vec3 vLobeNormal;
      varying vec3 vMacroNormal;
      varying vec4 vMeta;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm(vec3 p) {
        float v = 0.0;
        v += 0.55 * noise3(p);
        v += 0.30 * noise3(p * 2.13 + vec3(3.1, 1.7, 5.4));
        v += 0.15 * noise3(p * 4.35 + vec3(1.9, 6.2, 2.3));
        return v;
      }

      void main() {
        vec3 lobeN = normalize(vLobeNormal);
        vec3 macroN = normalize(vMacroNormal);
        // Unify body into a painted mountain while letting cauliflower turrets keep crisp rim bumps
        float detailMix = mix(0.42, 0.68, vMeta.w);
        vec3 N = normalize(mix(macroN, lobeN, detailMix));

        vec3 sunDir = normalize(mix(uSunDay, uSunDusk, uDusk));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float brush = fbm(vWorldPos * 1.38 - vec3(uTime * 0.022, 0.0, uTime * 0.01));

        float ndl = dot(N, sunDir);
        float hBoost = (vMeta.x - 0.32) * 0.28;
        float lit = ndl * 0.52 + 0.48 + hBoost + (brush - 0.5) * 0.16;

        // Crisp 3-band Makoto Shinkai cel palette (linear values tuned for ACES Filmic exposure)
        // Band 3: Painted Shadow Cavities (#72A4E8 day / #6E427A twilight)
        vec3 deepShDay = vec3(0.115, 0.275, 0.675);
        vec3 band3Day  = vec3(0.185, 0.395, 0.825);
        vec3 deepShTw  = vec3(0.088, 0.036, 0.155);
        vec3 band3Tw   = vec3(0.175, 0.068, 0.228);

        // Band 2: Warm Sunlit Cloud Body (#FFF7EE day / #FF8F72 twilight)
        vec3 bounceDay = vec3(0.62, 0.73, 0.94);
        vec3 band2Day  = vec3(1.18, 1.09, 0.99);
        vec3 bounceTw  = vec3(0.56, 0.145, 0.235);
        vec3 band2Tw   = vec3(1.16, 0.295, 0.185);

        // Band 1: Blazing Sunlit Rim Crest / Silver Lining (#FFFFFF day / #FFD7A8 twilight)
        vec3 band1Day  = vec3(1.62, 1.62, 1.64);
        vec3 band1Tw   = vec3(1.68, 0.96, 0.46);

        vec3 deepSh = mix(deepShDay, deepShTw, uDusk);
        vec3 band3  = mix(band3Day, band3Tw, uDusk);
        vec3 bounce = mix(bounceDay, bounceTw, uDusk);
        vec3 band2  = mix(band2Day, band2Tw, uDusk);
        vec3 band1  = mix(band1Day, band1Tw, uDusk);

        // Painterly 3-band stepped transitions (crisp gouache cel borders, zero muddy plastic blur)
        float tDeep = smoothstep(0.20, 0.30, lit);
        float tMid  = smoothstep(0.41, 0.49, lit);
        float tRim  = smoothstep(0.69, 0.77, lit);

        // Subtle warm bounce glow right along the shadow-to-lit terminator
        float terminator = smoothstep(0.32, 0.44, lit) * (1.0 - smoothstep(0.46, 0.58, lit));

        vec3 col = mix(deepSh, band3, tDeep);
        col = mix(col, bounce, terminator * 0.58);
        col = mix(col, band2, tMid);
        col = mix(col, band1, tRim);

        // Crisp Shinkai silver-lining rim highlight on sunlit cauliflower crests
        float fres = pow(1.0 - max(dot(lobeN, viewDir), 0.0), 2.3);
        float silverMask = fres * smoothstep(0.46, 0.82, lit) * (0.52 + 0.48 * vMeta.w);
        col += band1 * silverMask * 0.55;

        // Soft cloud-base atmospheric fade melting seamlessly into the anime horizon sky
        float relY = (vLocalY - vMeta.y) / max(vMeta.z, 0.5);
        float baseHorizon = smoothstep(-0.04, 0.28, relY + (brush - 0.5) * 0.07);
        vec3 skyMist = mix(vec3(0.74, 0.92, 1.12), vec3(0.115, 0.035, 0.11), uDusk);
        col = mix(skyMist, col, smoothstep(-0.02, 0.34, relY));

        float alpha = smoothstep(-0.06, 0.19, relY + (brush - 0.5) * 0.06) * mix(0.92, 1.0, baseHorizon);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  const mesh = new T.InstancedMesh(geo, mat, n)
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()
  for (let i = 0; i < n; i++) {
    const l = lobes[i]
    q.setFromEuler(e.set(l.rotX, l.rotY, l.rotZ))
    mesh.setMatrixAt(i, m.compose(p.set(l.x, l.y, l.z), q, s.set(l.sx, l.sy, l.sz)))
  }
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  group.add(mesh)

  return { mesh, uniforms }
}

/** Lush 5-lobe sculpted Ghibli Sakura & Summer Emerald Canopy Groves curated by campus zone. */
function buildGhibliGroves(group: T.Group, k: Kit, plants: Plant[], depth: T.MeshDepthMaterial) {
  const nt = plants.filter((v) => v.tree).length
  const ns = plants.length - nt
  const crownCount = nt * 5 + ns * 2

  const tGeo = new T.CylinderGeometry(0.015, 0.03, 1, 7)
  const cGeo = createGhibliCanopyGeometry()

  const tInfo = new Float32Array(nt * 4)
  const cInfo = new Float32Array(crownCount * 4)
  for (let i = 0; i < nt; i++) {
    tInfo[i * 4] = -1
    tInfo[i * 4 + 2] = 6
  }
  for (let i = 0; i < crownCount; i++) {
    cInfo[i * 4] = -1
    cInfo[i * 4 + 2] = 6
  }
  tGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(tInfo, 4))
  cGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(cInfo, 4))

  const trunks = new T.InstancedMesh(tGeo, k.instanceMaterial, nt)
  const crowns = new T.InstancedMesh(cGeo, k.instanceMaterial, crownCount)
  trunks.customDepthMaterial = crowns.customDepthMaterial = depth
  trunks.castShadow = crowns.castShadow = true
  trunks.receiveShadow = crowns.receiveShadow = true

  // Curated botanical triplets: [shadedBelly, midBody, sunlitTop]
  const sakuraPalettes: [string, string, string][] = [
    ['#FF9EBC', '#FFC4D8', '#FFE8F0'],
    ['#F48FB2', '#FFB8D0', '#FFE4EE'],
    ['#FF9EBC', '#FFCCE0', '#FFF0F5'],
  ]
  const emeraldPalettes: [string, string, string][] = [
    ['#38A64E', '#5EC854', '#8ED95B'],
    ['#2E9849', '#52BE52', '#82D45A'],
    ['#3CA84B', '#66CC54', '#98DF60'],
  ]

  // Curated campus botanical zoning:
  //  - Lush blooming Sakura avenues around Yan Lake, Water Library, West Historic Core,
  //    Dongfeng Canal West promenade, and a delicate blossom pocket beside Lingnan Pavilion.
  //  - Vibrant Ghibli Emerald & sunlit chartreuse Camphor groves across East Campus & South Athletics.
  const isSakuraTree = (pl: Plant) => {
    const dLake = Math.hypot(pl.x - 590, pl.z - 935)
    const dLingnan = Math.hypot(pl.x - 1306, pl.z - 589)
    const westHistoric = pl.x < 945 && pl.z < 1155
    const hVal = hash(pl.i * 19.3 + pl.x * 0.17)
    if (dLake < 250) return hVal < 0.88
    if (westHistoric) return hVal < 0.78
    if (dLingnan < 145) return hVal < 0.64
    // Occasional sunlit sakura accent trees weaving through East Campus camphor groves
    return hVal < 0.14
  }

  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()

  let ti = 0
  let ci = 0
  for (const pl of plants) {
    const h = pl.r * 2.42
    const r = pl.r / 115
    const sakura = isSakuraTree(pl)
    const pal = sakura
      ? sakuraPalettes[pl.i % sakuraPalettes.length]
      : emeraldPalettes[pl.i % emeraldPalettes.length]
    const baseAngle = hash(pl.i * 7.13) * Math.PI * 2

    if (pl.tree) {
      // Tapered warm bark trunk with gentle organic Ghibli lean
      const leanX = (hash(pl.i * 4.3) - 0.5) * 0.12
      const leanZ = (hash(pl.i * 8.9) - 0.5) * 0.12
      p.copy(V([pl.x, 1.4 + h * 0.36, pl.z]))
      q.setFromEuler(e.set(leanX, baseAngle, leanZ))
      trunks.setMatrixAt(ti, m.compose(p, q, s.set(1.0 + r * 2.2, (h * 0.74) / 115, 1.0 + r * 2.2)))
      trunks.setColorAt(ti++, color(sakura ? '#5C3B31' : '#4E3727'))

      // 5-lobe 1.6× fuller asymmetric Ghibli cloud-canopy cluster:
      //  [0] Wide shaded-belly core grounding the crown
      //  [1..3] 3 lush asymmetric mid-shoulder billowing puffs around the trunk
      //  [4] Sunlit upper crown cap shifted gently toward sun (-X, +Y, +Z)
      const lobes: [number, number, number, number, number, number][] = [
        // [ox, hy, oz, scaleXZ, scaleY, paletteIdx]
        [0, 0.72, 0, 2.28, 1.56, 0],
        [Math.cos(baseAngle) * r * 0.68, 0.8, Math.sin(baseAngle) * r * 0.68, 1.72, 1.38, 1],
        [Math.cos(baseAngle + 2.15) * r * 0.64, 0.85, Math.sin(baseAngle + 2.15) * r * 0.64, 1.64, 1.32, 1],
        [Math.cos(baseAngle + 4.25) * r * 0.6, 0.76, Math.sin(baseAngle + 4.25) * r * 0.6, 1.54, 1.24, 0],
        [-r * 0.24, 1.04, r * 0.26, 1.66, 1.28, 2],
      ]
      for (let li = 0; li < lobes.length; li++) {
        const [ox, hy, oz, sxz, sy, toneIdx] = lobes[li]
        p.copy(V([pl.x, 2.0 + h * hy, pl.z]))
        p.x += ox
        p.z += oz
        q.setFromEuler(e.set((hash(ci * 2.7) - 0.5) * 0.22, baseAngle + li * 1.25, (hash(ci * 5.3) - 0.5) * 0.22))
        crowns.setMatrixAt(ci, m.compose(p, q, s.set(sxz * r, sy * r, sxz * r)))
        crowns.setColorAt(ci++, color(pal[toneIdx]))
      }
    } else {
      // Lush 2-lobe sculpted Ghibli shrub mound (shaded base + sunlit top tuft)
      p.copy(V([pl.x, 1.85 + pl.r * 0.48, pl.z]))
      q.setFromEuler(e.set(0, baseAngle, 0))
      crowns.setMatrixAt(ci, m.compose(p, q, s.set(2.15 * r, 1.48 * r, 2.02 * r)))
      crowns.setColorAt(ci++, color(pal[0]))

      p.copy(V([pl.x, 2.15 + pl.r * 0.82, pl.z]))
      p.x += Math.cos(baseAngle) * r * 0.28 - r * 0.1
      p.z += Math.sin(baseAngle) * r * 0.28 + r * 0.1
      q.setFromEuler(e.set(0, baseAngle + 1.1, 0))
      crowns.setMatrixAt(ci, m.compose(p, q, s.set(1.42 * r, 1.1 * r, 1.38 * r)))
      crowns.setColorAt(ci++, color(pal[2]))
    }
  }

  group.add(trunks, crowns)
}

/** Animated 4-point Shinkai diamond-cross starlight water sparkles across Yan Lake & Dongfeng Canal. */
function buildWaterSparkles(group: T.Group) {
  const bridgeCheckers = bridges.map((b) => lineClearance(b.pts, false))
  const nearBridge = (x: number, z: number) => bridgeCheckers.some((check) => check(x, z, 9.5))

  const pts: { x: number; y: number; z: number; phase: number; speed: number; scale: number }[] = []
  let seed = 777
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Sample ~38 sparkling glints inside Yan Lake (excluding Ruxu Island!)
  const lakeXs = survey.lake.map((p) => p[0])
  const lakeZs = survey.lake.map((p) => p[1])
  const lMinX = Math.min(...lakeXs),
    lMaxX = Math.max(...lakeXs)
  const lMinZ = Math.min(...lakeZs),
    lMaxZ = Math.max(...lakeZs)
  for (let tries = 0; tries < 2400 && pts.length < 38; tries++) {
    const sx = lMinX + rnd() * (lMaxX - lMinX)
    const sz = lMinZ + rnd() * (lMaxZ - lMinZ)
    if (!insidePolygon(sx, sz, survey.lake) || insidePolygon(sx, sz, survey.island)) continue
    const w = V([sx, 3.25, sz])
    if (pts.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 0.14)) continue
    pts.push({
      x: w.x,
      y: w.y,
      z: w.z,
      phase: rnd() * Math.PI * 2,
      speed: 2.1 + rnd() * 2.2,
      scale: 0.72 + rnd() * 0.85,
    })
  }

  // Sample ~38 sparkling glints along open water of Dongfeng Canal (skipping bridges)
  const cXs = survey.canal.map((p) => p[0])
  const cZs = survey.canal.map((p) => p[1])
  const cMinX = Math.min(...cXs),
    cMaxX = Math.max(...cXs)
  const cMinZ = Math.min(...cZs),
    cMaxZ = Math.max(...cZs)
  for (let tries = 0; tries < 3600 && pts.length < 76; tries++) {
    const sx = cMinX + rnd() * (cMaxX - cMinX)
    const sz = cMinZ + rnd() * (cMaxZ - cMinZ)
    if (!insidePolygon(sx, sz, survey.canal) || nearBridge(sx, sz)) continue
    const w = V([sx, 3.05, sz])
    if (pts.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 0.16)) continue
    pts.push({
      x: w.x,
      y: w.y,
      z: w.z,
      phase: rnd() * Math.PI * 2,
      speed: 1.9 + rnd() * 2.4,
      scale: 0.68 + rnd() * 0.82,
    })
  }

  const geo = createStarSparkleGeometry()
  const meta = new Float32Array(pts.length * 4)
  for (let i = 0; i < pts.length; i++) {
    meta[i * 4] = pts[i].phase
    meta[i * 4 + 1] = pts[i].speed
    meta[i * 4 + 2] = pts[i].scale
    meta[i * 4 + 3] = hash(i * 11.7)
  }
  geo.setAttribute('aSparkle', new T.InstancedBufferAttribute(meta, 4))

  const uniforms = {
    uTime: { value: 0 },
    uDusk: { value: 0 },
  }

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      attribute vec4 aSparkle;
      varying float vPulse;
      varying float vCore;
      void main() {
        float phase = aSparkle.x;
        float speed = aSparkle.y;
        float baseS = aSparkle.z;
        // Crisp jewel-like Shinkai star twinkle pulse
        float wave = 0.5 + 0.5 * sin(uTime * speed + phase);
        float flash = pow(wave, 3.2);
        float twinkle = 0.22 + 1.18 * flash;
        vPulse = twinkle;

        // Subtle starlight rotation around vertical axis
        float a = sin(uTime * 0.8 + phase) * 0.28 + aSparkle.w * 1.57;
        float cs = cos(a), sn = sin(a);
        vec3 pos = position * (baseS * (0.45 + 0.85 * flash));
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
        vCore = 1.0 - smoothstep(0.0, 0.085, length(position));

        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk;
      varying float vPulse;
      varying float vCore;
      void main() {
        vec3 dayCore = vec3(1.55, 1.65, 1.75);
        vec3 dayHalo = vec3(0.55, 0.92, 1.25);
        vec3 duskCore = vec3(1.75, 1.45, 0.95);
        vec3 duskHalo = vec3(1.25, 0.52, 0.36);

        vec3 core = mix(dayCore, duskCore, uDusk);
        vec3 halo = mix(dayHalo, duskHalo, uDusk);
        vec3 col = mix(halo, core, smoothstep(0.15, 0.85, vCore));
        float alpha = clamp(vPulse * (0.42 + 0.58 * vCore), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  const mesh = new T.InstancedMesh(geo, mat, pts.length)
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const p = new T.Vector3()
  const s = new T.Vector3(1, 1, 1)
  for (let i = 0; i < pts.length; i++) {
    mesh.setMatrixAt(i, m.compose(p.set(pts[i].x, pts[i].y, pts[i].z), q.identity(), s))
  }
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.renderOrder = 4
  group.add(mesh)

  return { uniforms }
}

/** 5 graceful wide diagonal shader-faded crepuscular Tyndall sunbeam shafts across Museum, Yan Lake & Campus. */
function buildCrepuscularSunbeams(group: T.Group) {
  // Exact physical sun vector from summit-scene.ts (-5, 12, 7), slanting cleanly upper-left → lower-right!
  const sunAxis = new T.Vector3(-0.34, 0.81, 0.47).normalize()
  const alignQ = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), sunAxis)

  // 5 graceful sun shafts: [targetX, targetY, targetZ, width, length, seed]
  const beams: [number, number, number, number, number, number][] = [
    [-2.05, 0.25, -3.15, 1.42, 4.9, 0.4], // Natural Museum hero shaft
    [-3.18, 0.06, 0.72, 1.38, 4.7, 1.7], // Yan Lake & Water Library shaft
    [-0.55, 0.1, -1.15, 1.12, 4.6, 3.1], // Dongfeng Canal sunlit shaft
    [2.35, 0.18, -2.05, 1.24, 4.7, 4.6], // Lingnan Pavilion & East Ring Lawn shaft
    [3.78, 0.24, -0.92, 1.18, 4.6, 5.9], // East Campus Library shaft
  ]

  const parts: T.BufferGeometry[] = []
  const m = new T.Matrix4()
  const rotY = new T.Quaternion()
  const q = new T.Quaternion()
  const centerPos = new T.Vector3()
  const one = new T.Vector3(1, 1, 1)

  for (const [tx, ty, tz, width, length, seed] of beams) {
    // Tapered crossed dual-ribbon planes (60° cross) so beams read volumetrically from hero AND orbit views
    centerPos.set(tx, ty, tz).addScaledVector(sunAxis, length * 0.46)
    for (const yaw of [-0.52, 0.58]) {
      const plane = new T.PlaneGeometry(width, length, 1, 1)
      // Taper gently wider toward bottom ground splash like real crepuscular rays
      const pos = plane.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i)
        const widen = y < 0 ? 1.22 : 0.76
        pos.setX(i, pos.getX(i) * widen)
      }
      rotY.setFromAxisAngle(new T.Vector3(0, 1, 0), yaw)
      q.copy(alignQ).multiply(rotY)
      plane.applyMatrix4(m.compose(centerPos, q, one))

      const seedArr = new Float32Array(pos.count).fill(seed)
      plane.setAttribute('aSeed', new T.BufferAttribute(seedArr, 1))
      parts.push(plane)
    }
  }

  const merged = mergeGeometries(parts, false)!
  for (const g of parts) g.dispose()

  const uniforms = {
    uTime: { value: 0 },
    uDusk: { value: 0 },
  }

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.NormalBlending,
    vertexShader: `
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vNormalView;
      void main() {
        // Ultra-smooth gaussian-like edge fades — ZERO hard rectangular edges!
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float sideFade = pow(1.0 - smoothstep(0.0, 1.0, xDist), 1.85);
        float vertFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        // Grazing-angle fade prevents thin edge-on ribbon lines during 360° camera orbits
        float viewSoft = smoothstep(0.08, 0.52, abs(vNormalView.z));

        // Delicate animated Shinkai sun-ray striations
        float ray1 = 0.78 + 0.22 * sin(vUv.x * 16.0 + vSeed * 2.1 + uTime * 0.35);
        float ray2 = 0.86 + 0.14 * cos(vUv.x * 27.0 - vUv.y * 2.5 - uTime * 0.24 + vSeed);
        float breathe = 0.90 + 0.10 * sin(uTime * 0.55 + vSeed * 1.7);

        // Day: warm sunlit gold (#FFF0BD) → Twilight: blazing sunset coral (#FF9362)
        vec3 dayGold = vec3(1.38, 1.18, 0.68);
        vec3 duskCoral = vec3(1.48, 0.44, 0.22);
        vec3 coreLift = mix(vec3(1.55, 1.45, 1.05), vec3(1.65, 0.78, 0.42), uDusk);

        vec3 col = mix(mix(dayGold, duskCoral, uDusk), coreLift, sideFade * 0.42);
        float strength = mix(0.24, 0.31, uDusk);
        float alpha = sideFade * vertFade * viewSoft * ray1 * ray2 * breathe * strength;
        if (alpha < 0.004) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  const mesh = new T.Mesh(merged, mat)
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.renderOrder = 3
  group.add(mesh)

  return { uniforms }
}

/** Graceful flock of 9 stylized white anime seabirds/swallows banking & gliding in wide sky arcs. */
function buildAnimeSkyBirds(group: T.Group) {
  const birdCount = 9
  const geo = createAnimeBirdGeometry()
  const seeds = new Float32Array(birdCount * 4)

  // Two cohesive soaring flocks: 5 over West/Museum/Yan Lake + 4 gliding over East Campus/Ring Lawn
  interface BirdOrbit {
    cx: number
    cy: number
    cz: number
    rx: number
    rz: number
    speed: number
    phase: number
    bobAmp: number
    scale: number
    dir: number
  }
  const orbits: BirdOrbit[] = [
    // Lead V-flock (5 birds) sweeping cleanly across central-west sky
    { cx: -0.7, cy: 2.38, cz: -1.4, rx: 3.15, rz: 2.05, speed: 0.21, phase: 0.35, bobAmp: 0.2, scale: 1.42, dir: 1 },
    { cx: -0.5, cy: 2.46, cz: -1.58, rx: 3.32, rz: 2.18, speed: 0.21, phase: 0.22, bobAmp: 0.2, scale: 1.28, dir: 1 },
    { cx: -0.92, cy: 2.31, cz: -1.24, rx: 2.94, rz: 1.92, speed: 0.21, phase: 0.19, bobAmp: 0.22, scale: 1.32, dir: 1 },
    { cx: -0.34, cy: 2.53, cz: -1.72, rx: 3.48, rz: 2.32, speed: 0.21, phase: 0.08, bobAmp: 0.18, scale: 1.2, dir: 1 },
    { cx: -1.12, cy: 2.24, cz: -1.08, rx: 2.75, rz: 1.78, speed: 0.21, phase: 0.04, bobAmp: 0.21, scale: 1.22, dir: 1 },
    // High East flock (4 birds) circling smoothly over Lingnan Pavilion & East Library toward the clouds
    { cx: 2.65, cy: 2.68, cz: -2.25, rx: 2.75, rz: 1.95, speed: 0.185, phase: 2.45, bobAmp: 0.22, scale: 1.36, dir: -1 },
    { cx: 2.86, cy: 2.76, cz: -2.42, rx: 2.92, rz: 2.08, speed: 0.185, phase: 2.31, bobAmp: 0.2, scale: 1.24, dir: -1 },
    { cx: 2.44, cy: 2.6, cz: -2.08, rx: 2.55, rz: 1.8, speed: 0.185, phase: 2.27, bobAmp: 0.21, scale: 1.26, dir: -1 },
    { cx: 2.98, cy: 2.84, cz: -2.55, rx: 3.1, rz: 2.2, speed: 0.185, phase: 2.15, bobAmp: 0.19, scale: 1.16, dir: -1 },
  ]

  for (let i = 0; i < birdCount; i++) {
    seeds[i * 4] = i * 1.47 + 0.5 // flap phase
    seeds[i * 4 + 1] = 6.2 + hash(i * 9.3) * 1.6 // flap speed
    seeds[i * 4 + 2] = 0.26 + hash(i * 4.7) * 0.14 // glide cadence
    seeds[i * 4 + 3] = hash(i * 15.1)
  }
  geo.setAttribute('aBirdSeed', new T.InstancedBufferAttribute(seeds, 4))

  const uniforms = {
    uTime: { value: 0 },
    uDusk: { value: 0 },
  }

  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime;
      attribute vec2 aWing;
      attribute vec4 aBirdSeed;
      varying vec3 vWorldNormal;
      varying float vWingSpan;
      void main() {
        vec3 pos = position;
        float signW = aWing.x;
        float span = aWing.y;
        vWingSpan = span;

        // Graceful seabird/swallow rhythm: periodic soaring glides + curved articulated wingbeats
        float glide = 0.34 + 0.66 * smoothstep(-0.25, 0.55, sin(uTime * aBirdSeed.z * 2.5 + aBirdSeed.x));
        float flapPhase = uTime * aBirdSeed.y + aBirdSeed.x - span * 0.85;
        float beat = sin(flapPhase) * glide;
        float lift = (beat * 0.085 + 0.024) * pow(span, 1.25);
        pos.y += lift;
        pos.x -= signW * abs(beat) * 0.022 * span * span;

        vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uDusk;
      varying vec3 vWorldNormal;
      varying float vWingSpan;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 sunDir = normalize(mix(vec3(-0.34, 0.81, 0.47), vec3(-0.62, 0.44, 0.65), uDusk));
        float lit = smoothstep(-0.15, 0.45, dot(N, sunDir));

        // Pure crisp white sunlit wings with soft sky-blue/twilight-lavender underwing cel shade
        vec3 topDay = vec3(1.45, 1.48, 1.54);
        vec3 subDay = vec3(0.54, 0.72, 0.96);
        vec3 topTw  = vec3(1.52, 1.06, 0.76);
        vec3 subTw  = vec3(0.42, 0.22, 0.38);

        vec3 col = mix(mix(subDay, subTw, uDusk), mix(topDay, topTw, uDusk), lit);
        // Subtle crisp dark-indigo wingtip accent like classic Studio Ghibli animation cels
        col = mix(col, mix(vec3(0.28, 0.34, 0.54), vec3(0.24, 0.14, 0.28), uDusk), smoothstep(0.84, 1.0, vWingSpan) * 0.22);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  const mesh = new T.InstancedMesh(geo, mat, birdCount)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.frustumCulled = false
  group.add(mesh)

  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const qBank = new T.Quaternion()
  const p = new T.Vector3()
  const s = new T.Vector3()
  const forward = new T.Vector3()
  const localZ = new T.Vector3(0, 0, 1)

  function updateBirds(time: number, dusk: number) {
    uniforms.uTime.value = time
    uniforms.uDusk.value = dusk
    for (let i = 0; i < birdCount; i++) {
      const o = orbits[i]
      const ang = o.phase + time * o.speed * o.dir
      const x = o.cx + Math.cos(ang) * o.rx
      const z = o.cz + Math.sin(ang) * o.rz
      const y = o.cy + Math.sin(ang * 2.0 + i * 0.6) * o.bobAmp

      const vx = -Math.sin(ang) * o.rx * o.speed * o.dir
      const vz = Math.cos(ang) * o.rz * o.speed * o.dir
      const vy = Math.cos(ang * 2.0 + i * 0.6) * o.bobAmp * 2.0 * o.speed * o.dir
      forward.set(vx, vy, vz).normalize()

      q.setFromUnitVectors(localZ, forward)
      // Natural inward banking tilt along elliptical turn
      qBank.setFromAxisAngle(localZ, o.dir * 0.34)
      q.multiply(qBank)

      mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q, s.setScalar(o.scale)))
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  // Initialize starting pose immediately so first frame renders birds cleanly
  updateBirds(0, 0)
  return { updateBirds }
}

/** Lush overhanging Ghibli emerald grass-tuft perimeter trim & bright wildflower clusters. */
function buildPerimeterMeadowTrim(group: T.Group, k: Kit, depth: T.MeshDepthMaterial) {
  const perim = survey.perimeter
  const nearGate = (x: number, z: number) =>
    gates.some((g) => Math.hypot(x - g.point[0], z - g.point[1]) < g.width * 0.62 + 12)

  interface TrimSpot {
    x: number
    z: number
    outAngle: number
    scale: number
    idx: number
  }
  const grassSpots: TrimSpot[] = []
  const flowerSpots: TrimSpot[] = []

  // Walk the surveyed campus perimeter and place tightly rhythmic overhanging grass tufts
  let acc = 0
  let idx = 0
  const stepPx = 15.5 // ~0.135 world units between tufts for continuous lush Ghibli overhang
  for (let i = 0; i < perim.length; i++) {
    const a = perim[i]
    const b = perim[(i + 1) % perim.length]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const segLen = Math.hypot(dx, dz)
    if (segLen < 0.5) continue
    // Determine outward normal for this perimeter edge using insidePolygon test
    let nx = dz / segLen
    let nz = -dx / segLen
    const mx = (a[0] + b[0]) * 0.5
    const mz = (a[1] + b[1]) * 0.5
    if (insidePolygon(mx + nx * 4, mz + nz * 4, perim)) {
      nx = -nx
      nz = -nz
    }
    const outAngle = Math.atan2(nx, nz)

    let dist = acc
    while (dist < segLen) {
      const t = dist / segLen
      const sx = a[0] + dx * t + nx * 1.4
      const sz = a[1] + dz * t + nz * 1.4
      if (!nearGate(sx, sz)) {
        const sc = 0.85 + hash(idx * 5.7) * 0.68
        grassSpots.push({ x: sx, z: sz, outAngle, scale: sc, idx })
        if (hash(idx * 13.1) > 0.54) {
          flowerSpots.push({
            x: sx - nx * (2.5 + hash(idx * 7.3) * 4.5),
            z: sz - nz * (2.5 + hash(idx * 7.3) * 4.5),
            outAngle: outAngle + (hash(idx * 3.9) - 0.5) * 1.2,
            scale: 0.9 + hash(idx * 11.3) * 0.65,
            idx,
          })
        }
        idx++
      }
      dist += stepPx
    }
    acc = dist - segLen
  }

  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()

  // 1. Overhanging Ghibli Emerald Grass-Tuft Rim Trim
  const grassGeo = createGrassTuftGeometry()
  const gInfo = new Float32Array(grassSpots.length * 4)
  for (let i = 0; i < grassSpots.length; i++) {
    gInfo[i * 4] = -1
    gInfo[i * 4 + 2] = 6
  }
  grassGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(gInfo, 4))
  const grassMesh = new T.InstancedMesh(grassGeo, k.instanceMaterial, grassSpots.length)
  grassMesh.customDepthMaterial = depth
  grassMesh.castShadow = true
  grassMesh.receiveShadow = true

  const grassTones = ['#39A84F', '#54C452', '#7AD456', '#2F9246', '#8EDE5E']
  for (let i = 0; i < grassSpots.length; i++) {
    const sp = grassSpots[i]
    p.copy(V([sp.x, 0.95, sp.z]))
    q.setFromEuler(e.set(0.16, sp.outAngle + (hash(i * 4.1) - 0.5) * 0.45, (hash(i * 8.3) - 0.5) * 0.16))
    grassMesh.setMatrixAt(i, m.compose(p, q, s.set(sp.scale * 1.28, sp.scale * 1.15, sp.scale * 1.28)))
    grassMesh.setColorAt(i, color(grassTones[i % grassTones.length]))
  }
  group.add(grassMesh)

  // 2. Bright Ghibli Wildflower Clusters tucked inside the meadow trim
  if (flowerSpots.length) {
    const flowerGeo = createWildflowerClusterGeometry()
    const fInfo = new Float32Array(flowerSpots.length * 4)
    for (let i = 0; i < flowerSpots.length; i++) {
      fInfo[i * 4] = -1
      fInfo[i * 4 + 2] = 6
    }
    flowerGeo.setAttribute('aInfo', new T.InstancedBufferAttribute(fInfo, 4))
    const flowerMesh = new T.InstancedMesh(flowerGeo, k.instanceMaterial, flowerSpots.length)
    flowerMesh.customDepthMaterial = depth
    flowerMesh.receiveShadow = true

    const flowerTones = ['#FFE45E', '#FFFDF4', '#FFA4C4', '#86CEFF', '#FF9B76', '#FFEC85']
    for (let i = 0; i < flowerSpots.length; i++) {
      const sp = flowerSpots[i]
      p.copy(V([sp.x, 1.35, sp.z]))
      q.setFromEuler(e.set(0, sp.outAngle, 0))
      flowerMesh.setMatrixAt(i, m.compose(p, q, s.setScalar(sp.scale * 1.15)))
      flowerMesh.setColorAt(i, color(flowerTones[i % flowerTones.length]))
    }
    group.add(flowerMesh)
  }
}

export function buildAnimeWorld(k: Kit, plants: Plant[], depth: T.MeshDepthMaterial): WorldHandle {
  const group = new T.Group()
  group.name = 'anime-world'

  // 1. Crisp Studio Anime Deep-Indigo Hand-Inked Architectural Outlines
  group.add(buildArchOutlines(k, '#19183B', 0.88, 20))

  // 2. Lush Sculpted Ghibli Sakura & Summer Camphor Canopy Groves
  buildGhibliGroves(group, k, plants, depth)

  // 3. Overhanging Ghibli Emerald Grass-Tuft Perimeter Trim & Bright Wildflower Clusters
  buildPerimeterMeadowTrim(group, k, depth)

  // 4. Painterly 3-Band Cel-Shaded Makoto Shinkai Cumulonimbus Cloud Castles
  const clouds = buildShinkaiClouds(group)

  // 5. Animated 4-Point Shinkai Starlight Water Sparkles (Yan Lake & Dongfeng Canal)
  const sparkles = buildWaterSparkles(group)

  // 6. Graceful Wide Diagonal Shader-Faded Crepuscular Sunbeams
  const sunbeams = buildCrepuscularSunbeams(group)

  // 7. Flock of 9 Stylized White Anime Seabirds Banking Across the Campus Sky
  const birds = buildAnimeSkyBirds(group)

  return {
    group,
    update(time: number, dusk = 0) {
      clouds.uniforms.uTime.value = time
      clouds.uniforms.uDusk.value = dusk
      // Subtle monumental drift so the cloud castles feel alive in the summer sky
      clouds.mesh.position.x = Math.sin(time * 0.05) * 0.16
      clouds.mesh.position.y = Math.sin(time * 0.075) * 0.035

      sparkles.uniforms.uTime.value = time
      sparkles.uniforms.uDusk.value = dusk

      sunbeams.uniforms.uTime.value = time
      sunbeams.uniforms.uDusk.value = dusk

      birds.updateBirds(time, dusk)
    },
    textures: [],
  }
}

// Museum-Grade Luxury Crystal Snow Globe World for CDUT (owned by snow-sculptor).
import * as T from 'three'
import { batchStatic } from './cdut-world-batch'
import { survey, center, type Ring } from './cdut-layout'
import { insidePolygon, distanceToLine } from './cdut-clearance'
import { V, color, hash, type Kit } from './cdut-zone-kit'
import type { WorldHandle } from './cdut-world-shared'
import type { SurfaceSampler } from './cdut-surface-sampler'
import type { Plant } from './cdut-planting'

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Procedural hand-rubbed dark mahogany/walnut grain texture for the turned pedestal. */
function makeWalnutTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#4E2D1B')
  grad.addColorStop(0.28, '#3D2113')
  grad.addColorStop(0.58, '#55321E')
  grad.addColorStop(0.84, '#361C10')
  grad.addColorStop(1, '#29140B')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 256)

  // Seamless organic wood grain streaks
  for (let i = 0; i < 150; i++) {
    const y0 = hash(i * 3.17) * 256
    const amp = 2 + hash(i * 7.31) * 7
    const freq = (1 + Math.floor(hash(i * 11.43) * 3)) * ((Math.PI * 2) / 512)
    const phase = hash(i * 19.1) * Math.PI * 2
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 8) {
      const y = y0 + Math.sin(x * freq + phase) * amp
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(116, 72, 42, 0.16)' : 'rgba(26, 12, 6, 0.22)'
    ctx.lineWidth = 0.8 + hash(i * 5.9) * 2.1
    ctx.stroke()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.ClampToEdgeWrapping
  tex.repeat.set(7, 1)
  tex.anisotropy = 4
  return tex
}

/** Procedural fine brushed antique-brass texture so trim rings gleam warmly without HDRI. */
function makeBrushedBrassTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 64)
  g.addColorStop(0, '#B88934')
  g.addColorStop(0.32, '#F3DA92')
  g.addColorStop(0.55, '#D7AB53')
  g.addColorStop(0.82, '#E9C978')
  g.addColorStop(1, '#A4782B')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 90; i++) {
    const y = hash(i * 9.13) * 64
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 208, 0.18)' : 'rgba(92, 62, 16, 0.16)'
    ctx.fillRect(0, y, 256, 1)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.ClampToEdgeWrapping
  tex.repeat.set(12, 1)
  tex.anisotropy = 4
  return tex
}

/** High-resolution engraved antique-brass cartouche plaque texture. */
function makeEngravedPlaqueTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const ctx = c.getContext('2d')!

  // Brushed antique brass outer border
  const rim = ctx.createLinearGradient(0, 0, 1024, 256)
  rim.addColorStop(0, '#CFA049')
  rim.addColorStop(0.35, '#F5DD96')
  rim.addColorStop(0.68, '#D2A34C')
  rim.addColorStop(1, '#F0D284')
  ctx.fillStyle = rim
  ctx.fillRect(0, 0, 1024, 256)

  // Deep hand-rubbed bronze-walnut recessed face
  const face = ctx.createRadialGradient(512, 118, 40, 512, 128, 540)
  face.addColorStop(0, '#3B2314')
  face.addColorStop(0.65, '#2A180E')
  face.addColorStop(1, '#1E1109')
  ctx.fillStyle = face
  ctx.fillRect(14, 14, 996, 228)

  // Double engraved antique-gold filigree frame
  ctx.strokeStyle = '#E8C572'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, 976, 208)
  ctx.strokeStyle = 'rgba(245, 221, 150, 0.55)'
  ctx.lineWidth = 1.6
  ctx.strokeRect(34, 34, 956, 188)

  // Four ornamental corner brass rivets
  for (const [rx, ry] of [
    [52, 52],
    [972, 52],
    [52, 204],
    [972, 204],
  ]) {
    const rg = ctx.createRadialGradient(rx - 3, ry - 3, 1, rx, ry, 10)
    rg.addColorStop(0, '#FFF1C2')
    rg.addColorStop(0.55, '#D7A850')
    rg.addColorStop(1, '#6C4B18')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(rx, ry, 9, 0, Math.PI * 2)
    ctx.fill()
  }

  // Ornamental top & bottom hairline flourishes
  ctx.strokeStyle = 'rgba(236, 198, 112, 0.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(220, 152)
  ctx.lineTo(804, 152)
  ctx.stroke()

  // Engraved crisp Chinese title
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 72px "Noto Serif CJK SC", "Songti SC", Georgia, serif'
  ctx.fillStyle = 'rgba(10, 5, 2, 0.62)'
  ctx.fillText('成都理工大学 · 冬日初雪', 514, 101, 880)
  ctx.fillStyle = '#FCEBB8'
  ctx.fillText('成都理工大学 · 冬日初雪', 512, 98, 880)

  // Engraved refined English collector subtitle
  ctx.font = '600 28px "Cinzel", "Times New Roman", Georgia, serif'
  ctx.fillStyle = '#E3BD6B'
  ctx.fillText('FIRST SNOW CRYSTAL GLOBE  ·  EST. 1956', 512, 184, 860)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Sculpted scalloped 6-lobe drooping evergreen spruce bough tier geometry (y in [0, 1], base r ≈ 1). */
function makeSpruceBoughGeo(): T.BufferGeometry {
  const segs = 24
  const rings = 5
  const pos: number[] = []
  const idx: number[] = []
  for (let iy = 0; iy <= rings; iy++) {
    const t = iy / rings
    // Slightly concave pagoda droop silhouette with fuller belly
    const baseR = Math.pow(1 - t, 0.88)
    const yBase = t
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2
      const lobe = 0.5 + 0.5 * Math.cos(a * 6)
      const flare = (1 - t) * (0.17 * lobe - 0.04)
      const r = Math.max(0.004, baseR + flare)
      const droop = -0.11 * (1 - t) * (1 - t) * lobe
      pos.push(Math.cos(a) * r, yBase + droop, Math.sin(a) * r)
    }
  }
  const stride = segs + 1
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iy * stride + ix
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  // Close bottom skirt so low-angle orbit never sees hollow interior
  const botCenter = pos.length / 3
  pos.push(0, 0.06, 0)
  for (let ix = 0; ix < segs; ix++) {
    idx.push(botCenter, ix, ix + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted thick puffy overlapping white snow-mantle hood draping each spruce bough tier. */
function makeSnowMantleGeo(): T.BufferGeometry {
  const segs = 24
  const rings = 6
  const pos: number[] = []
  const idx: number[] = []
  for (let iy = 0; iy <= rings; iy++) {
    const t = iy / rings
    // Rounded puffy snow hood sitting thicker over the upper 78% of the pine tier
    const sinPuff = Math.sin(t * Math.PI)
    const baseR = Math.pow(1 - t, 0.78) * 0.96 + 0.09 * sinPuff
    const yBase = 0.20 + t * 0.86
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2
      const lobe = 0.5 + 0.5 * Math.cos(a * 6)
      const r = Math.max(0.005, baseR + (1 - t) * 0.16 * lobe)
      // Thick rounded pillow swell on upper lobes + curling snow edge at rim
      const droop = -0.14 * (1 - t) * (1 - t) * lobe + 0.055 * sinPuff * (0.6 + 0.4 * lobe)
      pos.push(Math.cos(a) * r, yBase + droop, Math.sin(a) * r)
    }
  }
  const stride = segs + 1
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iy * stride + ix
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted puffy 3D snow-blanket cushion dome seated cleanly over building roofs. */
function makeRoofSnowPillowGeo(): T.BufferGeometry {
  // Smooth organic snow dome curling gently under the base so sloped roofs show zero gap
  const geo = new T.SphereGeometry(1, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const r = Math.hypot(x, z)
    // Soft puffy pillow profile: slightly fuller shoulders, smooth rounded top
    const puffY = y >= 0 ? Math.pow(y, 0.78) * 1.0 : y * 0.48
    const organic = 1 + 0.045 * Math.sin(Math.atan2(z, x) * 3) * r
    p.setXYZ(i, x * organic, puffY - 0.08, z * organic)
  }
  geo.computeVertexNormals()
  return geo
}

/** Build a fitted ShapeGeometry in the XZ plane from survey polygon coordinates (+ optional holes). */
function makeSurveyWaterSheet(outer: Ring, holes: Ring[] = [], y: number): T.BufferGeometry {
  const shape = new T.Shape(outer.map(([x, z]) => new T.Vector2((x - 980) / 115, -(z - 840) / 115)))
  for (const h of holes) {
    shape.holes.push(new T.Path(h.map(([x, z]) => new T.Vector2((x - 980) / 115, -(z - 840) / 115))))
  }
  const geo = new T.ShapeGeometry(shape, 4)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  return geo
}

export function buildSnowWorld(
  _k: Kit,
  sampler: SurfaceSampler,
  plants: Plant[],
  depth: T.MeshDepthMaterial,
): WorldHandle {
  const group = new T.Group()
  group.name = 'snow-world'

  const textures: T.Texture[] = []
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const e = new T.Euler()
  const p = new T.Vector3()
  const s = new T.Vector3()
  const upVec = new T.Vector3(0, 1, 0)
  const tmpNorm = new T.Vector3()

  // Tightly proportioned crystal globe centered cleanly around the campus footprint
  const globeCX = 0.1
  const globeCZ = -0.1
  const globeR = 8.65
  const domeBaseY = -0.17
  const domeScaleY = 0.53

  // Campus perimeter converted once into world XZ for fast border terrain & forest placement
  const perWorld: [number, number][] = survey.perimeter.map(([x, z]) => [(x - 980) / 115, (z - 840) / 115])

  /** Analytic rolling snow-blanket elevation outside campus perimeter (smoothly dipping inside campus). */
  function snowHeight(wx: number, wz: number): number {
    const dx = wx - globeCX
    const dz = wz - globeCZ
    const r = Math.hypot(dx, dz)
    const inPer = insidePolygon(wx, wz, perWorld)
    const dEdge = distanceToLine(wx, wz, perWorld, true)

    if (inPer) {
      // Stay cleanly below campus ground (+0.0087) to prevent any z-fighting; meet seamlessly at border
      return -0.028 + 0.032 * smoothstep(0.24, 0.0, dEdge)
    }

    // Outside campus perimeter: softly bury cut strata plinth and rise into rolling alpine snowhills
    const edgeLift = smoothstep(0.0, 0.72, dEdge)
    const rimTaper = smoothstep(globeR - 0.16, globeR - 1.02, r)

    // Camera looks from SE (+X, +Z) toward NW (-X, -Z):
    // Build taller scenic alpine drifts on N / W / NW / NE backdrop, keep SE foreground gently low & open!
    const invR = 1 / Math.max(r, 0.01)
    const backFactor = smoothstep(-0.32, 0.72, (-dz * 0.68 - dx * 0.34) * invR)
    const baseBank = 0.075 + 0.29 * backFactor

    // Multi-frequency velvety wind-sculpted snow dunes
    const wave1 = Math.sin(wx * 0.58 + wz * 0.42) * Math.cos(wx * 0.34 - wz * 0.62)
    const wave2 = Math.sin(wx * 1.18 - wz * 0.94 + 1.1) * 0.45
    const wave3 = Math.cos(wx * 2.05 + wz * 1.85 - 0.6) * 0.18
    const dunes = (0.5 + 0.5 * (wave1 * 0.65 + wave2 + wave3)) * (0.08 + 0.14 * backFactor)

    const hill = (baseBank + dunes) * edgeLift * rimTaper
    // Smoothly curve outer snowfield rim down into the frosted crystal base collar (y ≈ -0.155)
    const rimSink = -0.16 * smoothstep(globeR - 0.86, globeR - 0.04, r)
    return 0.004 + hill + rimSink
  }

  // =========================================================================
  // 1. SCULPTED ROLLING SNOW-BLANKET TERRAIN (ZERO BARREN FLAT WHITE DISC!)
  // =========================================================================
  {
    const radSegs = 104
    const ringSegs = 32
    const maxR = globeR - 0.04
    const positions: number[] = []
    const colors: number[] = []
    const indices: number[] = []

    const snowCrest = color('#FFFFFF')
    const snowMid = color('#EFF6FE')
    const snowValley = color('#D2E4F7')
    const tmpCol = new T.Color()

    // Center vertex
    const cy = snowHeight(globeCX, globeCZ)
    positions.push(globeCX, cy, globeCZ)
    colors.push(snowMid.r, snowMid.g, snowMid.b)

    for (let ir = 1; ir <= ringSegs; ir++) {
      // Concentrate radial resolution in the sculpted border snowhills (r = 3.8..8.6)
      const u = ir / ringSegs
      const r = maxR * (0.28 * u + 0.72 * Math.pow(u, 0.74))
      for (let ia = 0; ia < radSegs; ia++) {
        const ang = (ia / radSegs) * Math.PI * 2
        const wx = globeCX + Math.cos(ang) * r
        const wz = globeCZ + Math.sin(ang) * r
        const wy = snowHeight(wx, wz)
        positions.push(wx, wy, wz)

        // Subtle sculptural albedo shading: cool glacier-blue in troughs & rim, bright diamond-white on sunlit crests
        const crestT = smoothstep(0.03, 0.34, wy)
        const rimCool = smoothstep(globeR - 1.15, globeR - 0.08, r) * 0.45
        tmpCol.copy(snowValley).lerp(snowMid, smoothstep(-0.04, 0.14, wy)).lerp(snowCrest, crestT * 0.85)
        tmpCol.lerp(snowValley, rimCool)
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b)
      }
    }

    // Inner fan triangles
    for (let ia = 0; ia < radSegs; ia++) {
      const next = (ia + 1) % radSegs
      indices.push(0, 1 + next, 1 + ia)
    }
    // Concentric snowfield ring quads
    for (let ir = 1; ir < ringSegs; ir++) {
      const rowA = 1 + (ir - 1) * radSegs
      const rowB = 1 + ir * radSegs
      for (let ia = 0; ia < radSegs; ia++) {
        const next = (ia + 1) % radSegs
        indices.push(rowA + ia, rowA + next, rowB + next, rowA + ia, rowB + next, rowB + ia)
      }
    }

    const terrainGeo = new T.BufferGeometry()
    terrainGeo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    terrainGeo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    terrainGeo.setIndex(indices)
    terrainGeo.computeVertexNormals()

    const terrainMat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.02,
    })
    const terrainMesh = new T.Mesh(terrainGeo, terrainMat)
    terrainMesh.receiveShadow = true
    group.add(terrainMesh)

    // Solid snowy under-dish backing concealed neatly inside the wooden pedestal bowl
    const backing = new T.Mesh(
      new T.CylinderGeometry(globeR - 0.06, globeR - 0.06, 0.16, 64),
      new T.MeshLambertMaterial({ color: color('#DCE9F7') }),
    )
    backing.position.set(globeCX, -0.25, globeCZ)
    group.add(backing)
  }

  // =========================================================================
  // 2. EXQUISITE LATHE-TURNED DARK-WALNUT & BRUSHED-GOLD PEDESTAL + PLAQUE
  // =========================================================================
  const walnutTex = makeWalnutTexture()
  const brassTex = makeBrushedBrassTexture()
  const plaqueTex = makeEngravedPlaqueTexture()
  textures.push(walnutTex, brassTex, plaqueTex)

  const walnutMat = new T.MeshPhysicalMaterial({
    map: walnutTex,
    color: color('#E8D4C2'),
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.64,
    clearcoatRoughness: 0.22,
  })
  const brassMat = new T.MeshStandardMaterial({
    map: brassTex,
    color: color('#F2D48A'),
    roughness: 0.25,
    metalness: 0.44,
    emissive: color('#4A320C'),
    emissiveIntensity: 0.18,
  })

  // Classic luxury ogee lathe-turned snow-globe wooden base profile (y = -1.04 .. -0.16)
  const pedestalPts: T.Vector2[] = [
    new T.Vector2(0.0, -1.04),
    new T.Vector2(globeR + 0.58, -1.04),
    new T.Vector2(globeR + 0.62, -1.00),
    new T.Vector2(globeR + 0.62, -0.93),
    new T.Vector2(globeR + 0.51, -0.88), // lower brass inlay groove
    new T.Vector2(globeR + 0.45, -0.80),
    new T.Vector2(globeR + 0.35, -0.72), // graceful ogee waist cove
    new T.Vector2(globeR + 0.42, -0.61),
    new T.Vector2(globeR + 0.45, -0.50), // stately convex belly (plaque seat)
    new T.Vector2(globeR + 0.37, -0.37),
    new T.Vector2(globeR + 0.24, -0.29), // refined upper cove neck
    new T.Vector2(globeR + 0.21, -0.22), // upper brass collar bezel seat
    new T.Vector2(globeR + 0.15, -0.16), // top walnut lip cradling crystal collar
    new T.Vector2(globeR + 0.02, -0.16),
    new T.Vector2(globeR - 0.06, -0.22),
  ]
  const pedestalGeo = new T.LatheGeometry(pedestalPts, 96)
  const pedestalMesh = new T.Mesh(pedestalGeo, walnutMat)
  pedestalMesh.position.set(globeCX, 0, globeCZ)
  pedestalMesh.receiveShadow = true
  pedestalMesh.castShadow = true
  pedestalMesh.customDepthMaterial = depth
  group.add(pedestalMesh)

  // Twin inlaid brushed antique-brass trim rings + delicate waist bead
  for (const [ringR, tubeR, y, ySquash] of [
    [globeR + 0.19, 0.056, -0.215, 0.86],
    [globeR + 0.36, 0.022, -0.725, 0.90],
    [globeR + 0.52, 0.055, -0.885, 0.86],
  ] as [number, number, number, number][]) {
    const ringGeo = new T.TorusGeometry(ringR, tubeR, 16, 96)
    ringGeo.rotateX(Math.PI / 2)
    ringGeo.scale(1, ySquash, 1)
    ringGeo.computeVertexNormals()
    const ringMesh = new T.Mesh(ringGeo, brassMat)
    ringMesh.position.set(globeCX, y, globeCZ)
    ringMesh.receiveShadow = true
    group.add(ringMesh)
  }

  // Crisp frosted-crystal base collar ring where crystal glass dome meets walnut pedestal
  const collarMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
    },
    vertexShader: `
      varying vec3 vViewN;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vViewN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      varying vec3 vViewN;
      varying vec3 vWorldPos;
      void main() {
        vec3 nV = normalize(vViewN);
        float ndv = clamp(abs(nV.z), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 1.85);
        float topLight = smoothstep(-0.2, 0.9, nV.y);
        // Fine sparkling frost crystal grains along the collar
        vec2 g = floor(vWorldPos.xz * 26.0);
        float rnd = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5453);
        float glint = pow(max(0.0, sin(uTime * 2.2 + rnd * 28.0)), 14.0) * step(0.84, rnd);
        vec3 dayCol = mix(vec3(0.82, 0.92, 0.99), vec3(1.0, 1.0, 1.0), 0.45 + 0.55 * max(rim, topLight));
        vec3 nightCol = mix(vec3(0.42, 0.66, 0.92), vec3(0.86, 0.95, 1.0), 0.35 + 0.65 * max(rim, topLight));
        vec3 col = mix(dayCol, nightCol, uDusk) + vec3(0.95, 0.99, 1.0) * glint * 0.65;
        float alpha = clamp(0.64 + 0.30 * rim + glint * 0.2, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  const collarGeo = new T.TorusGeometry(globeR + 0.02, 0.118, 18, 96)
  collarGeo.rotateX(Math.PI / 2)
  collarGeo.scale(1, 0.66, 1)
  collarGeo.computeVertexNormals()
  const collarMesh = new T.Mesh(collarGeo, collarMat)
  collarMesh.position.set(globeCX, -0.145, globeCZ)
  collarMesh.renderOrder = 6
  group.add(collarMesh)

  // Prominent engraved antique-brass plaque on SE-East curved face (clear to right & above Style Dock!)
  const plaqueAz = 1.50 // East of the Style Dock in the desktop overview
  const plaqueDist = globeR + 0.49
  const plaqueGroup = new T.Group()
  plaqueGroup.position.set(
    globeCX + Math.sin(plaqueAz) * plaqueDist,
    -0.54,
    globeCZ + Math.cos(plaqueAz) * plaqueDist,
  )
  plaqueGroup.rotation.order = 'YXZ'
  plaqueGroup.rotation.y = plaqueAz - 0.10
  plaqueGroup.rotation.x = -0.32 // tilted cleanly upward toward the SE camera for crisp legibility

  // Solid beveled walnut & brass mounting bezel cradling the plaque flush into the curved pedestal skirt
  const cradleBack = new T.Mesh(new T.BoxGeometry(3.62, 0.78, 0.36), walnutMat)
  cradleBack.position.set(0, 0, -0.16)
  const brassFrame = new T.Mesh(new T.BoxGeometry(3.54, 0.72, 0.12), brassMat)
  brassFrame.position.set(0, 0, -0.01)

  const plaqueFaceMat = new T.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.28,
    metalness: 0.32,
    emissiveMap: plaqueTex,
    emissive: color('#F6D88C'),
    emissiveIntensity: 0.16,
  })
  const plaqueFace = new T.Mesh(new T.BoxGeometry(3.42, 0.66, 0.05), [
    brassMat,
    brassMat,
    brassMat,
    brassMat,
    plaqueFaceMat,
    brassMat,
  ])
  plaqueFace.position.set(0, 0, 0.045)
  plaqueGroup.add(cradleBack, brassFrame, plaqueFace)
  group.add(plaqueGroup)

  // =========================================================================
  // 3. THICK PHYSICAL 3D SCULPTED ROOF SNOW-BLANKETS (VIA SURFACE SAMPLER)
  // =========================================================================
  interface RoofCap {
    x: number
    y: number
    z: number
    rx: number
    ry: number
    rz: number
    dx: number
    dz: number
    yaw: number
    tone: number
  }
  const roofCaps: RoofCap[] = []
  const yanPavPos = V([609, 0, 928])
  const roofStep = 0.165
  const coveredKeys = new Set<string>()
  const coverKey = (wx: number, wz: number) => `${Math.round(wx * 8)},${Math.round(wz * 8)}`

  const pushRoofPillow = (wx: number, wz: number, seed: number) => {
    // Keep clear of Yan Lake island where our bespoke winter pavilion wears its own snow pagoda roof
    if (Math.hypot(wx - yanPavPos.x, wz - yanPavPos.z) < 0.17) return
    const hit = sampler.sample(wx, wz)
    if (!hit || hit.layer !== 0 || hit.height < 0.068) return
    const slope = Math.hypot(hit.dx, hit.dz)
    if (slope > 0.85) return

    // Probe 4 cardinal neighbors to distinguish thick interior blankets vs overhanging eave drifts
    const probe = 0.095
    let dropX = 0
    let dropZ = 0
    let edgeDrops = 0
    for (const [ox, oz] of [
      [probe, 0],
      [-probe, 0],
      [0, probe],
      [0, -probe],
    ]) {
      const nh = sampler.sample(wx + ox, wz + oz)
      if (!nh || nh.layer !== 0 || nh.height < hit.height - 0.055) {
        edgeDrops++
        dropX += ox
        dropZ += oz
      }
    }

    const hScale = smoothstep(0.068, 0.16, hit.height)
    const isEdge = edgeDrops > 0
    // Thick tactile 3D sculpted snow blankets (0.08 .. 0.135) clearly readable from overview & close-up!
    const thickness = isEdge
      ? (0.08 + hash(seed * 3.7) * 0.032) * (0.88 + 0.12 * hScale)
      : (0.098 + hash(seed * 5.3) * 0.037) * (0.86 + 0.14 * hScale)

    const baseRad = isEdge
      ? 0.125 + hash(seed * 7.1) * 0.038
      : 0.155 + hash(seed * 11.3) * 0.048

    // Gentle snow-drift overhang nudging softly past roof parapets
    const overhang = isEdge ? 0.014 / Math.max(1, edgeDrops) : 0
    roofCaps.push({
      x: wx + dropX * overhang,
      y: hit.height - 0.004,
      z: wz + dropZ * overhang,
      rx: baseRad * (0.92 + hash(seed * 13.7) * 0.18),
      ry: thickness,
      rz: baseRad * (0.92 + hash(seed * 17.3) * 0.18),
      dx: hit.dx,
      dz: hit.dz,
      yaw: hash(seed * 23.1) * Math.PI * 2,
      tone: hash(seed * 29.7),
    })
    coveredKeys.add(coverKey(wx, wz))
  }

  let sampleIdx = 1
  for (let wx = -7.2; wx <= 7.2; wx += roofStep) {
    for (let wz = -5.8; wz <= 5.8; wz += roofStep) {
      const jx = wx + (hash(sampleIdx * 1.93) - 0.5) * 0.044
      const jz = wz + (hash(sampleIdx * 2.71) - 0.5) * 0.044
      pushRoofPillow(jx, jz, sampleIdx++)
    }
  }

  // Guarantee narrow buildings & small heritage wings also wear real 3D snow caps
  for (const b of survey.buildings) {
    const c = V([b.cx, 0, b.cy])
    if (!coveredKeys.has(coverKey(c.x, c.z))) {
      pushRoofPillow(c.x, c.z, sampleIdx++)
    }
  }

  if (roofCaps.length > 0) {
    const pillowGeo = makeRoofSnowPillowGeo()
    const pillowMat = new T.MeshStandardMaterial({
      color: color('#FFFFFF'),
      roughness: 0.58,
      metalness: 0.02,
    })
    const roofMesh = new T.InstancedMesh(pillowGeo, pillowMat, roofCaps.length)
    roofMesh.castShadow = true
    roofMesh.receiveShadow = true
    roofMesh.customDepthMaterial = depth

    const roofSnowTones = ['#FFFFFF', '#F6FAFF', '#EEF6FF', '#FAFDFF']
    const qTilt = new T.Quaternion()
    const qYaw = new T.Quaternion()
    roofCaps.forEach((rc, i) => {
      tmpNorm.set(-rc.dx, 1, -rc.dz).normalize()
      qTilt.setFromUnitVectors(upVec, tmpNorm)
      qYaw.setFromAxisAngle(upVec, rc.yaw)
      q.copy(qTilt).multiply(qYaw)
      p.set(rc.x, rc.y, rc.z)
      s.set(rc.rx, rc.ry, rc.rz)
      roofMesh.setMatrixAt(i, m.compose(p, q, s))
      roofMesh.setColorAt(i, color(roofSnowTones[Math.floor(rc.tone * roofSnowTones.length) % roofSnowTones.length]))
    })
    group.add(roofMesh)
  }

  // =========================================================================
  // 4. LUSH 3-TIER DROOPING SNOW-HEAVY WINTER SPRUCE TREES (CAMPUS + PERIMETER)
  // =========================================================================
  interface SpruceSpec {
    x: number
    y: number
    z: number
    r: number
    h: number
    seed: number
  }
  const spruces: SpruceSpec[] = []

  // 4A. All campus trees upgraded to lush 1.45× fuller 3-tier winter spruces
  for (const pl of plants) {
    if (!pl.tree) continue
    const wp = V([pl.x, 0, pl.z])
    const r = (pl.r / 115) * 1.48 // 1.45×+ fuller & richer than before
    const h = r * (2.35 + hash(pl.i * 4.3) * 0.45)
    spruces.push({ x: wp.x, y: 0.008, z: wp.z, r, h, seed: pl.i + 1 })
  }

  // 4B. Frosted perimeter alpine forest: 50 snow-laden winter spruces framing N, NW, W, NE, E, SW hills
  //     (Keep SE front corridor az ∈ [0.16, 1.18] rad low & open for hero sightline!)
  const perimeterTrees: SpruceSpec[] = []
  let seedP = 195607
  const nextRnd = () => (seedP = (Math.imul(seedP, 1664525) + 1013904223) >>> 0) / 4294967296

  // Target 50 well-spaced perimeter spruces clustered organically in snowy hills
  for (let attempt = 0; attempt < 2400 && perimeterTrees.length < 50; attempt++) {
    const ang = nextRnd() * Math.PI * 2
    // Azimuth from +Z toward +X (SE camera sits around ang ≈ 0.54 rad)
    const inSECorridor = ang > 0.14 && ang < 1.24
    // Leave SE sightline cleanly open (only allow at most 3 tiny low framing pines far off-axis)
    if (inSECorridor) continue

    const rad = 4.35 + nextRnd() * (globeR - 0.62 - 4.35)
    const wx = globeCX + Math.sin(ang) * rad
    const wz = globeCZ + Math.cos(ang) * rad
    if (insidePolygon(wx, wz, perWorld)) continue
    const dEdge = distanceToLine(wx, wz, perWorld, true)
    if (dEdge < 0.32) continue
    if (Math.hypot(wx - globeCX, wz - globeCZ) > globeR - 0.62) continue

    // Taller majestic alpine pines in the NW/N/NE backdrop hills
    const isNorthBack = wz < -2.4 || wx < -4.2
    const r = isNorthBack ? 0.18 + nextRnd() * 0.11 : 0.15 + nextRnd() * 0.085
    const h = r * (2.25 + nextRnd() * 0.65)

    // Keep natural spacing so alpine groves cluster charmingly without chaotic overlap
    const minSpacing = r * 1.45
    if (perimeterTrees.some((t) => Math.hypot(t.x - wx, t.z - wz) < Math.max(minSpacing, t.r * 1.35))) {
      continue
    }

    const wy = snowHeight(wx, wz) - 0.025
    perimeterTrees.push({ x: wx, y: wy, z: wz, r, h, seed: 500 + perimeterTrees.length })
  }
  spruces.push(...perimeterTrees)

  // Build 3 ultra-lean InstancedMeshes for ALL 154+ 3-tier snow-heavy winter spruces
  {
    const nTrees = spruces.length
    const trunkGeo = new T.CylinderGeometry(0.014, 0.026, 1, 7)
    const boughGeo = makeSpruceBoughGeo()
    const mantleGeo = makeSnowMantleGeo()

    const trunkMat = new T.MeshStandardMaterial({ color: color('#4A3020'), roughness: 0.9, metalness: 0.02 })
    const boughMat = new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.78, metalness: 0.02 })
    const mantleMat = new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.56, metalness: 0.02 })

    const trunks = new T.InstancedMesh(trunkGeo, trunkMat, nTrees)
    const boughs = new T.InstancedMesh(boughGeo, boughMat, nTrees * 3)
    const mantles = new T.InstancedMesh(mantleGeo, mantleMat, nTrees * 3)
    trunks.castShadow = boughs.castShadow = mantles.castShadow = true
    trunks.receiveShadow = boughs.receiveShadow = mantles.receiveShadow = true
    trunks.customDepthMaterial = boughs.customDepthMaterial = mantles.customDepthMaterial = depth

    const pinePalette = ['#1A3E32', '#224C3C', '#16342A', '#295744', '#1E4437']
    const snowPalette = ['#FFFFFF', '#F5FAFF', '#EDF5FE']

    const tiers: [number, number, number, number][] = [
      // [yFrac, radiusMul, heightMul, yawOffset]
      [0.18, 1.18, 0.46, 0.0],
      [0.44, 0.90, 0.42, 0.52],
      [0.69, 0.60, 0.36, 1.05],
    ]

    let bi = 0
    for (let i = 0; i < nTrees; i++) {
      const tr = spruces[i]
      const baseYaw = hash(tr.seed * 7.3) * Math.PI * 2
      const leanX = (hash(tr.seed * 3.1) - 0.5) * 0.05
      const leanZ = (hash(tr.seed * 5.9) - 0.5) * 0.05

      // Grounded dark spruce trunk
      const trunkH = tr.h * 0.42
      p.set(tr.x, tr.y + trunkH * 0.45, tr.z)
      q.setFromEuler(e.set(leanX, baseYaw, leanZ))
      trunks.setMatrixAt(i, m.compose(p, q, s.set(tr.r * 5.2, trunkH, tr.r * 5.2)))

      const pineHex = pinePalette[tr.seed % pinePalette.length]
      const snowHex = snowPalette[tr.seed % snowPalette.length]

      for (let t = 0; t < 3; t++) {
        const [yf, rMul, hMul, yawOff] = tiers[t]
        const ty = tr.y + tr.h * yf
        const tw = tr.r * rMul
        const th = tr.h * hMul
        q.setFromEuler(e.set(leanX, baseYaw + yawOff, leanZ))

        // Lush dark drooping spruce pine tier
        p.set(tr.x, ty, tr.z)
        boughs.setMatrixAt(bi, m.compose(p, q, s.set(tw, th, tw)))
        boughs.setColorAt(bi, color(pineHex))

        // Thick overlapping rounded white snow mantle hugging each tier
        p.set(tr.x, ty + th * 0.06, tr.z)
        mantles.setMatrixAt(bi, m.compose(p, q, s.set(tw * 1.03, th * 1.01, tw * 1.03)))
        mantles.setColorAt(bi, color(snowHex))
        bi++
      }
    }
    group.add(trunks, boughs, mantles)
  }

  // 4C. Frosted winter campus shrubs (dark winter boxwood + puffy white snow cap)
  {
    const shrubs = plants.filter((pl) => !pl.tree)
    if (shrubs.length > 0) {
      const bushGeo = new T.IcosahedronGeometry(1, 1)
      const capGeo = makeRoofSnowPillowGeo()
      const bushMat = new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.82, metalness: 0.02 })
      const capMat = new T.MeshStandardMaterial({ color: color('#F7FBFF'), roughness: 0.56, metalness: 0.02 })

      const bushes = new T.InstancedMesh(bushGeo, bushMat, shrubs.length)
      const caps = new T.InstancedMesh(capGeo, capMat, shrubs.length)
      bushes.castShadow = caps.castShadow = true
      bushes.receiveShadow = caps.receiveShadow = true
      bushes.customDepthMaterial = caps.customDepthMaterial = depth

      const shrubGreens = ['#1F4637', '#275341', '#1B3C30']
      shrubs.forEach((sh, i) => {
        const wp = V([sh.x, 0, sh.z])
        const r = (sh.r / 115) * 1.25
        const h = r * 0.92
        q.setFromEuler(e.set(0, hash(sh.i * 9.7) * Math.PI * 2, 0))
        bushes.setMatrixAt(i, m.compose(p.set(wp.x, 0.012 + h * 0.45, wp.z), q, s.set(r, h * 0.72, r * 0.92)))
        bushes.setColorAt(i, color(shrubGreens[sh.i % shrubGreens.length]))
        caps.setMatrixAt(i, m.compose(p.set(wp.x, 0.012 + h * 0.82, wp.z), q, s.set(r * 0.95, h * 0.58, r * 0.88)))
      })
      group.add(bushes, caps)
    }
  }

  // 4D. Snow-covered alpine granite boulders & sculpted snowdrift pillows around the perimeter hills
  {
    interface RockSpec {
      x: number
      y: number
      z: number
      rx: number
      ry: number
      rz: number
      yaw: number
      seed: number
    }
    const rocks: RockSpec[] = []
    for (let attempt = 0; attempt < 900 && rocks.length < 36; attempt++) {
      const ang = nextRnd() * Math.PI * 2
      const rad = 4.4 + nextRnd() * (globeR - 0.55 - 4.4)
      const wx = globeCX + Math.sin(ang) * rad
      const wz = globeCZ + Math.cos(ang) * rad
      if (insidePolygon(wx, wz, perWorld)) continue
      const dEdge = distanceToLine(wx, wz, perWorld, true)
      if (dEdge < 0.28 || Math.hypot(wx - globeCX, wz - globeCZ) > globeR - 0.52) continue
      if (rocks.some((rk) => Math.hypot(rk.x - wx, rk.z - wz) < 0.48)) continue

      // Keep foreground SE rocks charmingly low & picturesque so sightline stays wide open
      const inSE = ang > 0.12 && ang < 1.25
      const sc = inSE ? 0.11 + nextRnd() * 0.07 : 0.14 + nextRnd() * 0.12
      rocks.push({
        x: wx,
        y: snowHeight(wx, wz),
        z: wz,
        rx: sc * (0.9 + nextRnd() * 0.45),
        ry: sc * (0.55 + nextRnd() * 0.35),
        rz: sc * (0.85 + nextRnd() * 0.45),
        yaw: nextRnd() * Math.PI * 2,
        seed: attempt,
      })
    }

    if (rocks.length > 0) {
      const rockGeo = new T.DodecahedronGeometry(1, 0)
      const rockSnowGeo = makeRoofSnowPillowGeo()
      const rockMat = new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.86, metalness: 0.04 })
      const rockSnowMat = new T.MeshStandardMaterial({ color: color('#F8FBFF'), roughness: 0.56, metalness: 0.02 })

      const rockMesh = new T.InstancedMesh(rockGeo, rockMat, rocks.length)
      const rockCapMesh = new T.InstancedMesh(rockSnowGeo, rockSnowMat, rocks.length)
      rockMesh.castShadow = rockCapMesh.castShadow = true
      rockMesh.receiveShadow = rockCapMesh.receiveShadow = true
      rockMesh.customDepthMaterial = rockCapMesh.customDepthMaterial = depth

      const granitePalette = ['#687787', '#7B8A9B', '#5A6878', '#718090']
      rocks.forEach((rk, i) => {
        q.setFromEuler(e.set(hash(rk.seed * 2.3) * 0.25, rk.yaw, hash(rk.seed * 4.1) * 0.25))
        rockMesh.setMatrixAt(i, m.compose(p.set(rk.x, rk.y + rk.ry * 0.32, rk.z), q, s.set(rk.rx, rk.ry, rk.rz)))
        rockMesh.setColorAt(i, color(granitePalette[i % granitePalette.length]))
        q.setFromEuler(e.set(0, rk.yaw, 0))
        rockCapMesh.setMatrixAt(
          i,
          m.compose(
            p.set(rk.x, rk.y + rk.ry * 0.72, rk.z),
            q,
            s.set(rk.rx * 0.92, rk.ry * 0.65, rk.rz * 0.92),
          ),
        )
      })
      group.add(rockMesh, rockCapMesh)
    }

    // Soft sculpted snowdrift pillows hugging the perimeter snowbanks & SE foreground
    const drifts: { x: number; y: number; z: number; rx: number; ry: number; rz: number; yaw: number }[] = []
    for (let attempt = 0; attempt < 600 && drifts.length < 44; attempt++) {
      const ang = nextRnd() * Math.PI * 2
      const rad = 4.2 + nextRnd() * (globeR - 0.55 - 4.2)
      const wx = globeCX + Math.sin(ang) * rad
      const wz = globeCZ + Math.cos(ang) * rad
      if (insidePolygon(wx, wz, perWorld)) continue
      const dEdge = distanceToLine(wx, wz, perWorld, true)
      if (dEdge < 0.14 || Math.hypot(wx - globeCX, wz - globeCZ) > globeR - 0.55) continue
      if (drifts.some((df) => Math.hypot(df.x - wx, df.z - wz) < 0.78)) continue
      const rx = 0.42 + nextRnd() * 0.48
      const rz = 0.28 + nextRnd() * 0.34
      const ry = 0.065 + nextRnd() * 0.085
      drifts.push({ x: wx, y: snowHeight(wx, wz) - 0.02, z: wz, rx, ry, rz, yaw: nextRnd() * Math.PI * 2 })
    }
    if (drifts.length > 0) {
      const driftGeo = makeRoofSnowPillowGeo()
      const driftMat = new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.62, metalness: 0.02 })
      const driftMesh = new T.InstancedMesh(driftGeo, driftMat, drifts.length)
      driftMesh.receiveShadow = true
      const driftTones = ['#FFFFFF', '#F3F8FE', '#EAF3FC']
      drifts.forEach((df, i) => {
        q.setFromEuler(e.set(0, df.yaw, 0))
        driftMesh.setMatrixAt(i, m.compose(p.set(df.x, df.y, df.z), q, s.set(df.rx, df.ry, df.rz)))
        driftMesh.setColorAt(i, color(driftTones[i % driftTones.length]))
      })
      group.add(driftMesh)
    }
  }

  // =========================================================================
  // 5. 42 WARM GLOWING VINTAGE WINTER LAMPPOSTS + SHADER-FADED GOLDEN POOLS
  // =========================================================================
  const lampPoolMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 localP = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          localP = instanceMatrix * localP;
        #endif
        vec4 wp = modelMatrix * localP;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        // Soft Gaussian pool with warm core & silky zero-edge falloff
        float falloff = exp(-r2 * 4.2) * (1.0 - smoothstep(0.65, 1.0, sqrt(r2)));
        float pulse = 0.94 + 0.06 * sin(uTime * 2.1 + vWorldPos.x * 3.7 + vWorldPos.z * 2.9);
        vec3 coreCol = vec3(1.0, 0.84, 0.48);
        vec3 outerCol = vec3(1.0, 0.62, 0.22);
        vec3 col = mix(outerCol, coreCol, exp(-r2 * 3.2));
        float intensity = mix(0.32, 0.78, uDusk) * falloff * pulse;
        gl_FragColor = vec4(col, intensity);
      }
    `,
  })
  const lampHaloMat = new T.MeshBasicMaterial({
    color: color('#FFC45E'),
    transparent: true,
    opacity: 0.28,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const lampBulbMat = new T.MeshBasicMaterial({ color: color('#FFE9A8') })

  {
    const lampCoords: T.Vector3[] = []
    const roadIds = [506338671, 263178804, 271976522, 271976588, 581444467, 1300524493, 506338677, 770799809]
    const tryAddLamp = (sx: number, sz: number, minDist = 0.56) => {
      if (lampCoords.length >= 42) return
      const wp = V([sx, 0, sz])
      if (!insidePolygon(wp.x, wp.z, perWorld)) return
      if (lampCoords.some((c) => Math.hypot(c.x - wp.x, c.z - wp.z) < minDist)) return
      const hit = sampler.sample(wp.x, wp.z)
      if (!hit || hit.layer === 0 || hit.layer === 5 || hit.height > 0.055) return
      lampCoords.push(new T.Vector3(wp.x, hit.height, wp.z))
    }

    // Sample primary & secondary avenues cleanly across east & west campus
    for (const rid of roadIds) {
      const road = survey.roads.find((r) => r.id === rid)
      if (!road || road.pts.length < 2) continue
      const want = rid === 506338671 || rid === 263178804 ? 14 : 6
      const step = Math.max(1, Math.floor(road.pts.length / want))
      for (let i = 0; i < road.pts.length && lampCoords.length < 42; i += step) {
        const pt = road.pts[i]
        const nxt = road.pts[Math.min(road.pts.length - 1, i + 1)]
        const dx = nxt[0] - pt[0]
        const dz = nxt[1] - pt[1]
        const len = Math.hypot(dx, dz) || 1
        // Offset slightly onto road verge
        const side = i % 2 === 0 ? 1 : -1
        tryAddLamp(pt[0] - (dz / len) * 5.2 * side, pt[1] + (dx / len) * 5.2 * side, 0.58)
      }
    }

    // Fill remaining count along picturesque perimeter roads & Yan Lake walk if needed
    for (const road of survey.roads) {
      if (lampCoords.length >= 42) break
      if (road.bridge || road.pts.length < 5) continue
      const pt = road.pts[Math.floor(road.pts.length / 2)]
      tryAddLamp(pt[0], pt[1], 0.52)
    }

    const nLamps = lampCoords.length
    if (nLamps > 0) {
      const poleGeo = new T.CylinderGeometry(0.011, 0.019, 0.25, 7)
      const poleMat = new T.MeshStandardMaterial({ color: color('#202630'), roughness: 0.45, metalness: 0.55 })
      const hoodGeo = new T.ConeGeometry(0.046, 0.036, 6)
      const hoodSnowGeo = new T.SphereGeometry(0.042, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55)
      const bulbGeo = new T.SphereGeometry(0.030, 8, 8)
      const haloGeo = new T.SphereGeometry(0.105, 10, 8)
      const poolGeo = new T.PlaneGeometry(0.58, 0.58)
      poolGeo.rotateX(-Math.PI / 2)

      const poles = new T.InstancedMesh(poleGeo, poleMat, nLamps)
      const hoods = new T.InstancedMesh(hoodGeo, poleMat, nLamps)
      const hoodSnows = new T.InstancedMesh(
        hoodSnowGeo,
        new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.55, metalness: 0.02 }),
        nLamps,
      )
      const bulbs = new T.InstancedMesh(bulbGeo, lampBulbMat, nLamps)
      const halos = new T.InstancedMesh(haloGeo, lampHaloMat, nLamps)
      const pools = new T.InstancedMesh(poolGeo, lampPoolMat, nLamps)

      poles.castShadow = true
      poles.customDepthMaterial = depth
      pools.renderOrder = 4
      halos.renderOrder = 8

      lampCoords.forEach((c, i) => {
        q.identity()
        poles.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.125, c.z), q, s.set(1, 1, 1)))
        bulbs.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.258, c.z), q, s.set(1, 1, 1)))
        halos.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.258, c.z), q, s.set(1, 1, 1)))
        hoods.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.292, c.z), q, s.set(1, 1, 1)))
        hoodSnows.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.296, c.z), q, s.set(1, 0.55, 1)))
        pools.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.009, c.z), q, s.set(1, 1, 1)))
      })
      group.add(poles, hoods, hoodSnows, bulbs, halos, pools)
    }
  }

  // =========================================================================
  // 6. COZY WINTER MICRO-STORYTELLING: 4 DETAILED 3D SNOWMEN
  // =========================================================================
  {
    const snowBallMat = new T.MeshStandardMaterial({ color: color('#FAFDFF'), roughness: 0.54, metalness: 0.02 })
    const hatMat = new T.MeshStandardMaterial({ color: color('#1E222A'), roughness: 0.62, metalness: 0.12 })
    const scarfMat = new T.MeshStandardMaterial({ color: color('#C8282B'), roughness: 0.72, metalness: 0.04 })
    const carrotMat = new T.MeshStandardMaterial({ color: color('#F2741F'), roughness: 0.55, metalness: 0.02 })
    const twigMat = new T.MeshStandardMaterial({ color: color('#533622'), roughness: 0.9, metalness: 0.02 })

    const sphereGeo = new T.SphereGeometry(1, 14, 12)
    const cylGeo = new T.CylinderGeometry(1, 1, 1, 14)
    const torusGeo = new T.TorusGeometry(1, 0.34, 8, 18)
    const coneGeo = new T.ConeGeometry(1, 1, 10)
    const boxGeo = new T.BoxGeometry(1, 1, 1)

    const buildSnowman = (wx: number, wy: number, wz: number, facingYaw: number, scale = 1.0) => {
      const sg = new T.Group()
      sg.position.set(wx, wy, wz)
      sg.rotation.y = facingYaw
      sg.scale.setScalar(scale)

      const addPart = (
        geo: T.BufferGeometry,
        mat: T.Material,
        px: number,
        py: number,
        pz: number,
        sx: number,
        sy: number,
        sz: number,
        rx = 0,
        ry = 0,
        rz = 0,
      ) => {
        const mesh = new T.Mesh(geo, mat)
        mesh.position.set(px, py, pz)
        mesh.scale.set(sx, sy, sz)
        mesh.rotation.set(rx, ry, rz)
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.customDepthMaterial = depth
        sg.add(mesh)
      }

      // 3 stacked plump snowballs (slightly nestled into snow)
      addPart(sphereGeo, snowBallMat, 0, 0.058, 0, 0.074, 0.068, 0.074)
      addPart(sphereGeo, snowBallMat, 0, 0.146, 0, 0.055, 0.052, 0.055)
      addPart(sphereGeo, snowBallMat, 0, 0.218, 0, 0.040, 0.039, 0.040)

      // Classic charcoal top hat + festive crimson ribbon hatband
      addPart(cylGeo, hatMat, 0, 0.252, 0, 0.052, 0.008, 0.052, -0.06, 0, 0.05)
      addPart(cylGeo, hatMat, 0, 0.280, 0, 0.034, 0.052, 0.034, -0.06, 0, 0.05)
      addPart(cylGeo, scarfMat, 0, 0.260, 0, 0.036, 0.011, 0.036, -0.06, 0, 0.05)

      // Wrapped crimson wool scarf + fluttering angled scarf tail
      addPart(torusGeo, scarfMat, 0, 0.184, 0, 0.038, 0.038, 0.036, Math.PI / 2, 0, 0)
      addPart(boxGeo, scarfMat, 0.034, 0.156, 0.030, 0.018, 0.066, 0.010, -0.18, 0.28, 0.26)

      // Bright orange carrot nose pointing forward (+Z)
      addPart(coneGeo, carrotMat, 0, 0.217, 0.052, 0.010, 0.044, 0.010, Math.PI / 2, 0, 0)

      // Coal eyes & 3 torso buttons
      for (const sx of [-0.014, 0.014]) {
        addPart(sphereGeo, hatMat, sx, 0.228, 0.036, 0.0055, 0.0055, 0.0055)
      }
      for (const by of [0.162, 0.142, 0.122]) {
        addPart(sphereGeo, hatMat, 0, by, 0.053, 0.006, 0.006, 0.006)
      }

      // Twin angled dark-wood stick arms with forked twigs
      addPart(cylGeo, twigMat, -0.072, 0.162, 0.005, 0.005, 0.088, 0.005, 0.12, 0, 1.05)
      addPart(cylGeo, twigMat, -0.104, 0.184, 0.008, 0.0035, 0.032, 0.0035, 0.1, 0, 0.45)
      addPart(cylGeo, twigMat, 0.072, 0.165, 0.008, 0.005, 0.088, 0.005, 0.15, 0, -1.02)
      addPart(cylGeo, twigMat, 0.104, 0.188, 0.012, 0.0035, 0.032, 0.0035, 0.1, 0, -0.42)

      group.add(sg)
    }

    // Helper: snap candidate survey point to guaranteed open turf/plaza height via sampler
    const placeSnowman = (sx: number, sz: number, facingYaw: number, scale: number) => {
      const base = V([sx, 0, sz])
      let bestX = base.x
      let bestZ = base.z
      let bestY = 0.018
      // Check exact spot first, then small spiral if obstructed by building
      const offsets: [number, number][] = [
        [0, 0],
        [0.08, 0.08],
        [-0.08, 0.08],
        [0.08, -0.08],
        [-0.08, -0.08],
        [0.16, 0],
        [0, 0.16],
      ]
      for (const [ox, oz] of offsets) {
        const hit = sampler.sample(base.x + ox, base.z + oz)
        if (hit && hit.layer !== 0 && hit.layer !== 5 && hit.height < 0.055) {
          bestX = base.x + ox
          bestZ = base.z + oz
          bestY = hit.height
          break
        }
      }
      buildSnowman(bestX, bestY, bestZ, facingYaw, scale)
    }

    // 4 charming snowmen near Yan Lake (2), West Gate Triangle Lawn, and East Library Ring Lawn
    placeSnowman(648, 1018, 0.55, 1.08) // 1. Yan Lake South Shore
    placeSnowman(584, 886, 0.72, 0.98) // 2. Yan Lake North-West Promenade
    placeSnowman(365, 1020, 0.48, 1.06) // 3. West Gate Triangle Lawn
    placeSnowman(1292, 656, 0.35, 1.08) // 4. East Library / Ring Lawn
  }

  // =========================================================================
  // 7. GLOWING WARM-WINDOW TIMBER WINTER PAVILION ON YAN LAKE ISLAND
  // =========================================================================
  const pavGlowMat = new T.MeshStandardMaterial({
    color: color('#FFE19B'),
    emissive: color('#FFB447'),
    emissiveIntensity: 1.15,
    roughness: 0.3,
    metalness: 0.05,
  })
  const pavLanternMat = new T.MeshBasicMaterial({ color: color('#FFCC66') })
  const pavPoolMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      varying vec2 vUv;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        float glow = exp(-r2 * 3.4) * (1.0 - smoothstep(0.62, 1.0, sqrt(r2)));
        float hearth = 0.93 + 0.07 * sin(uTime * 2.4);
        vec3 col = mix(vec3(1.0, 0.58, 0.18), vec3(1.0, 0.86, 0.52), exp(-r2 * 2.6));
        gl_FragColor = vec4(col, mix(0.36, 0.82, uDusk) * glow * hearth);
      }
    `,
  })

  {
    const pavGroup = new T.Group()
    pavGroup.position.set(yanPavPos.x, 0.044, yanPavPos.z)

    const cedarMat = new T.MeshStandardMaterial({ color: color('#59311B'), roughness: 0.72, metalness: 0.06 })
    const darkRoofMat = new T.MeshStandardMaterial({ color: color('#3A2820'), roughness: 0.78, metalness: 0.08 })
    const pavSnowMat = new T.MeshStandardMaterial({ color: color('#FFFFFF'), roughness: 0.54, metalness: 0.02 })

    // Raised octagonal snow-rimmed timber deck
    const deck = new T.Mesh(new T.CylinderGeometry(0.145, 0.158, 0.028, 6), cedarMat)
    deck.position.y = 0.014
    deck.receiveShadow = true
    pavGroup.add(deck)

    // Warm glowing timber-mullioned octagonal lantern window cabin (envelops grey 如许亭 columns cleanly)
    const cabin = new T.Mesh(new T.CylinderGeometry(0.096, 0.098, 0.145, 6), pavGlowMat)
    cabin.position.y = 0.098
    pavGroup.add(cabin)

    // Cedar timber corner pillars, railing & horizontal window mullions
    const pillarGeo = new T.CylinderGeometry(0.011, 0.012, 0.165, 6)
    const mullionGeo = new T.TorusGeometry(0.101, 0.0055, 6, 6)
    mullionGeo.rotateX(Math.PI / 2)
    for (const my of [0.056, 0.105, 0.156]) {
      const mRing = new T.Mesh(mullionGeo, cedarMat)
      mRing.position.y = my
      pavGroup.add(mRing)
    }

    const lanternGeo = new T.SphereGeometry(0.014, 8, 8)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6
      const col = new T.Mesh(pillarGeo, cedarMat)
      col.position.set(Math.cos(a) * 0.108, 0.104, Math.sin(a) * 0.108)
      col.castShadow = true
      col.customDepthMaterial = depth
      pavGroup.add(col)

      // Glowing hanging red-gold winter lantern suspended from each upturned eave corner
      const lMesh = new T.Mesh(lanternGeo, pavLanternMat)
      lMesh.position.set(Math.cos(a) * 0.158, 0.152, Math.sin(a) * 0.158)
      lMesh.scale.set(0.9, 1.25, 0.9)
      pavGroup.add(lMesh)
    }

    // Overhanging dark timber eaves + thick sculpted 3D white snow-blanket pagoda roof
    const eaveUnder = new T.Mesh(new T.ConeGeometry(0.188, 0.115, 6), darkRoofMat)
    eaveUnder.position.y = 0.232
    eaveUnder.castShadow = true
    eaveUnder.customDepthMaterial = depth
    pavGroup.add(eaveUnder)

    const snowRoof = new T.Mesh(new T.ConeGeometry(0.194, 0.122, 6), pavSnowMat)
    snowRoof.position.y = 0.252
    snowRoof.castShadow = true
    snowRoof.receiveShadow = true
    snowRoof.customDepthMaterial = depth
    pavGroup.add(snowRoof)

    // Puffy snow-cushion eaves rim & brushed-gold pagoda finial
    const eaveSnowRim = new T.Mesh(new T.TorusGeometry(0.168, 0.022, 8, 12), pavSnowMat)
    eaveSnowRim.rotation.x = Math.PI / 2
    eaveSnowRim.position.y = 0.195
    pavGroup.add(eaveSnowRim)

    const finial = new T.Mesh(new T.SphereGeometry(0.020, 10, 8), brassMat)
    finial.position.y = 0.322
    finial.scale.set(0.85, 1.45, 0.85)
    pavGroup.add(finial)

    // Cozy warm hearth light pool glowing across the snowy island around the pavilion
    const pavPool = new T.Mesh(new T.PlaneGeometry(0.76, 0.76).rotateX(-Math.PI / 2), pavPoolMat)
    pavPool.position.y = 0.008
    pavPool.renderOrder = 4
    pavGroup.add(pavPool)

    group.add(pavGroup)
  }

  // =========================================================================
  // 8. ICY CRYSTALLINE SKATING SHEEN ON YAN LAKE & DONGFENG CANAL
  // =========================================================================
  const [lakeCXs, lakeCZs] = center(survey.lake)
  const lakeCWorld = V([lakeCXs, 0, lakeCZs])
  const skatingIceMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uLakeCenter: { value: new T.Vector2(lakeCWorld.x, lakeCWorld.z) },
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
      uniform float uDusk;
      uniform vec2 uLakeCenter;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        vec2 rel = wp - uLakeCenter;

        // Crystalline frozen lake refraction bands
        float frostBand = 0.5 + 0.5 * sin(wp.x * 5.2 + sin(wp.y * 4.4) * 1.3);
        float deepIce = smoothstep(0.18, 0.92, length(rel));

        // Delicate figure-8 ice-skating blade etch arcs on Yan Lake
        float figA = abs(length(rel - vec2(0.24, 0.14)) - 0.24);
        float figB = abs(length(rel - vec2(-0.18, -0.18)) - 0.21);
        float figC = abs(length(rel - vec2(0.32, -0.22)) - 0.17);
        float skateTrack = (1.0 - smoothstep(0.003, 0.018, figA))
                         + (1.0 - smoothstep(0.003, 0.018, figB))
                         + (1.0 - smoothstep(0.003, 0.016, figC));
        skateTrack = clamp(skateTrack, 0.0, 1.0) * smoothstep(1.35, 0.65, length(rel));

        // Subtle animated specular crystal glints dancing across the frozen surface
        float sweep = pow(max(0.0, sin(wp.x * 3.8 - wp.y * 3.2 + uTime * 0.85)), 8.0);
        vec2 cell = floor(wp * 18.0);
        float rnd = hash21(cell);
        float sparkle = step(0.86, rnd) * pow(max(0.0, sin(uTime * 2.6 + rnd * 31.0)), 10.0);

        vec3 dayBase = mix(vec3(0.68, 0.87, 0.98), vec3(0.90, 0.97, 1.0), 0.35 + 0.45 * frostBand);
        vec3 nightBase = mix(vec3(0.18, 0.40, 0.66), vec3(0.56, 0.80, 0.98), 0.35 + 0.45 * frostBand);
        vec3 col = mix(dayBase, nightBase, uDusk);

        // Bright frosty shoreline rim + crisp white skate marks + diamond glints
        col = mix(col, vec3(0.95, 0.99, 1.0), skateTrack * 0.58 + deepIce * 0.22);
        col += vec3(0.94, 0.99, 1.0) * (sweep * 0.22 + sparkle * 0.72);

        float alpha = clamp(0.56 + 0.18 * frostBand + skateTrack * 0.25 + sparkle * 0.22, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const lakeIceMesh = new T.Mesh(makeSurveyWaterSheet(survey.lake, [survey.island], 2.5 / 115 + 0.0055), skatingIceMat)
  lakeIceMesh.renderOrder = 3
  group.add(lakeIceMesh)

  if (survey.canal && survey.canal.length >= 3) {
    const canalIceMesh = new T.Mesh(makeSurveyWaterSheet(survey.canal, [], 2.4 / 115 + 0.0055), skatingIceMat)
    canalIceMesh.renderOrder = 3
    group.add(canalIceMesh)
  }

  // =========================================================================
  // 9. DIAMOND-CLEAR REFRACTIVE CRYSTAL GLASS DOME SHADER (NO DARK MUDDY RIM!)
  // =========================================================================
  // Bake non-uniform domeScaleY into geometry BEFORE recomputing vertex normals so Fresnel & reflections are exact
  const domeGeo = new T.SphereGeometry(globeR, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.518)
  domeGeo.scale(1, domeScaleY, 1)
  domeGeo.computeVertexNormals()

  const domeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uDomeH: { value: globeR * domeScaleY },
    },
    vertexShader: `
      varying vec3 vViewN;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vViewN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      uniform float uDomeH;
      varying vec3 vViewN;
      varying vec3 vLocalPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 nV = normalize(vViewN);
        // Orthographic view ray in view space is exact +Z: center stays 100% crystal-clear!
        float ndv = clamp(abs(nV.z), 0.0, 1.0);
        float edge = 1.0 - ndv;

        // 1. Primary luminous diamond Fresnel rim (zero haze in center, sparkling crystal silhouette)
        float fresnel = pow(edge, 3.2);
        // Thick crystal blown-glass double refraction edge: crisp ice-azure outer lip + blazing white inner edge
        float outerLip = smoothstep(0.76, 0.98, edge);
        float innerCaustic = exp(-pow((ndv - 0.25) / 0.085, 2.0));

        // 2. Two crisp curved studio window reflection arcs (luxury blown crystal photography highlights)
        float radXY = length(nV.xy);
        float az = atan(nV.y, nV.x); // [-pi, pi]

        // Primary upper-left curved studio softbox window arc
        float arc1Az = smoothstep(1.78, 2.04, az) * smoothstep(2.74, 2.48, az);
        float arc1Rad = smoothstep(0.50, 0.59, radXY) * smoothstep(0.76, 0.67, radXY);
        // Subtle window mullion split for realistic studio softbox feel
        float arc1Window = arc1Az * arc1Rad * (0.85 + 0.15 * sin((az - 2.25) * 14.0));

        // Secondary slender upper-right crystal rim crescent reflection
        float arc2Az = smoothstep(0.24, 0.46, az) * smoothstep(1.06, 0.82, az);
        float arc2Rad = smoothstep(0.68, 0.75, radXY) * smoothstep(0.87, 0.80, radXY);
        float arc2Window = arc2Az * arc2Rad;

        // Delicate twinkling diamond crown star-glint
        vec3 glintDir = normalize(vec3(-0.34, 0.56, 0.75));
        float starGlint = pow(max(dot(nV, glintDir), 0.0), 84.0) * (0.82 + 0.18 * sin(uTime * 1.9));

        // 3. Delicate sparkling crystalline frost dust kissing the lower glass collar
        float hNorm = clamp(vLocalPos.y / max(uDomeH, 0.1), 0.0, 1.0);
        float collarBand = smoothstep(0.22, 0.0, hNorm);
        float frostNoise = 0.5 + 0.5 * sin(vLocalPos.x * 4.5 + sin(vLocalPos.z * 4.2) * 1.4);
        float frostMist = collarBand * (0.28 + 0.42 * frostNoise) * (0.35 + 0.65 * edge);
        vec2 dustCell = floor(vec2(atan(vLocalPos.z, vLocalPos.x) * 42.0, vLocalPos.y * 28.0));
        float dustRnd = hash21(dustCell);
        float frostSparkle = collarBand * step(0.88, dustRnd)
                           * pow(max(0.0, sin(uTime * 2.8 + dustRnd * 37.0)), 12.0);

        // Luminous icy diamond-white & crystal sky-blue palette (NEVER dark/muddy!)
        vec3 skyCrystalDay = vec3(0.76, 0.91, 1.0);
        vec3 sapphireEdgeDay = vec3(0.50, 0.78, 0.98);
        vec3 diamondWhite = vec3(0.99, 0.998, 1.0);

        vec3 skyCrystalNight = vec3(0.54, 0.80, 1.0);
        vec3 sapphireEdgeNight = vec3(0.42, 0.72, 0.98);

        vec3 skyCrystal = mix(skyCrystalDay, skyCrystalNight, uDusk);
        vec3 sapphireEdge = mix(sapphireEdgeDay, sapphireEdgeNight, uDusk);

        // Blend crystal refraction colors cleanly without ever darkening
        vec3 col = mix(skyCrystal, diamondWhite, clamp(fresnel * 0.75 + innerCaustic * 0.55, 0.0, 1.0));
        // Crisp optical sapphire-ice outline right along the outermost grazing silhouette so glass reads vividly against bright snow sky
        col = mix(col, sapphireEdge, outerLip * 0.52);
        // Blazing white studio window arcs, star-glint & sparkling frost dust
        float specMask = clamp(arc1Window * 0.92 + arc2Window * 0.68 + starGlint * 1.1 + frostSparkle * 1.2, 0.0, 1.0);
        col = mix(col, diamondWhite, specMask);

        // Center stays 100% transparent (alpha ≈ 0), rim & reflections shimmer vividly
        float rimAlpha = fresnel * mix(0.52, 0.62, uDusk)
                       + outerLip * mix(0.28, 0.24, uDusk)
                       + innerCaustic * 0.14;
        float alpha = clamp(
          rimAlpha
          + arc1Window * mix(0.46, 0.54, uDusk)
          + arc2Window * mix(0.28, 0.36, uDusk)
          + starGlint * 0.58
          + frostMist * 0.24
          + frostSparkle * 0.62,
          0.0,
          0.84
        );

        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const domeMesh = new T.Mesh(domeGeo, domeMat)
  domeMesh.position.set(globeCX, domeBaseY, globeCZ)
  domeMesh.raycast = () => {} // Guarantee 100% click-through to all campus landmarks inside
  domeMesh.renderOrder = 12
  group.add(domeMesh)

  // =========================================================================
  // 10. GENTLE LIVE SHIMMER & TWILIGHT WARMTH ANIMATION
  // =========================================================================
  const update = (time: number, dusk: number) => {
    domeMat.uniforms.uTime.value = time
    domeMat.uniforms.uDusk.value = dusk
    collarMat.uniforms.uTime.value = time
    collarMat.uniforms.uDusk.value = dusk
    skatingIceMat.uniforms.uTime.value = time
    skatingIceMat.uniforms.uDusk.value = dusk
    lampPoolMat.uniforms.uTime.value = time
    lampPoolMat.uniforms.uDusk.value = dusk
    pavPoolMat.uniforms.uTime.value = time
    pavPoolMat.uniforms.uDusk.value = dusk

    const flicker = 0.94 + 0.06 * Math.sin(time * 2.3)
    lampHaloMat.opacity = (0.24 + 0.34 * dusk) * flicker
    pavGlowMat.emissiveIntensity = (1.05 + 1.15 * dusk) * flicker
    plaqueFaceMat.emissiveIntensity = 0.14 + 0.28 * dusk
  }

  batchStatic(group)
  return { group, update, textures }
}

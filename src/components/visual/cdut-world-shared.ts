// Shared 3D sculptural helpers used across CDUT style worlds.
// Coordinator-owned read-only utility module.
import * as T from 'three'
import { survey } from './cdut-layout'
import { V, color, type Kit } from './cdut-zone-kit'

export interface WorldHandle {
  group: T.Group
  campusPaint?: { surface: T.MeshLambertMaterial; instances: T.MeshLambertMaterial }
  update?: (time: number, dusk: number) => void
  textures?: T.Texture[]
  stats?: {
    bricks?: number
    tiles?: number
    studs?: number
    roofStuds?: number
    groundStuds?: number
  }
}

/** Build crisp 3D architectural edge wireframes (EdgesGeometry) from all layer === 0 meshes. */
export function buildArchOutlines(k: Kit, hex: string, opacity: number, threshold = 22) {
  const pts: number[] = []
  const m = new T.Matrix4()
  const v0 = new T.Vector3()
  const v1 = new T.Vector3()

  for (const mesh of k.meshes) {
    const inst = mesh instanceof T.InstancedMesh ? mesh : null
    const g = mesh.geometry
    const p = g.attributes.position
    const info = g.attributes.aInfo
    if (!p || !info) continue

    if (!inst) {
      const triPos: number[] = []
      const count = g.index?.count ?? p.count
      for (let j = 0; j < count; j += 3) {
        const ia = g.index?.getX(j) ?? j
        if (info.getZ(ia) !== 0) continue
        for (let t = 0; t < 3; t++) {
          const idx = g.index?.getX(j + t) ?? j + t
          triPos.push(p.getX(idx), p.getY(idx), p.getZ(idx))
        }
      }
      if (!triPos.length) continue
      const sub = new T.BufferGeometry()
      sub.setAttribute('position', new T.Float32BufferAttribute(triPos, 3))
      const edges = new T.EdgesGeometry(sub, threshold)
      const ep = edges.attributes.position
      for (let i = 0; i < ep.count; i++) pts.push(ep.getX(i), ep.getY(i), ep.getZ(i))
      edges.dispose()
      sub.dispose()
    } else {
      const baseEdges = new T.EdgesGeometry(g, threshold)
      const ep = baseEdges.attributes.position
      for (let i = 0; i < inst.count; i++) {
        if (info.getZ(i) !== 0) continue
        inst.getMatrixAt(i, m)
        for (let e = 0; e < ep.count; e += 2) {
          v0.fromBufferAttribute(ep, e).applyMatrix4(m)
          v1.fromBufferAttribute(ep, e + 1).applyMatrix4(m)
          pts.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z)
        }
      }
      baseEdges.dispose()
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  const mat = new T.LineBasicMaterial({
    color: color(hex),
    transparent: opacity < 1,
    opacity,
  })
  const lines = new T.LineSegments(geo, mat)
  lines.renderOrder = 2
  return lines
}

/** Create an engraved canvas-textured plaque box with clean anisotropic typography. */
export function makePlaqueMesh(
  text: string,
  sub: string,
  bgHex: string,
  borderHex: string,
  inkHex: string,
  width: number,
  height: number,
  thickness: number,
) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 192
  const ctx = c.getContext('2d')!
  ctx.fillStyle = bgHex
  ctx.fillRect(0, 0, 1024, 192)
  ctx.strokeStyle = borderHex
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, 996, 164)
  ctx.fillStyle = inkHex
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 58px "Noto Serif CJK SC", "Songti SC", serif'
  ctx.fillText(text, 512, 74, 930)
  ctx.font = '600 32px sans-serif'
  ctx.globalAlpha = 0.84
  ctx.fillText(sub, 512, 138, 930)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const frontMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.45 })
  const sideMat = new T.MeshStandardMaterial({ color: color(borderHex), roughness: 0.35, metalness: 0.55 })
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, thickness), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    frontMat,
    sideMat,
  ])
  return { mesh, tex }
}

/** Shared vintage glowing streetlamps placed cleanly along the campus main avenues. */
export function buildStreetlamps(group: T.Group, warmHex: string, count = 36) {
  const ring = survey.roads.find((r) => r.id === 506338671)?.pts ?? []
  const outer = survey.roads.find((r) => r.id === 263178804)?.pts ?? []
  const coords: T.Vector3[] = []
  const pushSampled = (pts: number[][], want: number) => {
    if (pts.length < 2) return
    const step = Math.max(1, Math.floor(pts.length / want))
    for (let i = 0; i < pts.length && coords.length < count; i += step) {
      coords.push(V([pts[i][0], 2.5, pts[i][1]]))
    }
  }
  pushSampled(ring, 18)
  pushSampled(outer, 18)
  if (!coords.length) return

  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const p = new T.Vector3()
  const s = new T.Vector3()

  const poleGeo = new T.CylinderGeometry(0.012, 0.018, 0.22, 6)
  const poleMat = new T.MeshLambertMaterial({ color: color('#262A2E') })
  const poles = new T.InstancedMesh(poleGeo, poleMat, coords.length)

  const bulbGeo = new T.SphereGeometry(0.032, 8, 8)
  const bulbMat = new T.MeshBasicMaterial({ color: color(warmHex) })
  const bulbs = new T.InstancedMesh(bulbGeo, bulbMat, coords.length)

  const haloGeo = new T.SphereGeometry(0.095, 10, 8)
  const haloMat = new T.MeshBasicMaterial({
    color: color(warmHex),
    transparent: true,
    opacity: 0.24,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const halos = new T.InstancedMesh(haloGeo, haloMat, coords.length)

  coords.forEach((c, i) => {
    poles.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.11, c.z), q.identity(), s.set(1, 1, 1)))
    bulbs.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.23, c.z), q.identity(), s.set(1, 1, 1)))
    halos.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.23, c.z), q.identity(), s.set(1, 1, 1)))
  })
  poles.castShadow = true
  group.add(poles, bulbs, halos)
}

/** Soft shader-faded Tyndall sunbeam material (no hard rectangular edges!). */
export function makeSoftBeamMaterial(hex: string, opacity: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uColor: { value: color(hex).clone() },
      uOpacity: { value: opacity },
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
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float sideFade = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
        float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        gl_FragColor = vec4(uColor, sideFade * vertFade * uOpacity);
      }
    `,
  })
}

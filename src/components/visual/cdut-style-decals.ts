import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { byId } from './cdut-guide'
import { V, type Kit } from './cdut-zone-kit'

// Negative print tags belong to scenery. The existing inscription program
// already provides a single-pass, double-sided alpha pipeline for these sheets.
function tag(g: T.BufferGeometry, id: number) {
  // HAS_NORMAL participates in Three's program cache key even for unlit ink.
  // Match the inscription atlas layout and don't upload unused normal buffers.
  g.deleteAttribute('normal')
  g.setAttribute(
    'aTag',
    new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1),
  )
  return g
}
function batch(parts: T.BufferGeometry[], k: Kit) {
  const merged = mergeGeometries(parts)!
  for (const part of parts) part.dispose()
  return new T.Mesh(merged, k.printMaterial)
}

export function brickPlaque(k: Kit, group: T.Group) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 160
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#121921'
  ctx.fillRect(0, 0, 1024, 160)
  ctx.strokeStyle = '#8C9290'
  ctx.lineWidth = 3
  ctx.strokeRect(14, 13, 996, 134)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 54px sans-serif'
  ctx.fillStyle = '#F5F1E5'
  ctx.fillText('CHENGDU UNIVERSITY OF TECHNOLOGY  ·  1956', 512, 81, 944)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mat = k.printMaterial.clone()
  mat.onBeforeCompile = k.printMaterial.onBeforeCompile
  mat.map = map
  mat.depthWrite = true
  k.textures.add(map)
  k.materials.add(mat)
  const g = tag(new T.BoxGeometry(2.5, 0.13, 0.42), -1)
  // Sample a black corner of the print on the five unprinted faces.
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) if (i < 8 || i >= 12) uv.setXY(i, 0, 0)
  const plaque = new T.Mesh(g, mat)
  // Follow the specimen edge rather than floating in front of the diorama.
  plaque.position.copy(V([981, -21, 1353]))
  plaque.rotation.y = 0.315
  group.add(plaque)
}

export function scrollMist(k: Kit, group: T.Group) {
  const parts: T.BufferGeometry[] = []
  const ribbons = [
    [-3.6, 0.9, 0.55, 3.6, 1.3],
    [-1.2, -2.4, 0.72, 4.1, 1.4],
    [3.8, -1.8, 0.65, 3.8, 1.35],
    [2.1, 3.2, 0.58, 4.4, 1.5],
    [-5.4, 2.8, 0.62, 3.2, 1.2],
    [5.6, 0.8, 0.68, 3.5, 1.3],
  ]
  ribbons.forEach(([x, z, y, w, d], i) =>
    parts.push(tag(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), -2 - i)),
  )
  const mist = batch(parts, k)
  mist.frustumCulled = false
  group.add(mist)
}

export function telemetry(k: Kit, group: T.Group) {
  const fixed: T.BufferGeometry[] = []
  const ring = (inner: number, outer: number, n: number) =>
    new T.RingGeometry(inner, outer, n).rotateX(-Math.PI / 2)
  for (const [inner, outer] of [
    [8.55, 8.585],
    [8.18, 8.196],
  ])
    fixed.push(tag(ring(inner, outer, 144).translate(0.15, -0.218, 0.1), -10))
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36,
      major = i % 6 === 0
    fixed.push(
      tag(
        new T.PlaneGeometry(major ? 0.041 : 0.018, major ? 0.26 : 0.11)
          .rotateX(-Math.PI / 2)
          .rotateY(Math.PI / 2 - a)
          .translate(0.15 + Math.cos(a) * 8.38, -0.215, 0.1 + Math.sin(a) * 8.38),
        -10,
      ),
    )
  }
  // One static batch and one batch of expanding halos. Position within each
  // halo is encoded in its UVs, so expansion stays centred and parallel to grade.
  const halos: T.BufferGeometry[] = []
  for (const [i, id] of ['museum', 'waterLib', 'eastLib', 'westGate', 'eastGate'].entries()) {
    const v = byId[id],
      p = V([v.point[0], v.h + 6, v.point[1]])
    const beam = tag(new T.CylinderGeometry(0.022, 0.062, 1.5, 12, 1, true), i < 3 ? -11 : -12)
    fixed.push(beam.translate(p.x, p.y + 0.75, p.z))
    const g = tag(ring(0.15, 0.178, 36), -20 - i),
      pos = g.attributes.position,
      uv = g.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setXY(j, pos.getX(j), pos.getZ(j))
    halos.push(g.translate(p.x, p.y, p.z))
  }
  const dial = batch(fixed, k),
    pulse = batch(halos, k)
  dial.renderOrder = 1
  pulse.renderOrder = 2
  group.add(dial, pulse)
}

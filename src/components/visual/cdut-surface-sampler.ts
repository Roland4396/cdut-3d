// Spatial vertical-ray triangle index over rendered campus meshes.
// Exposes exact top surface height, semantic layer, landmark owner, and RGB color
// for true 3D voxel brick generation, roof snow-cap placement, and rim-seated props.
import * as T from 'three'
import type { Kit } from './cdut-zone-kit'

export interface SurfaceHit {
  height: number
  layer: number
  owner: number
  kind: number
  r: number
  g: number
  b: number
  dx: number
  dz: number
}

interface Face {
  x: number
  z: number
  y: number
  bx: number
  bz: number
  cx: number
  cz: number
  inv: number
  dx: number
  dz: number
  layer: number
  owner: number
  kind: number
  r: number
  g: number
  b: number
}

export function createSurfaceSampler(k: Kit) {
  const bins = new Map<number, Face[]>()
  const cell = (v: number) => Math.floor(v * 2)
  const key = (x: number, z: number) => x + 128 * z
  const a = new T.Vector3()
  const b = new T.Vector3()
  const c = new T.Vector3()
  const m = new T.Matrix4()
  const instColor = new T.Color()

  for (const mesh of k.meshes) {
    const inst = mesh instanceof T.InstancedMesh ? mesh : null
    const g = mesh.geometry
    const p = g.attributes.position
    const col = g.attributes.color
    const info = g.attributes.aInfo
    if (!p || !info) continue
    const count = inst?.count ?? 1
    const triCount = g.index?.count ?? p.count

    for (let i = 0; i < count; i++) {
      if (inst && info.getZ(i) === 1) continue // Skip this entire foliage solid.
      if (inst) {
        inst.getMatrixAt(i, m)
        if (inst.instanceColor) inst.getColorAt(i, instColor)
        else instColor.setRGB(0.75, 0.72, 0.65)
      } else {
        m.identity()
      }

      for (let j = 0; j < triCount; j += 3) {
        const ia = g.index?.getX(j) ?? j
        const id = inst ? i : ia
        const layer = info.getZ(id)
        if (layer === 1) continue // Skip foliage so buildings/ground underneath stay intact
        a.fromBufferAttribute(p, ia).applyMatrix4(m)
        b.fromBufferAttribute(p, g.index?.getX(j + 1) ?? j + 1).applyMatrix4(m)
        c.fromBufferAttribute(p, g.index?.getX(j + 2) ?? j + 2).applyMatrix4(m)

        const bx = b.x - a.x
        const bz = b.z - a.z
        const cx = c.x - a.x
        const cz = c.z - a.z
        const det = bx * cz - cx * bz
        if (Math.abs(det) < 1e-10 || (inst && det > 0)) continue

        const r = inst ? instColor.r : col ? col.getX(ia) : 0.75
        const gr = inst ? instColor.g : col ? col.getY(ia) : 0.72
        const bl = inst ? instColor.b : col ? col.getZ(ia) : 0.65

        const f: Face = {
          x: a.x,
          z: a.z,
          y: a.y,
          bx,
          bz,
          cx,
          cz,
          inv: 1 / det,
          dx: ((b.y - a.y) * cz - (c.y - a.y) * bz) / det,
          dz: (bx * (c.y - a.y) - cx * (b.y - a.y)) / det,
          layer,
          owner: info.getX(id),
          kind: info.getY(id),
          r,
          g: gr,
          b: bl,
        }

        const iz0 = cell(Math.min(a.z, b.z, c.z))
        const iz1 = cell(Math.max(a.z, b.z, c.z))
        const ix0 = cell(Math.min(a.x, b.x, c.x))
        const ix1 = cell(Math.max(a.x, b.x, c.x))
        for (let iz = iz0; iz <= iz1; iz++) {
          for (let ix = ix0; ix <= ix1; ix++) {
            const n = key(ix, iz)
            const list = bins.get(n)
            if (list) list.push(f)
            else bins.set(n, [f])
          }
        }
      }
    }
  }

  function sample(x: number, z: number): SurfaceHit | null {
    let best: Face | undefined
    let height = -Infinity
    const list = bins.get(key(cell(x), cell(z)))
    if (!list) return null
    for (const f of list) {
      const dx = x - f.x
      const dz = z - f.z
      const u = (dx * f.cz - dz * f.cx) * f.inv
      const v = (dz * f.bx - dx * f.bz) * f.inv
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue
      const h = f.y + dx * f.dx + dz * f.dz
      if (h > height) {
        best = f
        height = h
      }
    }
    if (!best) return null
    return {
      height,
      layer: best.layer,
      owner: best.owner,
      kind: best.kind,
      r: best.r,
      g: best.g,
      b: best.b,
      dx: best.dx,
      dz: best.dz,
    }
  }

  return { sample, dispose: () => bins.clear() }
}

export type SurfaceSampler = ReturnType<typeof createSurfaceSampler>

// A disposable vertical-ray index over the actual rendered triangles, including
// instanced service cores, sloped roofs and ground panels. Built only on the
// first LEGO visit; the instanced stud matrices are the only retained result.
import * as T from 'three'
import type { Kit } from './cdut-zone-kit'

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
}

export function makeStudSampler(k: Kit) {
  const bins = new Map<number, Face[]>()
  const cell = (v: number) => Math.floor(v * 2)
  const key = (x: number, z: number) => x + 128 * z
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    m = new T.Matrix4()
  for (const mesh of k.meshes) {
    const inst = mesh instanceof T.InstancedMesh ? mesh : null
    const g = mesh.geometry,
      p = g.attributes.position,
      info = g.attributes.aInfo
    for (let i = 0; i < (inst?.count ?? 1); i++) {
      if (inst) inst.getMatrixAt(i, m)
      else m.identity()
      for (let j = 0; j < (g.index?.count ?? p.count); j += 3) {
        const ia = g.index?.getX(j) ?? j
        const id = inst ? i : ia
        const layer = info.getZ(id)
        if (layer === 1) continue // the two alternative planting ensembles replace one another
        a.fromBufferAttribute(p, ia).applyMatrix4(m)
        b.fromBufferAttribute(p, g.index?.getX(j + 1) ?? j + 1).applyMatrix4(m)
        c.fromBufferAttribute(p, g.index?.getX(j + 2) ?? j + 2).applyMatrix4(m)
        const bx = b.x - a.x,
          bz = b.z - a.z,
          cx = c.x - a.x,
          cz = c.z - a.z,
          det = bx * cz - cx * bz
        if (Math.abs(det) < 1e-10 || (inst && det > 0)) continue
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
        }
        for (let iz = cell(Math.min(a.z, b.z, c.z)); iz <= cell(Math.max(a.z, b.z, c.z)); iz++)
          for (let ix = cell(Math.min(a.x, b.x, c.x)); ix <= cell(Math.max(a.x, b.x, c.x)); ix++) {
            const n = key(ix, iz),
              list = bins.get(n)
            if (list) list.push(f)
            else bins.set(n, [f])
          }
      }
    }
  }
  function top(x: number, z: number) {
    let face: Face | undefined,
      height = -Infinity
    const list = bins.get(key(cell(x), cell(z)))
    if (list)
      for (const f of list) {
        const dx = x - f.x,
          dz = z - f.z
        const u = (dx * f.cz - dz * f.cx) * f.inv,
          v = (dz * f.bx - dx * f.bz) * f.inv
        if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) continue
        const h = f.y + dx * f.dx + dz * f.dz
        if (h > height) {
          face = f
          height = h
        }
      }
    return { face, height }
  }
  const up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3(),
    q = new T.Quaternion()
  const pt = new T.Vector3(),
    corner = new T.Vector3(),
    scale = new T.Vector3()
  const sides = 12
  return (x: number, z: number, r: number, roof: boolean) => {
    const { face, height } = top(x, z)
    if (!face || (roof ? face.layer !== 0 || height < 0.08 : face.layer !== 3 && face.layer !== 4)) return
    if (Math.hypot(face.dx, face.dz) > 0.7) return
    normal.set(-face.dx, 1, -face.dz).normalize()
    q.setFromUnitVectors(up, normal)
    // Do not bridge a ridge, step, parapet or courtyard. Test the actual
    // polygonal contact rim, in its tangent plane, not just the centre.
    for (let j = 0; j < sides; j++) {
      const theta = (j * 2 * Math.PI) / sides
      corner.set(Math.sin(theta) * r, 0, Math.cos(theta) * r).applyQuaternion(q)
      if (Math.abs(top(x + corner.x, z + corner.z).height - height - corner.y) > 0.00012) return
    }
    const h = r * 0.46
    pt.set(x, height, z).addScaledVector(normal, h / 2)
    return { matrix: new T.Matrix4().compose(pt, q, scale.set(r, h, r)), owner: face.owner }
  }
}

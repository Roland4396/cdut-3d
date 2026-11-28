// Construction-time batches. Work in the rig's local coordinates so the same
// helper can pack a moving boat or a fixed plinth without freezing its parent.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Boxes with a single printed face need two groups, not six driver submissions. */
export function compactMaterialGroups(mesh: T.Mesh) {
  const g = mesh.geometry
  if (!Array.isArray(mesh.material) || !g.index) return
  const faces = new Map<T.Material, number[]>()
  for (const { start, count, materialIndex } of g.groups) {
    const mat = mesh.material[materialIndex ?? 0]
    let indices = faces.get(mat)
    if (!indices) faces.set(mat, indices = [])
    for (let i = start; i < start + count; i++) indices.push(g.index.getX(i))
  }
  const packed: number[] = []
  g.clearGroups()
  for (const indices of faces.values()) {
    g.addGroup(packed.length, indices.length, g.groups.length)
    for (const index of indices) packed.push(index)
  }
  g.setIndex(packed)
  mesh.material = [...faces.keys()]
}

type Piece = { mesh: T.Mesh; start: number; count: number; material: T.Material }
type Options = {
  // Opt in only known immutable Lambert pigments. Never collapse live emissives.
  pigments?: boolean
  skip?: (o: T.Object3D) => boolean
}

export function batchStatic(root: T.Group, { pigments, skip }: Options = {}) {
  const buckets = new Map<string, Piece[]>()
  const removed = new Set<T.Mesh>()
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  function visit(o: T.Object3D) {
    if (skip?.(o)) return
    for (const child of o.children) visit(child)
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh) return
    const g = o.geometry
    const multi = Array.isArray(o.material)
    const mats: T.Material[] = multi ? o.material : [o.material]
    // Keep object-space shaders and translucent sorting boundaries intact.
    if (mats.some(m => m instanceof T.ShaderMaterial || m.transparent)) {
      if (multi) compactMaterialGroups(o)
      return
    }
    const count = g.index?.count ?? g.attributes.position.count
    for (const part of multi ? g.groups : [{ start: 0, count, materialIndex: 0 }]) {
      const material = mats[part.materialIndex ?? 0]
      const tint = pigments && material instanceof T.MeshLambertMaterial && !material.emissive.getHex()
      const key = [tint ? 'pigment:' + material.side + ':' + material.map?.uuid : material.uuid,
        o.castShadow, o.receiveShadow, o.customDepthMaterial?.uuid, o.renderOrder,
        Object.keys(g.attributes).sort().join(',')].join('/')
      let pieces = buckets.get(key)
      if (!pieces) buckets.set(key, pieces = [])
      pieces.push({ mesh: o, start: part.start, count: part.count, material })
    }
  }
  visit(root)
  for (const pieces of buckets.values()) {
    const { mesh: first, material } = pieces[0]
    if (pieces.length === 1 && !Array.isArray(first.material)) continue
    const tint = pigments && material instanceof T.MeshLambertMaterial && !material.emissive.getHex()
    const indexed = pieces.every(({mesh}) => mesh.geometry.index !== null)
    const parts = pieces.map(({ mesh, start, count, material: mat }) => {
      removed.add(mesh)
      const src = mesh.geometry
      let g = src.index && !indexed ? src.toNonIndexed() : src.clone()
      if (g.index && (start !== 0 || count !== g.index.count)) {
        g.setIndex(new T.BufferAttribute(g.index.array.slice(start, start + count), 1))
      } else if (!g.index && (start !== 0 || count !== g.attributes.position.count)) {
        for (const [name, a] of Object.entries(g.attributes)) {
          g.setAttribute(name, new T.BufferAttribute(a.array.slice(start * a.itemSize, (start+count) * a.itemSize), a.itemSize, a.normalized))
        }
      }
      g.clearGroups()
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld))
      if (tint && mat instanceof T.MeshLambertMaterial) {
        const rgb = new Float32Array(g.attributes.position.count * 3)
        const old = g.attributes.color
        for (let i = 0; i < rgb.length / 3; i++) {
          rgb[3*i] = mat.color.r * (mat.vertexColors && old ? old.getX(i) : 1)
          rgb[3*i+1] = mat.color.g * (mat.vertexColors && old ? old.getY(i) : 1)
          rgb[3*i+2] = mat.color.b * (mat.vertexColors && old ? old.getZ(i) : 1)
        }
        g.setAttribute('color', new T.BufferAttribute(rgb, 3))
      }
      return g
    })
    const target = tint ? material.clone() as T.MeshLambertMaterial : material
    if (target instanceof T.MeshLambertMaterial && tint) {
      target.color.set(0xffffff)
      target.vertexColors = true
    }
    const merged = new T.Mesh(mergeGeometries(parts)!, target)
    merged.castShadow = first.castShadow
    merged.receiveShadow = first.receiveShadow
    merged.customDepthMaterial = first.customDepthMaterial
    merged.renderOrder = first.renderOrder
    root.add(merged)
    for (const part of parts) part.dispose()
  }
  for (const mesh of removed) {
    mesh.removeFromParent()
    mesh.geometry.dispose()
  }
}

// CAD strokes share render state, but not pigment, opacity or animation.
// Bake static vertices, and skin the small moving symbols to a uniform matrix
// palette. The depth-writing X-ray core, Fresnel shell and scan shaders stay separate.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Ink = T.MeshBasicMaterial | T.LineBasicMaterial
type Mark = T.Mesh<T.BufferGeometry, Ink> | T.LineSegments<T.BufferGeometry, Ink>
export function batchHud(root: T.Group, rigs: T.Object3D[], pulse: Map<T.Object3D, T.MeshBasicMaterial>) {
  root.updateMatrixWorld(true)
  const slots = new Map(rigs.map((r, i) => [r, i + 1]))
  const palette = Array.from({ length: rigs.length + 1 }, () => new T.Matrix4())
  const opacity = new Float32Array(palette.length).fill(1)
  const groups = new Map<string, { mark: Mark; slot: number }[]>()
  root.traverse(o => {
    if (!(o instanceof T.Mesh || o instanceof T.LineSegments) || o instanceof T.InstancedMesh) return
    const mat = o.material
    if (!(mat instanceof T.LineBasicMaterial || mat instanceof T.MeshBasicMaterial) ||
        mat.depthWrite || mat.map || !mat.transparent) return
    let rig: T.Object3D | null = o
    while (rig && !slots.has(rig)) rig = rig.parent
    const key = [mat.type, o.renderOrder, mat.side, mat.blending].join('/')
    let marks = groups.get(key)
    if (!marks) groups.set(key, marks = [])
    marks.push({ mark: o as Mark, slot: rig ? slots.get(rig)! : 0 })
  })
  const retired = new Set<T.Material>()
  for (const marks of groups.values()) {
    const first = marks[0].mark
    const dynamic = marks.some(({slot}) => slot !== 0)
    const material = first.material.clone()
    material.color.set(0xffffff)
    material.vertexColors = true
    material.opacity = 1
    // Two draws change nothing for our flat rings; for additive solids, the
    // sum is also independent of face order. Never do this to the X-ray core.
    material.forceSinglePass = true
    if (dynamic) {
      material.onBeforeCompile = shader => {
        shader.uniforms.uPose = { value: palette }
        shader.uniforms.uAlpha = { value: opacity }
        shader.vertexShader = `attribute float aRig; uniform mat4 uPose[${palette.length}]; uniform float uAlpha[${palette.length}];\n` +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (uPose[int(aRig)] * vec4(transformed, 1.)).xyz;')
            .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.a *= uAlpha[int(aRig)];')
      }
    }
    const indexed = marks.every(({ mark }) => mark.geometry.index !== null)
    const parts = marks.map(({mark, slot}) => {
      const src = mark.geometry
      const g = new T.BufferGeometry()
      g.setAttribute('position', src.attributes.position.clone())
      if (src.index) g.setIndex(src.index.clone())
      const transform = new T.Matrix4()
      if (slot) transform.copy(rigs[slot-1].matrixWorld).invert()
      g.applyMatrix4(transform.multiply(mark.matrixWorld))
      const n = g.attributes.position.count
      const rgb = mark.material.color
      const rgba = new Float32Array(4 * n)
      for (let i = 0; i < n; i++) {
        rgba[4*i] = rgb.r; rgba[4*i+1] = rgb.g; rgba[4*i+2] = rgb.b
        rgba[4*i+3] = pulse.has(mark) ? 1 : mark.material.opacity
      }
      g.setAttribute('color', new T.BufferAttribute(rgba, 4))
      if (dynamic) g.setAttribute('aRig', new T.Float32BufferAttribute(new Float32Array(n).fill(slot), 1))
      mark.removeFromParent()
      src.dispose()
      retired.add(mark.material)
      if (!indexed && g.index) {
        const flat = g.toNonIndexed()
        g.dispose()
        return flat
      }
      return g
    })
    const geometry = mergeGeometries(parts)!
    const batch = first instanceof T.LineSegments
      ? new T.LineSegments(geometry, material) : new T.Mesh(geometry, material)
    batch.renderOrder = first.renderOrder
    batch.frustumCulled = !dynamic
    root.add(batch)
    parts.forEach(g => g.dispose())
  }
  retired.forEach(m => m.dispose())
  const fades = rigs.map(r => pulse.get(r))
  return () => {
    for (let i = 0; i < rigs.length; i++) {
      rigs[i].updateWorldMatrix(true, false)
      palette[i+1].copy(rigs[i].matrixWorld)
      opacity[i+1] = fades[i]?.opacity ?? 1
    }
  }
}

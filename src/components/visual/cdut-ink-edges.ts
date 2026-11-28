import * as T from 'three'

// Unit barycentrics only on boundary / crease edges. Suppress the invisible
// diagonal between coplanar triangles, including inside a triangulated roof.
export function inkEdges(g: T.BufferGeometry) {
  const pos = g.attributes.position,
    norm = g.attributes.normal,
    info = g.attributes.aInfo
  const ids = new Map<string, number>(),
    edges = new Map<number, number>()
  const attr = new Uint8Array(pos.count * 3).fill(1)
  const id = (i: number) => {
    const key =
      Math.round(pos.getX(i) * 1e5) +
      ',' +
      Math.round(pos.getY(i) * 1e5) +
      ',' +
      Math.round(pos.getZ(i) * 1e5)
    let n = ids.get(key)
    if (n === undefined) ids.set(key, (n = ids.size))
    return n
  }
  const mark = (t: number, axis: number, value: number) => {
    attr[(t + ((axis + 1) % 3)) * 3 + axis] = attr[(t + ((axis + 2) % 3)) * 3 + axis] = value
  }
  for (let t = 0; t < pos.count; t += 3) {
    if (info.getZ(t) !== 0) continue
    const vertices = [id(t), id(t + 1), id(t + 2)]
    for (let a = 0; a < 3; a++) {
      const b = vertices[(a + 1) % 3],
        c = vertices[(a + 2) % 3]
      const key = Math.min(b, c) * pos.count + Math.max(b, c),
        prev = edges.get(key)
      if (prev !== undefined) {
        const p = prev - (prev % 3)
        const dot = norm.getX(t) * norm.getX(p) + norm.getY(t) * norm.getY(p) + norm.getZ(t) * norm.getZ(p)
        if (Math.abs(dot) > 0.997) {
          mark(p, prev % 3, 1)
          continue
        }
      }
      mark(t, a, 0)
      edges.set(key, t + a)
    }
  }
  g.setAttribute('aEdge', new T.Uint8BufferAttribute(attr, 3))
}

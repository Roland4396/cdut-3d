import { survey, rel, museum, bridges, at, center, type Ring, type P } from './cdut-layout'
import { Kit, scaleRing, xyz, type Pt3, hash } from './cdut-zone-kit'
const blend = (a: Pt3, b: Pt3, t: number): Pt3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
export function canalZone(k: Kit) {
  k.owner = 'dongfengCanal'
  k.cap(survey.canal, 2.3, '#638779', [], 6)
  for (const bank of survey.banks) {
    const crest: Ring = bank.map((p, i) => {
      const a = bank[Math.max(0, i - 1)],
        b = bank[Math.min(bank.length - 1, i + 1)],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [p[0] - (4.8 * (b[1] - a[1])) / d, p[1] + (4.8 * (b[0] - a[0])) / d]
    })
    for (let i = 1; i < bank.length; i++) {
      const a = xyz(bank[i - 1], 2.45),
        b = xyz(bank[i], 2.45),
        c = xyz(crest[i], 4.7),
        d = xyz(crest[i - 1], 4.7)
      k.tri(a, b, c, '#89A079')
      k.tri(a, c, d, '#89A079')
    }
    k.strip(crest, 4.75, 2.3, '#B9B5A3')
    k.strip(bank, 2.8, 1.3, '#666B60')
  }
  for (const r of bridges) {
    const a = r.pts[0],
      b = r.pts[r.pts.length - 1],
      x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) + 3,
      dir = Math.atan2(b[1] - a[1], b[0] - a[0])
    const signature = r.id === 271976591,
      w = signature ? 12 : r.id === -1 ? 4 : 9
    k.box(x, z, 4, l, 2.8, w, '#B4B2A8', dir)
    for (const s of [-1, 1]) {
      const p = at(x, z, dir, 0, s * w * 0.5)
      k.box(...p, 11, l, 0.8, 1, '#ECEEEF', dir)
      for (let i = 0; i < l; i += signature ? 2.15 : 4) {
        const u = at(x, z, dir, i - l / 2, s * w * 0.52),
          v = at(x, z, dir, i - l / 2 + (signature ? 2 : 0), s * w * 0.52)
        k.rod(xyz(u, 6.7), xyz(v, 11.2), signature ? 0.95 : 0.75, '#ECEEEF')
      }
      for (const u of [-1, 1]) {
        const p = at(x, z, dir, u * l * 0.51, s * w * 0.53)
        k.box(...p, 2, 2.7, 10, 2.7, '#C9BC9E', dir)
        k.box(...p, 12, 3.4, 1, 3.4, '#D7CCB5', dir)
      }
    }
  }
  k.owner = 'museum'
  const podium = rel(17922125),
    cleft = rel(17922124),
    pool = survey.waters.find((x) => x.id === 1257157026)!
  k.cap(scaleRing(podium.outer, [742, 485], 1.09), 3.3, '#C5B9AD')
  k.cap(pool.pts, 4.2, '#183036')
  // Recessed lobby below the undercut and a continuous dark glazed canyon.
  const outline = scaleRing(podium.outer, [742, 496], 0.94),
    lobby: Ring = []
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i],
      q = outline[(i + 1) % outline.length]
    if (p[1] >= 436) lobby.push(p)
    if (p[1] < 436 !== q[1] < 436)
      lobby.push([p[0] + ((q[0] - p[0]) * (436 - p[1])) / (q[1] - p[1]), 436])
  }
  k.solid(lobby, 4, 42, '#465C5B', '#66716C', [], 3, 5.8, 4)
  k.solid(cleft.outer, 18, 66, '#465C5B', '#6F8B88', [], 3, 4, 4)
  for (let i = 0; i < 15; i++)
    k.box(780.4 + i * 0.32, 439 + i * 4.4, 66, 6.7, 0.7, 0.8, '#BDC4BD', -0.14)
  const heights = [121, 117, 143, 127, 155, 112]
  museum.forEach((r, i) => {
    const c: P = [r.cx, r.cy],
      h = heights[i],
      lo = i === 5 ? 37 : 14
    const base = scaleRing(r.outer, c, i === 5 ? 0.52 : 0.86).map<P>((p) => [
      p[0],
      p[1] + (i === 5 ? 8 : 0),
    ])
    const mid = scaleRing(r.outer, c, 0.996),
      top = scaleRing(r.outer, c, 0.91).map<P>((p) => [p[0] - 2.2, p[1] + 1.3])
    const zs = top.map((p) => p[1]),
      min = Math.min(...zs),
      max = Math.max(...zs)
    const levels = top.map((p) => h * (0.68 + (0.21 * (p[1] - min)) / Math.max(1, max - min)))
    k.cap(base, lo, '#C9CBC7')
    // Fold the crown along its longest diagonal. Two unequal ridge ends give
    // each stone a pitched plane instead of a regular pyramidal cap.
    let far = [0, 1],
      distance = 0
    for (let a = 0; a < top.length; a++)
      for (let b = a + 1; b < top.length; b++) {
        const d = Math.hypot(top[a][0] - top[b][0], top[a][1] - top[b][1])
        if (d > distance) {
          distance = d
          far = [a, b]
        }
      }
    const ridge = far.map((n, j) =>
      xyz([c[0] + (top[n][0] - c[0]) * 0.63, c[1] + (top[n][1] - c[1]) * 0.63], h * (j ? 0.91 : 1)),
    )
    const which = (p: P) =>
      Math.hypot(p[0] - ridge[0][0], p[1] - ridge[0][2]) <
      Math.hypot(p[0] - ridge[1][0], p[1] - ridge[1][2])
        ? 0
        : 1
    for (let j = 0; j < mid.length; j++) {
      const n = (j + 1) % mid.length,
        A = xyz(base[j], lo),
        B = xyz(base[n], lo),
        M = xyz(mid[j], lo + (h - lo) * 0.4),
        N = xyz(mid[n], lo + (h - lo) * 0.4),
        U = xyz(top[j], levels[j]),
        W = xyz(top[n], levels[n])
      const panel = (a: Pt3, b: Pt3, c: Pt3, hex: string) => {
        const uv = (p: Pt3): P => [Math.hypot(p[0] - M[0], p[2] - M[2]), p[1]]
        k.tri(a, b, c, hex, 7, [uv(a), uv(b), uv(c)], j)
      }
      panel(A, B, N, '#D3D4D0')
      panel(A, N, M, '#DADBD6')
      panel(M, N, W, '#EAEAE6')
      panel(M, W, U, '#E3E3DE')
      const length = Math.hypot(M[0] - N[0], M[2] - N[2])
      if (length > 12) {
        const L = blend(M, U, 0.16),
          R = blend(N, W, 0.81)
        k.rod(L, R, 0.62, '#C8C3B6', 5)
        for (let t = 1; t < length * 1.5; t++) {
          const f = hash(t * 7 + j),
            q = blend(L, R, f),
            y = q[1] + (hash(t + j * 43) - 0.45) * 4
          k.stamp('box', q[0], q[2], y, 0.56 + hash(t) * 0.55, 0.42, 0.56, '#AEADA3', 0, 5)
        }
      }
      const l = which(top[j]),
        r = which(top[n]),
        pigment = ['#F0EFEB', '#D6D6D2', '#DCDEDA', '#E7E8E3'][(j + i) % 4]
      k.tri(U, W, ridge[l], pigment)
      if (l !== r) k.tri(W, ridge[r], ridge[l], pigment)
    }
  })
  // Glazed suspended gallery over the east flank; exposed diagonal trusses read
  // against a continuous blue-green glass wall and two projecting white rails.
  const x = 791,
    z = 484,
    a = 1.49,
    w = 56
  k.box(x, z, 39, w, 19, 6.8, '#557776', a)
  for (const side of [-1, 1]) {
    const p = at(x, z, a, 0, side * 3.5)
    for (const y of [39, 57]) k.box(...p, y, w + 1, 1, 1, '#D7D8CF', a)
    for (let i = 0; i < 8; i++) {
      const p = at(x, z, a, -w / 2 + (i * w) / 8, side * 3.6),
        q = at(x, z, a, -w / 2 + ((i + 1) * w) / 8, side * 3.6)
      k.rod(xyz(p, 40 + (i % 2) * 16), xyz(q, 56 - (i % 2) * 16), 0.8, '#D4D4C8')
    }
  }
  k.owner = 'artsDrum'
  k.cyl(1104.3, 596.5, 2, 49.8, 66, 46.1, '#ECE9DF')
  for (const y of [9, 21, 34, 47, 62]) k.cyl(1104.3, 596.5, y, 50, 0.55, 46.4, '#C8C3B8')
  k.cyl(1104.3, 596.5, 68, 51.2, 2.4, 47.4, '#DCD8CE')
  for (let i = 0; i < 22; i++) {
    const a = (i * Math.PI) / 11
    k.box(1104.3 + Math.cos(a) * 24.7, 596.5 + Math.sin(a) * 22.7, 4, 1.5, 5, 1.5, '#6A7371', a)
  }
  const link = survey.buildings.find((x) => x.id === 1300524456)!
  k.solid(link.pts, 6, 53, '#5A8BB0', '#91ABAC', [], 4, 4, 4)
}

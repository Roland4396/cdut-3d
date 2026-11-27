import { at, rectangle, rad, type Building, type Ring, type P } from './cdut-layout'
import { Kit, grade, xyz, hash } from './cdut-zone-kit'
export function buildingShell(
  k: Kit,
  r: Ring,
  holes: Ring[],
  h: number,
  levels: number,
  wall: string,
  roof: string,
  style = 1,
) {
  k.solid(r, grade, grade + 2.4, '#9E9787', '#A89E8D', holes)
  k.solid(r, grade + 2.4, h, wall, roof, holes, levels, style === 2 ? 6 : 7.5, style)
  k.walls(r, h - 1.3, h + 1, wall)
  k.walls(r, h - 0.5, h + 0.6, '#E1DAC9')
  for (const hole of holes) k.walls(hole, h - 1, h + 0.8, wall)
}
export function ridged(
  k: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  a: number,
  h: number,
  rise: number,
  roof: string,
) {
  if (w < d) {
    ;[w, d] = [d, w]
    a += Math.PI / 2
  }
  const r = rectangle(x, z, w + 1.5, d + 1.7, a),
    u = at(x, z, a, -w * 0.44, 0),
    v = at(x, z, a, w * 0.44, 0)
  const A = xyz(u, h + rise),
    B = xyz(v, h + rise),
    p = r.map((q) => xyz(q, h))
  k.tri(p[0], p[1], B, roof)
  k.tri(p[0], B, A, roof)
  k.tri(p[2], p[3], A, roof)
  k.tri(p[2], A, B, roof)
  k.tri(p[3], p[0], A, roof)
  k.tri(p[1], p[2], B, roof)
  k.rod(A, B, 0.72, '#D09A7E')
}
export function stair(
  k: Kit,
  x: number,
  z: number,
  a: number,
  w: number,
  n: number,
  rise = 1.3,
  run = 1.7,
) {
  for (let i = 0; i < n; i++) {
    const p = at(x, z, a, 0, (n - i) * run)
    k.box(...p, grade, w, (i + 1) * rise, run + 0.1, '#CDC8BB', a)
  }
}
export function regular(k: Kit, b: Building) {
  const { cx: x, cy: z, deg, w, d } = b,
    a = rad(deg),
    owner = k.owner
  const palettes: Record<string, [string, string, string]> = {
    camphorDorm: ['#DFC78A', '#A08467', '#AD8056'],
    gongtongDorm: ['#C4C5C0', '#ADA398', '#965544'],
    songlinDorm: ['#DEC998', '#907E69', '#A97859'],
    ginkgoDorm: ['#C78E7A', '#9F8C82', '#986A5D'],
    banyanDorm: ['#CACACA', '#898C89', '#9BA19B'],
    furongDorm: ['#CEAD8D', '#8E8173', '#A97A60'],
    southDorm: ['#C9B99C', '#9F9480', '#B69E80'],
    northDorm: ['#D6D5CE', '#8F908A', '#B88E78'],
    sixthTeach: ['#EDE8C8', '#C6BCAE', '#C5B694'],
    adminWings: ['#DFD1AB', '#BAAC94', '#BDA889'],
    media: ['#5B4D45', '#817263', '#6F584C'],
    business: ['#DDD7C8', '#ACAA98', '#ADA78F'],
    ecology: ['#D8CEA8', '#AEAA96', '#A8A18C'],
    artsDrum: ['#DEDACF', '#B2AEA1', '#A7A397'],
    eastFirstTeach: ['#CFCBC2', '#A8A398', '#ACA592'],
  }
  const dorm = owner.endsWith('Dorm'),
    canteen = /食堂|餐厅/.test(b.name)
  let lv = canteen
    ? owner === 'camphorDorm'
      ? 3
      : 2
    : Number(b.lv) ||
      (dorm
        ? 6
        : b.kind === 'retail'
          ? 1
          : Math.min(w, d) < 9
            ? 2
            : b.kind === 'university'
              ? 5
              : 2 + Math.floor(hash(b.id) * 3))
  if (owner === 'banyanDorm') lv = 6
  const h = lv * (lv >= 8 ? 12.8 : 12.6) + 2,
    [wall, roof, trim] =
      palettes[owner] ||
      [
        ['#C9C1AC', '#A69E90', '#A99C85'],
        ['#D0C7B5', '#B0A799', '#AA9D88'],
        ['#D7CEBC', '#BAB09F', '#B5A38C'],
      ][b.id % 3]
  buildingShell(k, b.pts, [], h, lv, wall, roof, dorm ? 1 : 2)
  // Long bars carry rooftop service cores and regular solar frames; projecting
  // pier bays follow the traced outer edges, not an approximate axis-aligned box.
  for (let i = 0; i < b.pts.length; i++) {
    const p = b.pts[i],
      q = b.pts[(i + 1) % b.pts.length],
      dx = q[0] - p[0],
      dz = q[1] - p[1],
      l = Math.hypot(dx, dz)
    if (l < 19) continue
    const n = Math.floor(l / (dorm ? 18 : 12))
    for (let j = 0; j < n; j++) {
      const f = (j + 0.5) / n
      k.box(
        p[0] + dx * f,
        p[1] + dz * f,
        grade + 2,
        dorm ? 1.7 : 1.25,
        h - 4,
        1.25,
        trim,
        Math.atan2(dz, dx),
      )
    }
  }
  if (dorm && !canteen) {
    const longest = b.pts
      .map((p, i) => {
        const q = b.pts[(i + 1) % b.pts.length]
        return { p, q, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }
      })
      .sort((a, b) => b.l - a.l)[0]
    const { p, q, l } = longest,
      edge = Math.atan2(q[1] - p[1], q[0] - p[0])
    for (let i = 0; i < Math.floor(l / 12); i++) {
      const t = (i + 0.5) / Math.floor(l / 12),
        u = p[0] * (1 - t) + q[0] * t,
        v = p[1] * (1 - t) + q[1] * t
      const len = Math.hypot(x - u, z - v) || 1,
        px = u + ((x - u) * 3) / len,
        pz = v + ((z - v) * 3) / len
      k.box(px, pz, h + 0.25, 5.8, 1.15, 2.9, '#4E5F66', edge)
      k.box(px, pz, h + 1.4, 0.38, 0.25, 2.8, '#A8ACA2', edge)
    }
  } else if (!canteen && Math.min(w, d) > 13 && b.pts.length < 10)
    k.box(x, z, h, w * 0.22, 2.2, d * 0.22, '#BFB7A7', a)
  if (canteen) {
    if (owner === 'ginkgoDorm') ridged(k, x, z, w * 0.85, d * 0.8, a, h, 7, '#7D5947')
    else {
      k.strip(b.pts, h + 1, 1.8, owner === 'gongtongDorm' ? '#B86848' : trim, true)
      const p = at(x, z, a, 0, d * 0.49)
      stair(k, ...p, a, w * 0.56, 7)
    }
  }
}
export function pavilion(k: Kit, p: P, n: number, r: number, double: boolean) {
  const [x, z] = p,
    red = double ? '#962D28' : '#CBC9C1',
    tile = double ? '#1D544A' : '#8E908A'
  for (let i = 0; i < 3; i++)
    k.cyl(x, z, 2 + i * 1.25, r * 2.32 - i, 1.35, r * 2.32 - i, '#C9C7B9', 'round')
  const lower = double ? 23 : 21
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n,
      b = ((i + 1) * 2 * Math.PI) / n,
      u = at(x, z, a, r * 0.78, 0),
      v = at(x, z, b, r * 0.78, 0)
    k.cyl(...u, 5, 1.55, lower - 5, 1.55, red, 'oct')
    const u2 = at(x, z, a, r * 0.97, 0),
      v2 = at(x, z, b, r * 0.97, 0)
    k.box(...u2, 5, 1.35, 4.2, 1.35, '#E5E2D5')
    if (i % 3 !== 1) {
      k.rod(xyz(u2, 8.6), xyz(v2, 8.6), 1, '#D9D8C9')
      k.rod(xyz(u2, 6.8), xyz(v2, 6.8), 0.7, '#D9D8C9')
    }
  }
  function roof(y: number, rr: number, rise: number) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        b = ((i + 1) * 2 * Math.PI) / n,
        m = (a + b) / 2
      const A = xyz(at(x, z, a, rr, 0), y + 2.3),
        B = xyz(at(x, z, b, rr, 0), y + 2.3),
        M = xyz(at(x, z, m, rr * Math.cos(Math.PI / n), 0), y),
        U = xyz(at(x, z, a, rr * 0.43, 0), y + rise * 0.37),
        W = xyz(at(x, z, b, rr * 0.43, 0), y + rise * 0.37),
        top = xyz(p, y + rise)
      k.tri(A, M, U, tile)
      k.tri(M, W, U, tile)
      k.tri(M, B, W, tile)
      k.tri(U, W, top, tile)
      k.rod(A, U, 0.65, '#A4A799')
      k.rod(U, top, 0.6, '#A4A799')
      k.rod(A, M, 0.55, red, 5)
      k.rod(M, B, 0.55, red, 5)
    }
  }
  roof(lower, r * 1.16, double ? 11 : 12)
  if (double) {
    k.cyl(x, z, lower + 3, r * 0.98, 8, r * 0.98, red, 'oct')
    roof(lower + 10, r * 0.85, 12)
  }
  k.cyl(x, z, double ? lower + 21 : lower + 11, 1.1, 3.5, 1.1, '#AAA58D', 'oct')
}

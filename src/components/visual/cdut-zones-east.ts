import { at, rad, rel, rectangle, circle, survey, type P } from './cdut-layout'
import { Kit, xyz } from './cdut-zone-kit'
import { buildingShell, pavilion, stair } from './cdut-mass-plan'
export function east(k: Kit) {
  k.owner = 'eastLib'
  const b = rel(17922009)
  buildingShell(k, b.outer, b.holes, 90, 6, '#DBD8D0', '#8B6F54', 2)
  for (let i = 0; i < b.outer.length; i++) {
    const p = b.outer[i],
      q = b.outer[(i + 1) % b.outer.length],
      dx = q[0] - p[0],
      dz = q[1] - p[1],
      l = Math.hypot(dx, dz),
      n = Math.ceil(l / 4.4)
    for (let j = 0; j < n; j++) {
      const f = j / n
      k.box(p[0] + dx * f, p[1] + dz * f, 4, 1.15, 85, 1.6, '#DFDBD2', Math.atan2(dz, dx))
    }
  }
  const ap: P = [1396, 705],
    a = rad(-51)
  k.box(...ap, 4, 27, 84, 5.6, '#2F5E72', a)
  for (let j = -3; j <= 3; j++) {
    const p = at(...ap, a, j * 4, -2.9)
    k.box(...p, 4, 0.55, 84, 1, '#93A2A1', a)
  }
  const portico = rel(17922010)
  k.solid(portico.outer, 31, 38, '#DBD8D0', '#D2C6B2')
  const front = at(...ap, a, 0, -14)
  for (const s of [-1, 1])
    for (const y of [0, 6]) {
      const p = at(...front, a, s * 14.2, y)
      k.box(...p, 2, 3.4, 29, 3.4, '#D6D3CB', a)
    }
  k.box(...front, 31, 32, 7, 6, '#D9D6CE', a)
  const sign = at(...front, a, 0, -3.04)
  k.sign(...sign, 34.4, 16, 4.3, a + Math.PI, '图书馆', '#D9D6CE', '#354957')
  k.cyl(1424, 719, 90, 28, 2.6, 28, '#B7AD9B')
  k.stamp('dome', 1424, 719, 92.6, 25, 16, 25, '#86ADB1')
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6
    for (let j = 0; j < 6; j++) {
      const q = (v: number) =>
        xyz(
          at(1424, 719, a, 12.5 * Math.cos((v * Math.PI) / 12), 0),
          92.9 + 8 * Math.sin((v * Math.PI) / 12),
        )
      k.rod(q(j), q(j + 1), 0.42, '#D3CCB9')
    }
  }
  for (const [id, owner, h, lv, wall, roof] of [
    [21525396, 'eastFirstTeach', 66, 5, '#CFCBC2', '#AAA69D'],
    [12603827, 'ecology', 66, 5, '#D8CEA8', '#A99F87'],
    [18560422, 'songlinDorm', 79, 6, '#DEC998', '#9E967F'],
    [18560417, 'songlinDorm', 79, 6, '#DEC998', '#9E967F'],
  ] as const) {
    k.owner = owner
    const r = rel(id)
    buildingShell(k, r.outer, r.holes, h, lv, wall, roof, owner === 'songlinDorm' ? 1 : 2)
    for (let i = 0; i < r.outer.length; i++) {
      const p = r.outer[i],
        q = r.outer[(i + 1) % r.outer.length],
        l = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (l < 20) continue
      for (let j = 0; j < Math.floor(l / 10); j++) {
        const t = (j + 0.5) / Math.floor(l / 10),
          x = p[0] + (q[0] - p[0]) * t,
          z = p[1] + (q[1] - p[1]) * t
        if (owner === 'songlinDorm') {
          const d = Math.hypot(r.cx - x, r.cy - z)
          k.box(
            x + (3 * (r.cx - x)) / d,
            z + (3 * (r.cy - z)) / d,
            h + 0.4,
            5.4,
            1.6,
            3,
            '#4E5F66',
            Math.atan2(q[1] - p[1], q[0] - p[0]),
          )
        } else k.box(x, z, 2, 1.1, h - 2, 1.1, '#D6D1C3')
      }
    }
  }
  k.owner = 'lingnan'
  const cx = 1334,
    cz = 621
  k.cyl(cx, cz, 2, 38, 1.7, 38, '#C6BEB3')
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    k.strip([at(cx, cz, a, 5, 0), at(cx, cz, a, 18.8, 0)], 4, 0.6, '#898780')
  }
  for (const r of [8, 14, 18]) k.strip(circle(cx, cz, r, 48), 4, 0.5, '#8D8982', true)
  pavilion(k, [1305.7, 588.5], 8, 10.5, true)
  k.owner = 'sklgp'
  const x = 1053.5,
    z = 1031.3,
    ang = rad(8.8),
    w = 52,
    d = 76
  // Three true wings; the space below the roof remains completely open.
  for (const [u, v, ww, dd] of [
    [-19, 0, 14, d],
    [19, 0, 14, d],
    [0, -30, w - 28, 16],
  ]) {
    const p = at(x, z, ang, u, v)
    buildingShell(k, rectangle(...p, ww, dd, ang), [], 43, 3, '#584838', '#B6A69A')
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++) {
      const p = at(x, z, ang, s * 10, -20 + j * 16)
      k.cyl(...p, 2, 1.9, 49, 1.9, '#E5E9EF')
    }
  const corner = (u: number, v: number, h: number) => xyz(at(x, z, ang, u, v), h)
  for (let j = 0; j < 9; j++) {
    const v = -26 + j * 7
    k.rod(corner(-14, v, 53), corner(14, v, 53), 0.8, '#E8E8D8')
    if (j === 8) break
    for (let i = 0; i < 4; i++) {
      const u = -14 + i * 7,
        hub = corner(u + 3.5, v + 3.5, 49)
      for (const [a, b] of [
        [u, v],
        [u + 7, v],
        [u + 7, v + 7],
        [u, v + 7],
      ])
        k.rod(hub, corner(a, b, 53), 0.6, '#D7D7D2')
      k.rod(corner(u, v, 53), corner(u, v + 7, 53), 0.75, '#E8E8D8')
    }
  }
  const p = at(x, z, ang, -19, 38.1)
  k.sign(...p, 31, 12, 5.5, ang, 'SKLGP', '#584838', '#D8B680')
}

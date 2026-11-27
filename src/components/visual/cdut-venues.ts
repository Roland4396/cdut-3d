import { survey, rectangle, at, circle, rad, type P, type Ring, type Leisure } from './cdut-layout'
import { Kit, xyz } from './cdut-zone-kit'
export function stadiumOval(x: number, z: number, w: number, d: number, a: number): Ring {
  const r = d / 2,
    len = (w - d) / 2
  return Array.from({ length: 66 }, (_, i) => {
    const end = i < 33 ? 1 : -1,
      t = ((i % 33) * Math.PI) / 32 + (end === 1 ? -Math.PI / 2 : Math.PI / 2)
    return at(x, z, a, end * len + r * Math.cos(t), r * Math.sin(t))
  })
}
function field(k: Kit, x: number, z: number, w: number, d: number, a: number) {
  for (let i = 0; i < 12; i++) {
    const p = at(x, z, a, ((i + 0.5) / 12) * w - w * 0.5, 0)
    k.box(...p, 4.1, w / 12 + 0.02, 0.4, d, i % 2 ? '#83A679' : '#71976C', a)
  }
  const line = (r: Ring) => k.strip(r, 4.8, 0.66, '#ECEADB', true)
  line(rectangle(x, z, w - 1.6, d - 1.6, a))
  line(circle(x, z, d * 0.14, 30))
  k.strip([at(x, z, a, 0, -d * 0.48), at(x, z, a, 0, d * 0.48)], 4.8, 0.65, '#ECEADB')
  for (const side of [-1, 1]) {
    const p = at(x, z, a, side * (w / 2 - 7.5), 0)
    line(rectangle(...p, 13, d * 0.57, a))
    const q = at(x, z, a, side * (w / 2 - 2.8), 0)
    line(rectangle(...q, 4, d * 0.26, a))
    const u = at(x, z, a, (side * w) / 2, -4),
      v = at(x, z, a, (side * w) / 2, 4)
    for (const t of [u, v]) k.rod(xyz(t, 4.4), xyz(t, 8), 0.55, '#EDECE5')
    k.rod(xyz(u, 8), xyz(v, 8), 0.55, '#EDECE5')
  }
}
function track(k: Kit, e: Leisure, west: boolean) {
  const { cx: x, cy: z, w, d } = e,
    a = rad(e.deg)
  k.owner = west ? 'westTrack' : 'camphorTrack'
  k.cap(stadiumOval(x, z, w + 9, d + 9, a), 3.1, '#BC7561')
  k.cap(stadiumOval(x, z, w - 6, d - 6, a), 3.7, '#73996B')
  for (let i = 0; i < 6; i++)
    k.strip(stadiumOval(x, z, w + 7 - i * 2.2, d + 7 - i * 2.2, a), 4, 0.48, '#EBB6A2', true)
  field(k, x, z, west ? 106 : 101, 61, a)
  const b = survey.buildings.find((b) => b.id === (west ? 931890625 : 583129766))!,
    angle = rad(b.deg),
    s = west ? 1 : -1
  for (let i = 0; i < 6; i++) {
    const p = at(b.cx, b.cy, angle, 0, s * (i - 2.5) * 1.7)
    k.box(...p, 2, b.w, 2 + i * 2.4, 1.95, '#A8AAA4', angle)
    if (west)
      for (let j = 0; j < 8; j++) {
        const q = at(...p, angle, ((j - 3.5) * b.w) / 8, 0)
        k.box(
          ...q,
          4.1 + i * 2.4,
          b.w / 8 - 0.85,
          0.55,
          1.6,
          ['#7899A6', '#D6B56F', '#9BADA0', '#9AB2B4'][j % 4],
          angle,
        )
      }
  }
  if (west)
    for (let i = 0; i < 4; i++) {
      const p = at(b.cx, b.cy, angle, -b.w * 0.41 + i * 7.5, 3),
        pts = rectangle(...p, 7.5, 13, angle)
      const peak = xyz(p, 24 + (i % 2) * 2)
      for (let j = 0; j < 4; j++) k.tri(xyz(pts[j], 20), xyz(pts[(j + 1) % 4], 20), peak, '#E5E8EB')
      k.rod(xyz(pts[2], 2), xyz(pts[2], 20), 0.8, '#B4BAB3')
    }
}
function court(k: Kit, x: number, z: number, w: number, d: number, a: number, tennis = false) {
  k.cap(rectangle(x, z, w, d, a), 3.6, tennis ? '#708E83' : '#65918C')
  const line = (r: Ring) => k.strip(r, 3.95, 0.42, '#E4E3CE', true)
  line(rectangle(x, z, w * 0.9, d * 0.88, a))
  k.strip([at(x, z, a, 0, -d * 0.43), at(x, z, a, 0, d * 0.43)], 4, 0.4, '#E4E3CE')
  if (tennis) line(rectangle(x, z, w * 0.55, d * 0.68, a))
  else {
    line(circle(x, z, d * 0.14, 22))
    for (const s of [-1, 1]) {
      const p = at(x, z, a, s * w * 0.36, 0)
      line(rectangle(...p, w * 0.17, d * 0.32, a))
    }
  }
}
export function sport(k: Kit) {
  for (const e of survey.leisure) {
    if ([1252702042, 1252702044].includes(e.id)) {
      track(k, e, e.cx < 800)
      continue
    }
    if (e.kind !== 'pitch' || e.sport === 'soccer') continue
    k.owner = e.cx > 1380 ? 'songlinDorm' : e.cy > 1240 ? 'ginkgoCourts' : ''
    k.cap(e.pts, 3.2, '#B18A76')
    if ([273001821, 273001822, 276950829].includes(e.id)) {
      const n = e.id === 273001821 ? 3 : 2
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 2; j++) {
          const p = at(
            e.cx,
            e.cy,
            rad(e.deg),
            ((i + 0.5 - n / 2) * e.w * 0.9) / n,
            (j - 0.5) * e.d * 0.41,
          )
          court(k, ...p, (e.w * 0.82) / n, e.d * 0.36, rad(e.deg), e.sport === 'tennis')
        }
    } else court(k, e.cx, e.cy, e.w * 0.96, e.d * 0.96, rad(e.deg), e.sport === 'tennis')
  }
  k.owner = 'westTrack'
  k.cyl(338, 1090, 2, 63, 21, 60, '#CEC9BC')
  k.cyl(338, 1090, 23, 66, 5, 64, '#536C72')
  k.cyl(338, 1090, 28, 72, 2.5, 69, '#BFC4C7')
  k.stamp('dome', 338, 1090, 30.4, 72, 19, 69, '#858B9D')
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    k.box(338 + 32.5 * Math.cos(a), 1090 + 31.5 * Math.sin(a), 12, 1, 16, 1, '#DEE0DB')
  }
}

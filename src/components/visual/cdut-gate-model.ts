import {
  gates,
  angle,
  gateApron,
  gatePoint,
  gateGrade,
  gateApproach,
  laneWidth,
  bridgeLanding,
  type Vertex,
} from './cdut-gates'
import { Kit, xyz } from './cdut-zone-kit'

const brush = '"STXingkai","KaiTi","AR PL KaitiM GB","Noto Serif CJK SC",serif'
// Transparent ink, not rectangular photographs pasted over the masonry.
function inscription(key: string, ctx: CanvasRenderingContext2D) {
  const line = (s: string, x: number, y: number, font: string, ink: string, width = 995) => {
    ctx.font = font
    ctx.fillStyle = ink
    ctx.fillText(s, x, y, width)
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (key === 'monolith') {
    // Fit the tall narrow face without distorting the Chinese characters.
    ctx.scale(5.69, 1)
    Array.from('成都理工大学').forEach((s, i) =>
      line(s, 72, 48 + i * 80, 'bold 81px ' + brush, '#ac3224'),
    )
    ctx.translate(153, 108)
    ctx.scale(0.74, 0.74)
    ctx.fillStyle = '#355677'
    ctx.strokeStyle = '#355677'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 32, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-24, 7)
    ctx.quadraticCurveTo(-8, 5, -3, -3)
    ctx.quadraticCurveTo(9, -10, 14, -1)
    ctx.lineTo(17, -18)
    ctx.quadraticCurveTo(21, -24, 24, -18)
    ctx.lineTo(21, -15)
    ctx.lineTo(19, 6)
    ctx.lineTo(12, 10)
    ctx.lineTo(12, 21)
    ctx.lineTo(8, 21)
    ctx.lineTo(7, 11)
    ctx.lineTo(-3, 12)
    ctx.lineTo(-6, 21)
    ctx.lineTo(-10, 21)
    ctx.lineTo(-7, 9)
    ctx.closePath()
    ctx.fill()
    return
  }
  if (key === 'back' || key === 'south' || key === 'north' || key === 'east') {
    ctx.fillStyle = '#1d4e89'
    ctx.fillRect(0, 0, 1024, 512)
    ctx.strokeStyle = '#c3d6de'
    ctx.lineWidth = 8
    ctx.strokeRect(20, 20, 984, 472)
    line(
      { back: '后校门', south: '南门', north: '北1门', east: '东门' }[key],
      512,
      221,
      'bold 186px "Noto Sans CJK SC",sans-serif',
      '#fff4de',
    )
    line(
      { back: '06:30 — 00:00', south: 'SOUTH GATE', north: 'NORTH GATE 1', east: 'EAST GATE' }[key],
      512,
      392,
      'bold 71px sans-serif',
      '#e1e8de',
    )
    return
  }
  const gold = '#a9813f'
  if (key === 'westEN') {
    line('CHENGDU UNIVERSITY', 512, 168, 'bold 157px Georgia,serif', gold)
    line('OF TECHNOLOGY', 512, 345, 'bold 141px Georgia,serif', gold)
  } else {
    line('成都理工大学', 512, key === 'middle' ? 172 : 253, 'bold 322px ' + brush, gold)
    if (key === 'middle')
      line('Chengdu University of Technology', 512, 393, 'bold 125px Georgia,serif', '#534339')
  }
}
export function buildGates(k: Kit) {
  for (const g of gates) {
    k.owner = g.id
    const a = angle(g),
      pad = gateApron(g),
      pos = (p: Vertex) => xyz(gatePoint(g, p[0], p[2]), p[1] + gateGrade)
    // The OSM specimen cut passes through several aprons. Carry the same
    // geological section under the projecting pavement, down to the slab base.
    if (g.id !== 'backGate') {
      const beds: [[number, number, string], ...[number, number, string][]] = [
        [-31, -26, '#514d41'],
        [-26, -23, '#b59461'],
        [-23, -11, '#baa993'],
        [-11, -9, '#d9c4a0'],
        [-9, -3, '#b8a688'],
        [-3, 1, '#9b987a'],
      ]
      for (const [lo, hi, c] of beds) k.walls(pad, lo, hi, c)
    }
    k.solid(pad, 1, gateGrade, '#aaa899', '#c8c6bb')
    const lane = laneWidth[g.id],
      link = gateApproach(g)
    k.tri(xyz(link[0], gateGrade + 0.01), xyz(link[1], gateGrade + 0.01), xyz(link[2], 2.56), '#a5a79e')
    k.tri(xyz(link[0], gateGrade + 0.01), xyz(link[2], 2.56), xyz(link[3], 2.56), '#a5a79e')
    if (g.id === 'backGate') {
      const [p, q, r, s] = bridgeLanding.map((v, i) => xyz(v, i < 2 ? gateGrade + 0.01 : 6.8))
      k.tri(p, q, r, '#aaa99f')
      k.tri(p, r, s, '#aaa99f')
      for (const [hi, lo] of [
        [s, p],
        [r, q],
      ]) {
        const foot: Vertex = [hi[0], 1, hi[2]],
          toe: Vertex = [lo[0], 1, lo[2]]
        k.tri(hi, lo, toe, '#acaba1')
        k.tri(hi, toe, foot, '#acaba1')
      }
    }
    // Slightly inset carriageway with stone kerbs, rather than a floating threshold.
    k.box(...g.point, gateGrade, lane, 0.012, g.depth, '#a5a79e', a)
    for (const s of [-1, 1])
      k.box(...gatePoint(g, s * (lane / 2 + 0.09), 0), gateGrade, 0.18, 0.07, g.depth, '#dfdacf', a)
    for (const p of g.parts) {
      if (p.kind === 'box')
        k.box(...gatePoint(g, p.u, p.v), gateGrade + p.y, p.w, p.h, p.d, p.c, a, p.glow ? 5 : 0)
      if (p.kind === 'bar') k.rod(pos(p.a), pos(p.b), p.width, p.c)
      if (p.kind === 'face')
        for (let j = 1; j < p.pts.length - 1; j++)
          k.tri(pos(p.pts[0]), pos(p.pts[j]), pos(p.pts[j + 1]), p.c)
      if (p.kind === 'mark')
        k.inscribe(...gatePoint(g, p.u, p.v), gateGrade + p.y, p.w, p.h, a, (ctx) =>
          inscription(p.key, ctx),
        )
    }
  }
}

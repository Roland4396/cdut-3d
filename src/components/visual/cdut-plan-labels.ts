import { gates, gateApron } from './cdut-gates'
import { venues } from './cdut-guide'
export const short = [
  '自然博物馆',
  '砚湖',
  '水上图书馆',
  '西大门',
  '岭南阁',
  '东风渠',
  '东区图书馆',
  '东一教',
  '苏式红砖',
  '逸夫楼',
  '行政两翼',
  '第九教学楼',
  '地灾国重',
  '演播剧场',
  '数字媒体',
  '商学院',
  '生态环境',
  '三角草坪',
  '西区操场',
  '香樟操场',
  '银杏球场',
  '东区草坪',
  '香樟园',
  '珙桐园',
  '松林公寓',
  '银杏园',
  '芙蓉园',
  '榕树园',
  '南苑',
  '北苑',
  '中门·北2门',
  '东大门',
  '后校门·北3门',
  '南门',
]
export type Label = {
  x: number
  y: number
  w: number
  h: number
  id: string
  text: string
  px: number
  py: number
}
export const planBox = { x: 30, y: 95, w: 1880, h: 1500 }
export function auditLabels(labels: Label[]) {
  let overlaps = 0,
    clips = 0,
    dots = 0
  labels.forEach((a, i) => {
    if (
      a.x < planBox.x ||
      a.y < planBox.y ||
      a.x + a.w > planBox.x + planBox.w ||
      a.y + a.h > planBox.y + planBox.h
    )
      clips++
    overlaps += labels
      .slice(i + 1)
      .filter((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).length
    dots += venues.filter(
      (v) =>
        Math.hypot(
          Math.max(a.x - v.point[0], 0, v.point[0] - a.x - a.w),
          Math.max(a.y - v.point[1], 0, v.point[1] - a.y - a.h),
        ) < 7.5,
    ).length
  })
  return { labels: labels.length, overlaps, dots, clips }
}
// Pack measured CJK label boxes, not just anchor points. In crowded precincts
// a longer leader is preferable to shrinking the type or suppressing a name.
const gateBoxes = gates.map((g) => {
  const r = gateApron(g),
    xs = r.map((p) => p[0]),
    ys = r.map((p) => p[1])
  return [Math.min(...xs) - 5, Math.min(...ys) - 5, Math.max(...xs) + 5, Math.max(...ys) + 5]
})
export const labels: Label[] = []
venues.forEach((v, i) => {
  const text = short[i],
    w = 27 * text.length + 17,
    h = 36,
    [px, py] = v.point
  search: for (let radius = 23; radius < 900; radius += 9)
    for (let j = 0; j < 24; j++) {
      const a = [-1, 1][i % 2] * Math.PI * (j / 12 + 0.23),
        cx = px + Math.cos(a) * (radius + w * 0.48),
        cy = py + Math.sin(a) * (radius + 8)
      const label = {
        x: Math.round(cx - w / 2),
        y: Math.round(cy - h / 2),
        w,
        h,
        id: v.id,
        text,
        px,
        py,
      }
      if (
        gateBoxes.some(([x, y, u, v]) => label.x < u && label.x + w > x && label.y < v && label.y + h > y)
      )
        continue
      const test = auditLabels([...labels, label])
      if (!test.clips && !test.dots && !test.overlaps) {
        labels.push(label)
        break search
      }
    }
})

import raw from '../../data/cdut-survey.json'
export type P = [number, number]
export type Ring = P[]
export interface Building {
  id: number
  name: string
  kind: string
  lv: string
  cx: number
  cy: number
  w: number
  d: number
  deg: number
  pts: Ring
}
export interface Relation {
  id: number
  name: string
  cx: number
  cy: number
  outer: Ring
  holes: Ring[]
}
export interface Leisure {
  id: number
  name: string
  kind: string
  sport: string
  cx: number
  cy: number
  deg: number
  w: number
  d: number
  pts: Ring
}
export interface Road {
  id: number
  kind: string
  bridge: string
  name: string
  pts: Ring
}
export const survey = raw as unknown as {
  perimeter: Ring
  lake: Ring
  island: Ring
  canal: Ring
  banks: Ring[]
  buildings: Building[]
  relations: Relation[]
  roads: Road[]
  leisure: Leisure[]
  waters: { id: number; pts: Ring }[]
}
export const mapPoint = ([x, y]: number[]): P => [(x - 980) / 115, (y - 840) / 115]
export const center = (r: Ring): P =>
  r.reduce<P>((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0])
export const rad = (a: number) => (a * Math.PI) / 180
export function at(x: number, z: number, a: number, u: number, v: number): P {
  return [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)]
}
export function rectangle(x: number, z: number, w: number, d: number, a = 0): Ring {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => at(x, z, a, (u * w) / 2, (v * d) / 2))
}
export function circle(x: number, z: number, r: number, n = 48): Ring {
  return Array.from({ length: n }, (_, i) => at(x, z, (i * 2 * Math.PI) / n, r, 0))
}
export const rel = (id: number) => survey.relations.find((r) => r.id === id)!
export const roadWidth = (r: Road) =>
  ({
    footway: 2.8,
    path: 2.8,
    steps: 3,
    pedestrian: 5,
    service: 5.5,
    residential: 8,
    secondary: 12,
    tertiary: 10,
  })[r.kind] ?? 7.5
export const museum = survey.relations.filter((r) => r.id >= 17922126 && r.id <= 17922131)
export const bridges = [
  ...survey.roads.filter((r) => r.bridge === 'yes'),
  {
    id: -1,
    kind: 'footway',
    bridge: 'yes',
    name: '滨水步桥',
    pts: [
      [851, 428],
      [885, 431],
    ] as Ring,
  },
]
export const triangle: Ring = [
  [329, 1031],
  [372, 968],
  [400, 1046],
]
export const ringLawn: Ring = [
  [1199, 628],
  [1313, 627],
  [1326, 640],
  [1316, 676],
  [1212, 681],
]
export function buildingOwner(b: Building) {
  const { name: n, id: i, cx: x, cy: y } = b
  if (/园/.test(n))
    return n.includes('香樟') ? 'camphorDorm' : n.includes('珙桐') ? 'gongtongDorm' : 'ginkgoDorm'
  if (/香樟食堂|芙蓉食堂|银杏餐厅/.test(n))
    return n.includes('香樟') ? 'camphorDorm' : n.includes('芙蓉') ? 'furongDorm' : 'ginkgoDorm'
  if (/综合楼|理化楼|测试楼|核工楼|档案馆|办公楼|第[一二]教学楼/.test(n)) return 'soviet'
  if (n.includes('翼楼')) return 'adminWings'
  if (i >= 1396502460 && i <= 1396502462) return 'sixthTeach'
  if (i === 1561247164) return 'sklgp'
  if (i >= 1300524454 && i <= 1300524457) return 'artsDrum'
  if (i === 612469077) return 'eastFirstTeach'
  if (i === 41232839 || i === 931890625) return 'westTrack'
  if (i === 583129766) return 'camphorTrack'
  if (n.includes('数字媒体')) return 'media'
  if (n.includes('商学院')) return 'business'
  if (n.includes('环境学院') || n.includes('网络安全')) return 'ecology'
  if (b.kind === 'apartments')
    return y < 920 && x < 800
      ? 'furongDorm'
      : x < 670 && y > 1000
        ? 'banyanDorm'
        : y < 950
          ? 'northDorm'
          : 'southDorm'
  if (i >= 1240664528 && i <= 1240664555) return 'northDorm'
  if (i >= 932677162 && i <= 932677176) return 'dongfengCanal'
  if (i >= 1377959123 && i <= 1377959126) return 'westGate'
  if (i === 1221583676) return 'lingnan'
  return ''
}
export function relationOwner(id: number) {
  if (id >= 17922124 && id <= 17922131) return 'museum'
  return (
    (
      {
        6787245: 'ninthTeach',
        18439252: 'ninthTeach',
        18439253: 'ninthTeach',
        12603827: 'ecology',
        16663795: 'waterLib',
        17922009: 'eastLib',
        17922010: 'eastLib',
        18560417: 'songlinDorm',
        18560422: 'songlinDorm',
        21525396: 'eastFirstTeach',
      } as Record<number, string>
    )[id] || ''
  )
}

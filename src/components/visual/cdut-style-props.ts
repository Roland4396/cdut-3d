import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey, center, at, rad } from './cdut-layout'
import { insidePolygon } from './cdut-clearance'
import { V, color, hash, type Kit } from './cdut-zone-kit'
import { makeStudSampler } from './cdut-stud-seats'
import { brickPlaque, scrollMist, telemetry } from './cdut-style-decals'
import type { Plant } from './cdut-planting'
import type { CampusStyleId } from '../../utils/campus-style'

type Route = { path: T.Vector3[]; speed: number; offset: number }
const white = '#FFFFFF'

/** Lazily constructed ensembles borrow the campus paint and inscription
 * programs. No warm-up draws, hidden shader compilations or per-style lights. */
export function buildStyleProps(k: Kit, plants: Plant[], depth: T.MeshDepthMaterial) {
  const root = new T.Group(),
    groups = new Map<CampusStyleId, T.Group>()
  const m = new T.Matrix4(),
    e = new T.Euler(),
    q = new T.Quaternion(),
    p = new T.Vector3(),
    size = new T.Vector3()
  const stats = { roofStuds: 0, groundStuds: 0 }
  let active: T.Group | undefined,
    fleet: T.InstancedMesh | undefined,
    routes: Route[] = []
  let runningBuses = false

  function instances(group: T.Group, g: T.BufferGeometry, count: number, layer = 6) {
    const mesh = new T.InstancedMesh(g, k.instanceMaterial, count)
    const info = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      info[i * 4] = -1
      info[i * 4 + 2] = layer
      mesh.setColorAt(i, color(white))
    }
    g.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4))
    mesh.customDepthMaterial = depth
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  function trees(group: T.Group, paper: boolean) {
    const nt = plants.filter((v) => v.tree).length
    const trunks = instances(
      group,
      paper ? new T.BoxGeometry(0.024, 1, 0.024) : new T.CylinderGeometry(0.018, 0.022, 1, 8),
      nt,
    )
    const crowns = instances(
      group,
      paper ? new T.ConeGeometry(0.5, 1, 4) : new T.CylinderGeometry(0.5, 0.5, 0.45, 12),
      plants.length + nt * (paper ? 1 : 2),
    )
    trunks.castShadow = crowns.castShadow = true
    const tones = paper
      ? ['#F4DEB5', '#CEC4A3', '#AAB8A3', '#D1A381', '#E9D5B1']
      : ['#197448', '#47934F', '#146246', '#599845', '#B8A839']
    let t = 0,
      j = 0
    for (const s of plants) {
      const h = s.r * (paper ? 2.3 : 2.15),
        r = s.r / 115
      p.copy(V([s.x, 0, s.z]))
      if (s.tree) {
        p.y = (1.5 + h * 0.34) / 115
        trunks.setMatrixAt(t, m.compose(p, q.identity(), size.set(1, (h * 0.68) / 115, 1)))
        trunks.setColorAt(t++, color(paper ? '#886349' : '#6C4A2B'))
      }
      for (let n = 0; n < (s.tree ? (paper ? 2 : 3) : 1); n++) {
        const width = s.tree ? (paper ? [1.7, 1.15] : [1.55, 1.22, 0.78])[n] : 1.55
        p.y = (s.tree ? 2 + h * (paper ? [0.64, 0.92] : [0.58, 0.78, 0.95])[n] : 1.9 + s.r * 0.48) / 115
        q.setFromEuler(e.set(0, paper ? hash(j) * Math.PI : 0, 0))
        crowns.setMatrixAt(
          j,
          m.compose(p, q, size.set(width * r, (paper ? (n ? 1.1 : 1.35) : 0.86) * r, width * r)),
        )
        crowns.setColorAt(j++, color(tones[s.i % tones.length]))
      }
    }
  }
  function lego(group: T.Group) {
    const seat = makeStudSampler(k),
      seats: { matrix: T.Matrix4; owner: number; paint: string }[] = []
    const put = (x: number, z: number, roof: boolean, paint: string) => {
      const s = seat((x - 980) / 115, (z - 840) / 115, roof ? 0.03 : 0.04, roof)
      if (s) {
        seats.push({ ...s, paint })
        if (roof) stats.roofStuds++
        else stats.groundStuds++
      }
    }
    for (let x = 165; x <= 1785; x += 24)
      for (let z = 195; z <= 1465; z += 24) {
        if (insidePolygon(x, z, survey.perimeter)) put(x, z, false, '#649364')
      }
    const pigments = ['#B8573E', '#CBB990', '#BB7554', '#ABB1A9', '#D5A34E', '#809789']
    for (const b of survey.buildings) {
      // A local grid leaves room for the rim and samples both sides of a ridge.
      const nx = Math.max(1, Math.floor(b.w / 15)),
        nz = Math.max(1, Math.floor(b.d / 15))
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const [x, z] = at(
            b.cx,
            b.cy,
            rad(b.deg),
            ((i + 0.5) / nx - 0.5) * b.w,
            ((j + 0.5) / nz - 0.5) * b.d,
          )
          if (insidePolygon(x, z, b.pts)) put(x, z, true, pigments[b.id % pigments.length])
        }
    }
    const studs = instances(group, new T.CylinderGeometry(1, 1, 1, 12), seats.length)
    const info = studs.geometry.attributes.aInfo
    seats.forEach((s, i) => {
      studs.setMatrixAt(i, s.matrix)
      studs.setColorAt(i, color(s.paint))
      info.setX(i, s.owner)
    })
    trees(group, false)
    brickPlaque(k, group)
  }
  function paper(group: T.Group) {
    trees(group, true)
    const [x, z] = center(survey.lake)
    const rings = Array.from({ length: 3 }, (_, i) =>
      new T.RingGeometry(0.18 + i * 0.22, 0.198 + i * 0.22, 64).rotateX(-Math.PI / 2),
    )
    const g = mergeGeometries(rings)!
    rings.forEach((r) => r.dispose())
    const lake = instances(group, g, 1)
    lake.setMatrixAt(0, m.makeTranslation(...V([x, 3.5, z]).toArray()))
    lake.setColorAt(0, color('#EEE1CB'))
  }
  function particles(group: T.Group, id: 'anime' | 'autumn' | 'snow') {
    const leaf = new T.Shape()
    if (id === 'anime') {
      leaf.moveTo(0, -0.031)
      leaf.quadraticCurveTo(-0.035, -0.012, -0.016, 0.019)
      leaf.quadraticCurveTo(0.002, 0.043, 0.018, 0.024)
      leaf.quadraticCurveTo(0.029, 0.002, 0, -0.031)
    } else {
      leaf.moveTo(0, -0.03)
      leaf.lineTo(-0.036, 0.015)
      leaf.quadraticCurveTo(-0.021, 0.041, -0.005, 0.03)
      leaf.lineTo(0, 0.022)
      leaf.lineTo(0.006, 0.03)
      leaf.quadraticCurveTo(0.025, 0.04, 0.036, 0.018)
      leaf.closePath()
    }
    let g: T.BufferGeometry
    if (id === 'snow') g = new T.OctahedronGeometry(0.022)
    else {
      const front = new T.ShapeGeometry(leaf, 4),
        back = front.clone().rotateY(Math.PI)
      g = mergeGeometries([front, back])!
      front.dispose()
      back.dispose()
    }
    const count = id === 'anime' ? 260 : id === 'autumn' ? 320 : 420
    const mesh = instances(group, g, count, id === 'anime' ? 7 : id === 'autumn' ? 8 : 9),
      info = g.attributes.aInfo
    const colors =
      id === 'anime'
        ? ['#FFD2DD', '#FFEDF0', '#FFF0D6']
        : id === 'autumn'
          ? ['#F4BE30', '#E9A02C', '#FFDA59']
          : ['#F6FAFF']
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(
        i,
        m.makeTranslation((hash(i * 3.1) - 0.5) * 14.8, hash(i * 5.7) * 3, (hash(i * 7.3) - 0.5) * 11.5),
      )
      mesh.setColorAt(i, color(colors[i % colors.length]))
      info.setW(i, hash(i * 17.9))
    }
    mesh.frustumCulled = false
  }
  function buildFleet() {
    // Four body parts times three vehicles, one box primitive and one draw.
    const parts = [
      [0.11, 0.055, 0.26, 0, 0.035, 0, '#EDF0E7'],
      [0.102, 0.016, 0.22, 0, 0.085, 0, '#FAF5E6'],
      [0.114, 0.016, 0.24, 0, 0.045, 0, '#247457'],
      [0.085, 0.018, 0.016, 0, 0.03, 0.132, '#FBDC78'],
    ] as const
    const ring = survey.roads.find((r) => r.id === 506338671)!.pts
    const west = [
      [215, 1072],
      [345, 1020],
      [485, 905],
      [645, 815],
      [760, 745],
      [795, 890],
      [640, 1025],
      [420, 1085],
    ]
    const path = (points: number[][]) => {
      const clean = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1])
      if (clean[0][0] === clean[clean.length - 1][0] && clean[0][1] === clean[clean.length - 1][1])
        clean.pop()
      return new T.CatmullRomCurve3(
        clean.map(([x, z]) => V([x, 3.3, z])),
        true,
      ).getSpacedPoints(512)
    }
    const eastPath = path(ring)
    routes = [
      { path: eastPath, speed: 0.042, offset: 0 },
      { path: eastPath, speed: 0.042, offset: 0.5 },
      { path: path(west), speed: 0.036, offset: 0.25 },
    ]
    // Reuse the instanced paint program: each bus component uses the same box
    // primitive and carries its own instance colour. Still a single draw.
    fleet = instances(root, new T.BoxGeometry(), parts.length * routes.length)
    fleet.instanceMatrix.setUsage(T.DynamicDrawUsage)
    fleet.frustumCulled = false
    for (let i = 0; i < fleet.count; i++) fleet.setColorAt(i, color(parts[i % 4][6]))
    return parts
  }
  let busParts: ReturnType<typeof buildFleet> | undefined
  function setStyle(id: CampusStyleId) {
    if (active) active.visible = false
    active = groups.get(id)
    if (!active && id !== 'maquette') {
      active = new T.Group()
      active.name = id
      groups.set(id, active)
      root.add(active)
      if (id === 'lego') lego(active)
      else if (id === 'papercut') paper(active)
      else if (id === 'shanshui') scrollMist(k, active)
      else if (id === 'holo') telemetry(k, active)
      else particles(active, id)
    }
    if (active) active.visible = true
    runningBuses = id === 'autumn' || id === 'snow'
    if (runningBuses && !fleet) busParts = buildFleet()
    if (fleet) fleet.visible = runningBuses
    for (const mesh of k.foliageMeshes) mesh.visible = id !== 'lego' && id !== 'papercut'
  }
  function update(time: number) {
    if (!runningBuses || !fleet || !busParts) return
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i],
        n = r.path.length - 1,
        u = ((time * r.speed + r.offset) % 1) * n,
        j = Math.floor(u)
      const a = r.path[j],
        b = r.path[j + 1],
        t = u - j,
        angle = Math.atan2(b.x - a.x, b.z - a.z)
      q.setFromEuler(e.set(0, angle, 0))
      for (let h = 0; h < busParts.length; h++) {
        const part = busParts[h]
        p.set(part[3], part[4], part[5]).applyQuaternion(q)
        p.x += a.x + (b.x - a.x) * t
        p.y += a.y
        p.z += a.z + (b.z - a.z) * t
        fleet.setMatrixAt(i * busParts.length + h, m.compose(p, q, size.set(part[0], part[1], part[2])))
      }
    }
    fleet.instanceMatrix.needsUpdate = true
  }
  function dispose() {
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
      if (o instanceof T.InstancedMesh) o.dispose()
    })
    root.clear()
    groups.clear()
    routes = []
    active = fleet = undefined
  }
  return { root, setStyle, update, dispose, stats }
}

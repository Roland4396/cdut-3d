// Orchestrates all 7 genuine 3D sculptural campus worlds lazily on first visit,
// swapping full geometry ensembles (not just shader tints!) while keeping draw calls lean
// and releasing every geometry, material and texture cleanly on dispose.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { survey } from './cdut-layout'
import { V, color, hash, type Kit } from './cdut-zone-kit'
import type { SurfaceSampler } from './cdut-surface-sampler'
import type { WorldHandle } from './cdut-world-shared'
import type { Plant } from './cdut-planting'
import type { CampusStyleId } from '../../utils/campus-style'

type Route = { path: T.Vector3[]; speed: number; offset: number }

const white = '#FFFFFF'

export function buildStyleProps(k: Kit, plants: Plant[], depth: T.MeshDepthMaterial) {
  const root = new T.Group()
  const worlds = new Map<CampusStyleId, WorldHandle>()
  const m = new T.Matrix4()
  const e = new T.Euler()
  const q = new T.Quaternion()
  const p = new T.Vector3()
  const size = new T.Vector3()
  const stats = { roofStuds: 0, groundStuds: 0, studs: 0, legoBricks: 0, samplerBuilds: 0 }

  let revision = 0
  let disposed = false
  let propDepth: T.MeshDepthMaterial | undefined
  let activeId: CampusStyleId = 'maquette'
  let active: WorldHandle | undefined
  let fleet: T.InstancedMesh | undefined
  let routes: Route[] = []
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

  function addParticles(group: T.Group, id: 'anime' | 'autumn' | 'snow') {
    const leaf = new T.Shape()
    if (id === 'anime') {
      leaf.moveTo(0, -0.036)
      leaf.quadraticCurveTo(-0.04, -0.014, -0.018, 0.022)
      leaf.quadraticCurveTo(0.002, 0.048, 0.02, 0.028)
      leaf.quadraticCurveTo(0.034, 0.002, 0, -0.036)
    } else {
      leaf.moveTo(0, -0.035)
      leaf.lineTo(-0.042, 0.018)
      leaf.quadraticCurveTo(-0.024, 0.046, -0.006, 0.034)
      leaf.lineTo(0, 0.025)
      leaf.lineTo(0.007, 0.034)
      leaf.quadraticCurveTo(0.028, 0.045, 0.042, 0.021)
      leaf.closePath()
    }
    let g: T.BufferGeometry
    if (id === 'snow') g = new T.OctahedronGeometry(0.028)
    else {
      const front = new T.ShapeGeometry(leaf, 4)
      const back = front.clone().rotateY(Math.PI)
      g = mergeGeometries([front, back])!
      front.dispose()
      back.dispose()
    }
    const count = id === 'anime' ? 300 : id === 'autumn' ? 360 : 480
    const mesh = instances(group, g, count, id === 'anime' ? 7 : id === 'autumn' ? 8 : 9)
    const info = g.attributes.aInfo
    const colors =
      id === 'anime'
        ? ['#FFBBD0', '#FFE4EE', '#FFF1D9']
        : id === 'autumn'
          ? ['#F6BE2C', '#EA9824', '#FFDC59', '#D64F24']
          : ['#FFFFFF']
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(
        i,
        m.makeTranslation(
          (hash(i * 3.1) - 0.5) * 15.6,
          hash(i * 5.7) * 3.6,
          (hash(i * 7.3) - 0.5) * 12.2,
        ),
      )
      mesh.setColorAt(i, color(colors[i % colors.length]))
      info.setW(i, hash(i * 17.9))
    }
    mesh.frustumCulled = false
  }

  function buildFleet() {
    // Detailed 6-part 小白龙 campus sightseeing shuttles (body, white canopy, green belt, windshield, wheels, glowing headlights)
    const parts = [
      [0.14, 0.072, 0.34, 0, 0.048, 0, '#F0F3EB'], // Main body
      [0.132, 0.022, 0.3, 0, 0.118, 0, '#FFFBF0'], // Canopy roof
      [0.146, 0.022, 0.32, 0, 0.056, 0, '#1E7A56'], // CDUT green stripe
      [0.115, 0.036, 0.022, 0, 0.088, 0.142, '#224152'], // Windshield
      [0.148, 0.036, 0.24, 0, 0.018, 0, '#22262A'], // Wheel chassis
      [0.105, 0.024, 0.02, 0, 0.044, 0.172, '#FFE07A'], // Glowing headlights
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
      const clean = points.filter((pt, i) => !i || pt[0] !== points[i - 1][0] || pt[1] !== points[i - 1][1])
      if (clean[0][0] === clean[clean.length - 1][0] && clean[0][1] === clean[clean.length - 1][1]) clean.pop()
      return new T.CatmullRomCurve3(
        clean.map(([x, z]) => V([x, 3.6, z])),
        true,
      ).getSpacedPoints(512)
    }
    const eastPath = path(ring)
    routes = [
      { path: eastPath, speed: 0.042, offset: 0 },
      { path: eastPath, speed: 0.042, offset: 0.5 },
      { path: path(west), speed: 0.036, offset: 0.25 },
    ]
    fleet = instances(root, new T.BoxGeometry(), parts.length * routes.length)
    fleet.instanceMatrix.setUsage(T.DynamicDrawUsage)
    fleet.frustumCulled = false
    for (let i = 0; i < fleet.count; i++) fleet.setColorAt(i, color(parts[i % parts.length][6]))
    return parts
  }
  let busParts: ReturnType<typeof buildFleet> | undefined

  function withSampler(create: (kit: Kit) => SurfaceSampler, build: (sampler: SurfaceSampler) => WorldHandle) {
    const sampler = create(k)
    stats.samplerBuilds++
    try {
      return build(sampler)
    } finally {
      // Even a closure retained by an animated world cannot keep the triangle bins alive.
      sampler.dispose()
    }
  }

  // Await code, not construction: a superseded request never allocates a world.
  // The sampler lives on the builder stack only; warm worlds need neither it nor a rebuild.
  async function loadBuilder(id: Exclude<CampusStyleId, 'maquette'>): Promise<() => WorldHandle> {
    switch (id) {
      case 'lego': {
        const [{ buildLegoWorld }, { createSurfaceSampler }] = await Promise.all([
          import('./cdut-world-lego'), import('./cdut-surface-sampler'),
        ])
        return () => withSampler(createSurfaceSampler, sampler => buildLegoWorld(k, sampler, plants, depth))
      }
      case 'snow': {
        const [{ buildSnowWorld }, { createSurfaceSampler }] = await Promise.all([
          import('./cdut-world-snow'), import('./cdut-surface-sampler'),
        ])
        return () => withSampler(createSurfaceSampler, sampler => buildSnowWorld(k, sampler, plants, depth))
      }
      case 'holo': {
        const { buildHoloWorld } = await import('./cdut-world-holo')
        return () => buildHoloWorld(k)
      }
      case 'anime': {
        const { buildAnimeWorld } = await import('./cdut-world-anime')
        return () => buildAnimeWorld(k, plants, depth)
      }
      case 'autumn': {
        const { buildAutumnWorld } = await import('./cdut-world-autumn')
        return () => buildAutumnWorld(k, plants, depth)
      }
      case 'shanshui': {
        const { buildShanshuiWorld } = await import('./cdut-world-shanshui')
        return () => buildShanshuiWorld(k, plants, depth)
      }
      case 'papercut': {
        const { buildPapercutWorld } = await import('./cdut-world-papercut')
        return () => buildPapercutWorld(k, plants, depth)
      }
    }
  }

  function setStyle(id: CampusStyleId, onReady: () => void) {
    const ticket = ++revision
    if (disposed) return
    const cached = worlds.get(id)
    if (id === 'maquette' || cached) {
      activate(id, cached)
      onReady()
      return
    }
    return loadBuilder(id).then((build) => {
      if (ticket !== revision) return
      const w = build()
      if (id === 'anime' || id === 'snow' || id === 'autumn') addParticles(w.group, id)
      w.group.traverse((o) => {
        if (o instanceof T.Mesh && o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = propDepth ??= new T.MeshDepthMaterial()
      })
      if (w.stats) {
        stats.studs = w.stats.studs ?? 0
        stats.roofStuds = w.stats.roofStuds ?? 0
        stats.groundStuds = w.stats.groundStuds ?? 0
        stats.legoBricks = w.stats.bricks ?? 0
      }
      worlds.set(id, w)
      root.add(w.group)
      activate(id, w)
      onReady()
    }).catch((error) => {
      if (ticket === revision) throw error
    })
  }

  function activate(id: CampusStyleId, world?: WorldHandle) {
    if (world?.campusPaint !== active?.campusPaint) {
      for (const mesh of k.meshes) {
        mesh.material = mesh instanceof T.InstancedMesh
          ? world?.campusPaint?.instances ?? k.instanceMaterial
          : world?.campusPaint?.surface ?? k.material
      }
    }
    if (active) active.group.visible = false
    activeId = id
    active = world
    if (active) active.group.visible = true
    // LEGO and Holo completely replace the smooth maquette geometry with true voxel bricks / X-ray CAD wireframes!
    const replacesCampus = id === 'lego' || id === 'holo'
    k.group.visible = !replacesCampus

    // Every non-maquette style replaces smooth maquette spheres with bespoke sculptural 3D foliage
    const customFoliage = id !== 'maquette'
    for (const mesh of k.foliageMeshes) mesh.visible = !customFoliage

    runningBuses = id === 'autumn' || id === 'snow' || id === 'lego'
    if (runningBuses && !fleet) busParts = buildFleet()
    if (fleet) fleet.visible = runningBuses
  }

  function update(time: number, dusk = 0) {
    if (active?.update) active.update(time, dusk)
    if (!runningBuses || !fleet || !busParts) return
    const nParts = busParts.length
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i]
      const n = r.path.length - 1
      const u = ((time * r.speed + r.offset) % 1) * n
      const j = Math.floor(u)
      const a = r.path[j]
      const b = r.path[j + 1]
      const t = u - j
      const angle = Math.atan2(b.x - a.x, b.z - a.z)
      q.setFromEuler(e.set(0, angle, 0))
      for (let h = 0; h < nParts; h++) {
        const part = busParts[h]
        p.set(part[3], part[4], part[5]).applyQuaternion(q)
        p.x += a.x + (b.x - a.x) * t
        p.y += a.y + (activeId === 'lego' ? 0.04 : 0)
        p.z += a.z + (b.z - a.z) * t
        fleet.setMatrixAt(i * nParts + h, m.compose(p, q, size.set(part[0], part[1], part[2])))
      }
    }
    fleet.instanceMatrix.needsUpdate = true
  }

  function dispose(renderer: T.WebGLRenderer) {
    disposed = true
    revision++
    propDepth?.dispose()
    const ownedMats = new Set<T.Material>()
    const ownedTex = new Set<T.Texture>()
    for (const w of worlds.values()) {
      w.textures?.forEach((t) => ownedTex.add(t))
    }
    root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose()
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for (const mat of mats) {
          if (mat && !k.materials.has(mat)) ownedMats.add(mat)
        }
      }
      if (o instanceof T.InstancedMesh) o.dispose()
    })
    for (const mat of ownedMats) {
      // r186 sets this singleton on Standard materials internally, outside
      // the builder's texture list. Release its upload on our exhibit renderer.
      if (mat instanceof T.MeshStandardMaterial && renderer.properties.has(mat)) {
        const props = renderer.properties.get(mat) as { uniforms?: { dfgLUT?: T.IUniform<T.Texture> } }
        const lut = props.uniforms?.dfgLUT?.value
        if (lut) ownedTex.add(lut)
      }
      mat.dispose()
    }
    for (const tex of ownedTex) tex.dispose()
    root.clear()
    worlds.clear()
    routes = []
    active = fleet = busParts = undefined
  }

  return { root, setStyle, update, dispose, stats, builtWorlds: () => [...worlds.keys()] }
}

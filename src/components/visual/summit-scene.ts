import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { gsap } from 'gsap'
import { shadowFilter } from './cdut-lighting'
gsap.ticker.lagSmoothing(0)
import { buildCampus } from './cdut-campus'
import { survey, mapPoint, type P } from './cdut-layout'
import { byId, venues } from './cdut-guide'
import { gateById, gatePoint, angle } from './cdut-gates'
import { V, color } from './cdut-zone-kit'
export type Pin = { id: string; x: number; y: number; reverse: boolean }
export function createScene(
  host: HTMLElement,
  select: (id: string) => void,
  onPins: (pins: Pin[]) => void,
) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    depth: true,
    powerPreference: 'high-performance',
  })
  if (!context) throw new Error('WebGL2 unavailable')
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.13
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  host.appendChild(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-10, 10, 8, -8, 0.1, 150)
  const { k, planting } = buildCampus()
  scene.add(k.group)
  // Own both the ordinary and instanced depth-program variants. Three's
  // internal default shadow material otherwise survives renderer.dispose().
  const depth = new T.MeshDepthMaterial()
  k.meshes.forEach((mesh) => (mesh.customDepthMaterial = depth))
  const fill = new T.HemisphereLight(0xf6fbff, 0xb9bdb4, 1.63),
    sun = new T.DirectionalLight(0xfffaeb, 2.12)
  sun.position.set(-5, 12, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.013
  sun.shadow.bias = -0.00016
  sun.shadow.intensity = 0.47
  const rim = new T.DirectionalLight(0xd5e6ef, 0.55)
  rim.position.set(6, 5, -8)
  scene.add(fill, sun, rim)
  const lights = [
    'museum',
    'waterLib',
    'eastLib',
    'lingnan',
    'ninthTeach',
    'westGate',
    'middleGate',
    'eastGate',
  ].map((id) => {
    const v = byId[id],
      l = new T.PointLight(0xffbd7a, 0, 2.6, 2)
    l.position.copy(V([v.point[0] + 18, 37, v.point[1] + 18]))
    const gate = gateById[id]
    if (gate) {
      const [x, z] = gatePoint(gate, 0, 13)
      l.position.copy(V([x, 18, z]))
      l.distance = 0.72
    }
    l.userData.power = gate ? 0.042 : 0.85
    l.castShadow = false
    scene.add(l)
    return l
  })
  const shadow = new T.ShadowMaterial({ opacity: 0.17, depthWrite: false })
  shadow.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', shadowFilter)
  }
  const plane = new T.Mesh(new T.PlaneGeometry(130, 130), shadow)
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -0.28
  plane.receiveShadow = true
  scene.add(plane)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.13
  controls.minZoom = 0.2
  controls.maxZoom = 110
  controls.maxPolarAngle = Math.PI * 0.46
  controls.minPolarAngle = 0.007
  const flags: T.InstancedMesh[] = []
  const pennant = new T.BufferGeometry()
  pennant.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 1, -0.16, 0.14, 0, -0.6, 0, 1, -0.16, 0.14, 1, -0.4, 0.14, 0, -0.6, 0, 0, -0.6, 0, 1,
        -0.16, 0.14, 0, 0, 0, 0, -0.6, 0, 1, -0.4, 0.14, 1, -0.16, 0.14,
      ],
      3,
    ),
  )
  pennant.computeVertexNormals()
  pennant.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(24), 2))
  for (const [i, g] of [
    new T.CylinderGeometry(0.5, 0.65, 1, 8),
    new T.CylinderGeometry(0.5, 0.5, 1, 8),
    pennant,
    new T.IcosahedronGeometry(0.5, 1),
  ].entries()) {
    g.setAttribute(
      'aInfo',
      new T.InstancedBufferAttribute(
        new Float32Array(venues.length * 4).map((_, j) => (j % 4 === 0 ? -1 : 0)),
        4,
      ),
    )
    const m = new T.InstancedMesh(g, k.instanceMaterial, venues.length)
    m.count = 0
    m.visible = false
    m.frustumCulled = false
    m.receiveShadow = true
    for (let j = 0; j < venues.length; j++)
      m.setColorAt(j, color(['#705B35', '#A37C3C', '#E4AC4F', '#E4BF78'][i]))
    flags.push(m)
    scene.add(m)
  }
  const anchorMisses = new Set<string>()
  const roofAnchors = new Map<string, T.Vector3>()
  // The guide's nominal height is for framing. Seat a brass foot on the actual
  // roof (or bank/plaza for a landscape), accounting for sloped crowns and courts.
  function anchor(id: string) {
    if (roofAnchors.has(id)) return roofAnchors.get(id)!
    const v = byId[id],
      ray = new T.Raycaster(),
      down = new T.Vector3(0, -1, 0)
    let found: T.Vector3 | undefined
    k.group.updateMatrixWorld(true)
    for (const d of [0, 5, 11, 20, 32]) {
      for (let i = 0; i < (d ? 8 : 1); i++) {
        const a = (i * Math.PI) / 4
        ray.set(V([v.point[0] + d * Math.cos(a), 220, v.point[1] + d * Math.sin(a)]), down)
        const hits = ray.intersectObjects(k.meshes, false)
        for (const h of hits) {
          const geo = (h.object as T.Mesh).geometry
          if (geo.attributes.aInfo.getX(h.instanceId ?? h.face?.a ?? 0) === v.index) {
            found = h.point
            break
          }
        }
        if (found) break
      }
      if (found) break
    }
    if (!found) anchorMisses.add(id)
    const p = found || V([v.point[0], v.h, v.point[1]])
    roofAnchors.set(id, p)
    return p
  }
  function palette(clay: boolean, state: Record<string, number>) {
    k.clay.value = +clay
    for (const v of venues) k.states.value[v.index] = state[v.id] || 0
    let count = 0
    if (clay)
      for (const v of venues.filter((v) => state[v.id] === 2)) {
        const pt = anchor(v.id),
          x = pt.x * 115 + 980,
          z = pt.z * 115 + 840,
          y = pt.y * 115
        const parts = [
          [y + 1, 4, 2, 4],
          [y + 11, 1.3, 22, 1.3],
          [y + 21, 13, 14, 13],
          [y + 23, 2.4, 2.4, 2.4],
        ]
        parts.forEach(([h, w, hh, d], i) =>
          flags[i].setMatrixAt(
            count,
            new T.Matrix4().compose(
              V([x, h, z]),
              new T.Quaternion(),
              new T.Vector3(w / 115, hh / 115, d / 115),
            ),
          ),
        )
        count++
      }
    flags.forEach((m) => {
      m.count = count
      m.visible = count > 0
      m.instanceMatrix.needsUpdate = true
    })
  }
  let queuedPins = true
  let shot = 'all',
    w = 1,
    h = 1,
    raf = 0,
    active = true,
    moodTween: gsap.core.Tween | undefined,
    flight: gsap.core.Tween | undefined
  const perimeter = survey.perimeter.map((p) => V([p[0], 0, p[1]]))
  function framing(direction: T.Vector3) {
    const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), direction).normalize(),
      up = new T.Vector3().crossVectors(direction, right).normalize()
    const xs = perimeter.map((p) => p.dot(right)),
      ys = perimeter.map((p) => p.dot(up)),
      width = Math.max(...xs) - Math.min(...xs),
      height = Math.max(...ys) - Math.min(...ys)
    const target = right
      .multiplyScalar((Math.max(...xs) + Math.min(...xs)) / 2)
      .add(up.multiplyScalar((Math.max(...ys) + Math.min(...ys)) / 2))
    const span = Math.max((width / (w / h)) * (w < 520 ? 1.075 : 1.11), height * (w < 520 ? 1.34 : 1.4))
    return { span, target }
  }
  function fly(id: string, instant = false) {
    shot = id
    flight?.kill()
    flight = undefined
    queuedPins = true
    const v = byId[id],
      top = id === 'overhead'
    let dir = w / h < 0.85 ? new T.Vector3(0.93, 1.48, -0.75) : new T.Vector3(0.56, 0.98, 0.93)
    if (top) dir.set(0, 1, 0.003)
    if (id === 'eastLib' || id === 'lingnan') dir.set(-0.89, 0.83, -1.03)
    if (id === 'museum') dir.set(1.04, 0.93, 0.51)
    if (id === 'waterLib' || id === 'yanLake') dir.set(0.94, 0.82, 0.4)
    const gate = gateById[id]
    if (gate) {
      const a = angle(gate),
        skew = id === 'westGate' ? -0.23 : id === 'backGate' ? -0.42 : 0.32
      dir.set(
        -Math.sin(a) + skew * Math.cos(a),
        id === 'backGate' ? 0.92 : 0.52,
        Math.cos(a) + skew * Math.sin(a),
      )
    }
    dir.normalize()
    const f = framing(dir)
    let target = f.target,
      span = f.span
    if (v || gate) {
      let p: P = v?.point ?? gate!.point
      if (id === 'museum') p = [743, 485]
      if (id === 'waterLib' || id === 'yanLake') p = [566, 941]
      if (id === 'eastLib') p = [1380, 686]
      target = V([p[0], (v?.h ?? 6) * 0.39, p[1]])
      span =
        ((id === 'museum' ? 261 : id === 'waterLib' || id === 'yanLake' ? 252 : (v?.span ?? 30)) / 115) *
        Math.max(1, 0.96 / (w / h))
      if (gate) {
        // West's long single-storey flanks frame a much smaller central group.
        const width = id === 'westGate' ? 51 : gate.width
        span = Math.max(width * 0.43, (width * 1.18) / (w / h), 14) / 115
        if (id === 'westGate') {
          const [x, z] = gatePoint(gate, 2.4, 1)
          target = V([x, 7.7, z])
        }
      }
    }
    const start = camera.position.clone(),
      t0 = controls.target.clone(),
      // Orthographic scale is independent of eye distance. Put the visitor
      // at the entrance, not kilometres behind the west-bank teaching blocks.
      end = target.clone().addScaledVector(dir, gate ? Math.max(0.34, (gate.width * 1.6) / 115) : 24),
      z0 = camera.zoom,
      z1 = 10 / span
    const draw = (t: number) => {
      camera.position.lerpVectors(start, end, t)
      controls.target.lerpVectors(t0, target, t)
      camera.zoom = z0 + (z1 - z0) * t
      camera.updateProjectionMatrix()
      controls.update()
    }
    if (instant) {
      draw(1)
      return
    }
    const phase = { t: 0 }
    flight = gsap.to(phase, {
      t: 1,
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.92,
      ease: 'power3.inOut',
      onUpdate: () => draw(phase.t),
    })
  }
  function resize() {
    w = host.clientWidth
    h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.top = 5
    camera.bottom = -5
    camera.left = (-5 * w) / h
    camera.right = (5 * w) / h
    camera.setViewOffset(w, h, 0, h > 220 ? -Math.min(32, h * 0.04) : 0, w, h)
    camera.updateProjectionMatrix()
    fly(shot, true)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  const pins = () => {
    if (!w || !h) return
    const ids = shot === 'all' || shot === 'overhead' ? ['museum', 'waterLib', 'eastLib'] : [shot]
    const o = new T.Vector3().project(camera),
      n = new T.Vector3(0, 0, -1).project(camera)
    const compass = Math.atan2((n.x - o.x) * w, (n.y - o.y) * h)
    host.closest<HTMLElement>('.canvas-field')?.style.setProperty('--bearing', compass + 'rad')
    const rect = host.getBoundingClientRect(),
      field = host.closest('.canvas-field')!.getBoundingClientRect()
    onPins(
      ids
        .filter((id) => byId[id])
        .map((id) => {
          const p = anchor(id).clone()
          p.y += gateById[id] ? 0.002 : 0.04
          p.project(camera)
          return {
            id,
            reverse: (p.x * 0.5 + 0.5) * w > w - 112,
            x: (p.x * 0.5 + 0.5) * w + rect.left - field.left,
            y: (0.5 - p.y * 0.5) * h + rect.top - field.top - 14,
          }
        }),
    )
  }
  controls.addEventListener('change', () => {
    queuedPins = true
  })
  controls.addEventListener('start', () => flight?.kill())
  const mood = { v: 0 }
  function twilight(tw: boolean, instant = false) {
    moodTween?.kill()
    moodTween = gsap.to(mood, {
      v: +tw,
      duration: instant ? 0 : 1.15,
      ease: 'power2.inOut',
      onUpdate() {
        const v = mood.v
        k.dusk.value = v
        fill.intensity = 1.63 - 1.12 * v
        fill.color.copy(color('#F6FBFF')).lerp(color('#95A9D5'), v)
        fill.groundColor.copy(color('#B9BDB4')).lerp(color('#706B83'), v)
        sun.intensity = 2.12 - 1.46 * v
        sun.color.copy(color('#FFFAEB')).lerp(color('#F0BC96'), v)
        rim.intensity = 0.55 + 0.24 * v
        rim.color.copy(color('#D5E6EF')).lerp(color('#8BAAE3'), v)
        shadow.opacity = 0.17 + 0.16 * v
        lights.forEach((l) => (l.intensity = l.userData.power * v))
      },
    })
  }
  const ray = new T.Raycaster(),
    down = [0, 0]
  function start(e: PointerEvent) {
    down[0] = e.clientX
    down[1] = e.clientY
  }
  function click(e: PointerEvent) {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || e.button !== 0) return
    const r = host.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - r.left) / w) * 2 - 1, 1 - ((e.clientY - r.top) / h) * 2),
      camera,
    )
    const hit = ray.intersectObjects(k.meshes, false)[0]
    if (!hit) return
    const g = (hit.object as T.Mesh).geometry,
      a = g.attributes.aInfo,
      index = hit.instanceId ?? (hit.face?.a || 0),
      owner = a.getX(index)
    if (owner > 0) select(venues[owner - 1].id)
  }
  renderer.domElement.addEventListener('pointerdown', start)
  renderer.domElement.addEventListener('pointerup', click)
  // Never queue several expensive full-DPR frames behind a busy mobile/software GPU.
  const gl = renderer.getContext() as WebGL2RenderingContext
  let fence: WebGLSync | null = null
  const t0 = performance.now()
  let prev = 0
  function tick(t: number) {
    if (!active) return
    raf = requestAnimationFrame(tick)
    if (t - prev < 30) return
    if (fence) {
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return
      gl.deleteSync(fence)
      fence = null
    }
    prev = t
    k.clock.value = (t - t0) / 1000
    controls.update()
    renderer.render(scene, camera)
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    if (queuedPins) {
      pins()
      queuedPins = false
    }
  }
  renderer.render(scene, camera)
  pins()
  raf = requestAnimationFrame(tick)
  function metrics() {
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      programs: renderer.info.programs?.length,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }
  }
  function dispose() {
    if (!active) return metrics()
    active = false
    if (fence) gl.deleteSync(fence)
    cancelAnimationFrame(raf)
    observer.disconnect()
    controls.dispose()
    flight?.kill()
    moodTween?.kill()
    renderer.domElement.removeEventListener('pointerdown', start)
    renderer.domElement.removeEventListener('pointerup', click)
    k.dispose()
    depth.dispose()
    for (const m of flags) {
      m.geometry.dispose()
      m.dispose()
    }
    shadow.dispose()
    plane.geometry.dispose()
    sun.shadow.dispose()
    scene.clear()
    renderer.dispose()
    renderer.domElement.remove()
    return metrics()
  }
  return {
    fly,
    twilight,
    palette,
    planting,
    audit: () => ({
      seated: roofAnchors.size - anchorMisses.size,
      missed: [...anchorMisses],
      flags: flags[0].count,
      pointLights: lights.length,
      shadowPointLights: lights.filter((l) => l.castShadow).length,
    }),
    metrics,
    dispose,
    pose: () => ({
      shot,
      zoom: camera.zoom,
      target: controls.target.toArray(),
      flight: flight?.progress() ?? 1,
      twilight: mood.v,
    }),
    zoom: (factor: number) => {
      flight?.kill()
      camera.zoom = T.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom)
      camera.updateProjectionMatrix()
      controls.update()
      queuedPins = true
    },
    render: () => renderer.render(scene, camera),
  }
}
export type CampusScene = ReturnType<typeof createScene>

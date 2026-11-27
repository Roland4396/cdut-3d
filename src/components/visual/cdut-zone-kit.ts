import * as T from 'three'
import { studioLight } from './cdut-lighting'
import { at, center, mapPoint, type P, type Ring } from './cdut-layout'
import { byId, venues } from './cdut-guide'
export type Pt3 = [number, number, number] // survey x, elevation above grade in 1/115 units, survey y
type Surface = { p: number[]; c: number[]; uv: number[]; info: number[] }
type Stamp = { m: T.Matrix4; c: T.Color; info: number[] }
export const grade = 1.5
export const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return v - Math.floor(v)
}
const colorCache = new Map<string, T.Color>()
export function color(s: string) {
  if (!colorCache.has(s)) colorCache.set(s, new T.Color(s))
  return colorCache.get(s)!
}
export function scaleRing(r: Ring, c: P, s: number): Ring {
  return r.map((p) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s])
}
export const V = (p: Pt3) => new T.Vector3((p[0] - 980) / 115, p[1] / 115, (p[2] - 840) / 115)
export const xyz = (p: P, h: number): Pt3 => [p[0], h, p[1]]
const cell = (x: number, z: number) => Math.floor((x - 100) / 325) + 6 * Math.floor((z - 150) / 315)
const none: P = [0, 0]

/** All architecture passes through a common material schedule. Spatial cells keep
 * close-up frustum culling useful; states are uniform data, never cloned materials. */
export class Kit {
  group = new T.Group()
  owner = ''
  surfaces = new Map<string, Surface>()
  stamps = new Map<string, Stamp[]>()
  meshes: T.Mesh[] = []
  inscriptions: {
    x: number
    z: number
    y: number
    w: number
    h: number
    a: number
    tag: number
    paint: (ctx: CanvasRenderingContext2D) => void
  }[] = []
  solids = new Map<string, T.BufferGeometry>()
  material = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  instanceMaterial = new T.MeshLambertMaterial()
  dusk = { value: 0 }
  clay = { value: 0 }
  clock = { value: 0 }
  states = { value: new Float32Array(venues.length + 1) }
  owned = new Set<T.BufferGeometry>()
  materials = new Set<T.Material>()
  textures = new Set<T.Texture>()
  constructor() {
    this.install(this.material)
    this.install(this.instanceMaterial)
    this.solids.set('box', new T.BoxGeometry())
    this.solids.set('round', new T.CylinderGeometry(0.5, 0.5, 1, 32))
    this.solids.set('oct', new T.CylinderGeometry(0.5, 0.5, 1, 8))
    this.solids.set('cone', new T.ConeGeometry(0.5, 1, 8))
    this.solids.set('leaf', new T.IcosahedronGeometry(0.5, 1))
    this.solids.set('dome', new T.SphereGeometry(0.5, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2))
  }
  install(mat: T.MeshLambertMaterial) {
    this.materials.add(mat)
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        uTw: this.dusk,
        uClay: this.clay,
        uTime: this.clock,
        uVisit: this.states,
      })
      s.vertexShader =
        'attribute vec4 aInfo; varying vec4 vInfo; varying vec2 vGrid;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvInfo=aInfo; vGrid=uv;',
        )
      s.fragmentShader =
        `uniform float uTw,uClay,uTime; uniform float uVisit[${this.states.value.length}]; varying vec4 vInfo; varying vec2 vGrid;\n` +
        studioLight(s.fragmentShader).replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    int owner=clamp(int(vInfo.x+.5),0,${venues.length});
    float state=uVisit[owner]; float neutral=uClay*float(state<1.5 && vInfo.x>=0.);
    vec3 pigment=diffuseColor.rgb; float emission=0.; float relief=1.;
    if(vInfo.y>.5 && vInfo.y<4.5){
      vec2 f=fract(vGrid), fw=clamp(fwidth(vGrid)*.6,vec2(.012),vec2(.24));
      float wide=vInfo.y<1.5?.33:(vInfo.y<2.5?.44:.38);
      float window=(1.-smoothstep(wide-fw.x,wide+fw.x,abs(f.x-.5)))*(1.-smoothstep(.30-fw.y,.30+fw.y,abs(f.y-.52)));
      float bar=(1.-smoothstep(.015,.035+fw.x,abs(f.x-.5)))*.35;
      vec3 pane=mix(vec3(.064,.114,.125),vec3(.16,.25,.26),f.y);
      float lit=step(.45,fract(sin(dot(floor(vGrid)+vInfo.w,vec2(12.9898,78.233)))*4375.5453));
      if(vInfo.y>3.5)pane=vec3(.033,.094,.13);
      pigment=mix(pigment,pane,window*(1.-bar)); emission=window*(1.-bar)*lit;
      relief=mix(1.,.77,window*(1.-bar));
    }else if(vInfo.y>4.5 && vInfo.y<5.5){emission=1.;}
    else if(vInfo.y>5.5 && vInfo.y<6.5){
      float wave=.5+.5*sin(vGrid.x*5.+vGrid.y*17.+uTime*.8+sin(vGrid.y*7.-uTime*.6));
      pigment=mix(pigment,vec3(.006,.026,.026),uTw)*(.93+.11*wave);
    }
    if(vInfo.y>6.5){
      vec2 panelUV=vGrid/vec2(4.3,2.9);panelUV.x+=.5*mod(floor(panelUV.y),2.);
      vec2 f=fract(panelUV),fw=max(fwidth(panelUV),vec2(.005));
      vec2 seam=1.-smoothstep(vec2(.0),fw*.7+.035,min(f,1.-f));
      pigment*=1.-.19*max(seam.x,seam.y)*(1.-smoothstep(.35,1.5,max(fw.x,fw.y)));
      float vein=abs(fract((vGrid.y-.8*vGrid.x+vInfo.w*2.)/36.)-.5);
      vec2 grain=vGrid*vec2(.96,.71);
      float aperture=(1.-smoothstep(.11,.28+.4*fwidth(grain.x),length(fract(grain)-.5)))*(1.-smoothstep(.025,.145,vein));
      pigment*=1.-aperture*.65;emission=aperture;
    }
    vec3 clayPigment=mix(vec3(.82,.80,.75),vec3(.30,.58,.49),step(.5,state));
    diffuseColor.rgb=mix(pigment,clayPigment*relief,neutral);
    totalEmissiveRadiance+=mix(vec3(1.,.405,.127)*.92,vec3(1.,.66,.32)*1.5,step(4.5,vInfo.y))*emission*uTw*(1.-neutral);
   `,
        )
    }
  }
  get tag() {
    return byId[this.owner]?.index || 0
  }
  part(key: string) {
    let b = this.surfaces.get(key)
    if (!b) {
      b = { p: [], uv: [], c: [], info: [] }
      this.surfaces.set(key, b)
    }
    return b
  }
  tri(a: Pt3, b: Pt3, c: Pt3, hex: string, kind = 0, uv: P[] = [none, none, none], seed = 0) {
    const batch = this.part(String(cell(a[0], a[2])))
    const co = color(hex)
    for (const [i, p] of [a, b, c].entries()) {
      batch.p.push((p[0] - 980) / 115, p[1] / 115, (p[2] - 840) / 115)
      batch.uv.push(...uv[i])
      batch.c.push(co.r, co.g, co.b)
      batch.info.push(this.tag, kind, 0, seed)
    }
  }
  cap(r: Ring, h: number, hex: string, holes: Ring[] = [], kind = 0) {
    if (r.length < 3) return
    const v = (p: P) => new T.Vector2(p[0], -p[1])
    const points = [...r, ...holes.flat()]
    for (const ids of T.ShapeUtils.triangulateShape(
      r.map(v),
      holes.map((rr) => rr.map(v)),
    )) {
      const [a, b, c] = ids.map((i) => points[i])
      this.tri(
        xyz(a, h),
        xyz(b, h),
        xyz(c, h),
        hex,
        kind,
        [a, b, c].map((p) => [p[0] / 30, p[1] / 30]),
      )
    }
  }
  walls(r: Ring, lo: number, hi: number, hex: string, floors = 0, bay = 7, kind = 1) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i],
        b = r[(i + 1) % r.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l < 0.02) continue
      const m = Math.max(1, Math.round(l / bay)),
        f = floors
      const uv: P[] = [
          [0, 0],
          [m, 0],
          [m, f],
          [0, f],
        ],
        p = [xyz(a, lo), xyz(b, lo), xyz(b, hi), xyz(a, hi)]
      const seed = Math.floor(a[0] + b[1])
      this.tri(p[0], p[1], p[2], hex, f ? kind : 0, [uv[0], uv[1], uv[2]], seed)
      this.tri(p[0], p[2], p[3], hex, f ? kind : 0, [uv[0], uv[2], uv[3]], seed)
    }
  }
  solid(
    r: Ring,
    lo: number,
    hi: number,
    wall: string,
    roof = wall,
    holes: Ring[] = [],
    floors = 0,
    bay = 7,
    kind = 1,
  ) {
    this.walls(r, lo, hi, wall, floors, bay, kind)
    for (const q of holes) this.walls(q, lo, hi, wall, floors, bay, kind)
    this.cap(r, hi, roof, holes)
  }
  stamp(
    key: string,
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    angle = 0,
    kind = 0,
    q?: T.Quaternion,
  ) {
    if (Math.min(w, h, d) <= 0) return
    const rot = q || new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -angle)
    const mat = new T.Matrix4().compose(V([x, y, z]), rot, new T.Vector3(w / 115, h / 115, d / 115)),
      k = key + ':' + cell(x, z)
    if (!this.stamps.has(k)) this.stamps.set(k, [])
    this.stamps.get(k)!.push({ m: mat, c: color(hex), info: [this.tag, kind, 0, 0] })
  }
  box(x: number, z: number, base: number, w: number, h: number, d: number, hex: string, a = 0, kind = 0) {
    this.stamp('box', x, z, base + h / 2, w, h, d, hex, a, kind)
  }
  cyl(
    x: number,
    z: number,
    base: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    key = 'round',
    a = 0,
  ) {
    this.stamp(key, x, z, base + h / 2, w, h, d, hex, a)
  }
  rod(a: Pt3, b: Pt3, w: number, hex: string, mode = 0) {
    const A = V(a),
      B = V(b),
      dir = B.clone().sub(A),
      q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize())
    this.stamp(
      'box',
      (a[0] + b[0]) / 2,
      (a[2] + b[2]) / 2,
      (a[1] + b[1]) / 2,
      w,
      dir.length() * 115,
      w,
      hex,
      0,
      mode,
      q,
    )
  }
  strip(r: Ring, y: number, width: number, hex: string, closed = false) {
    const p = closed ? [...r, r[0]] : r
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (!l) continue
      this.box(
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        y - 0.25,
        l + 0.15,
        0.25,
        width,
        hex,
        Math.atan2(b[1] - a[1], b[0] - a[0]),
      )
    }
  }
  sign(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    a: number,
    label: string,
    bg: string,
    ink: string,
  ) {
    this.inscribe(x, z, y, w, h, a, (ctx) => {
      ctx.scale(1, 512 / 160)
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 1024, 160)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = ink
      ctx.font = 'bold ' + (label.length > 14 ? '51px sans-serif' : '105px "Noto Serif CJK SC",serif')
      ctx.fillText(label, 512, 83, 990)
    })
  }
  inscribe(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    a: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ) {
    this.inscriptions.push({ x, z, y, w, h, a, tag: this.tag, paint })
  }
  private finishInscriptions() {
    // One texture, one mesh and one stable shader for every sign in the atlas.
    const list = this.inscriptions,
      cols = 4,
      rows = Math.ceil(list.length / cols)
    const c = document.createElement('canvas')
    c.width = cols * 1024
    c.height = rows * 512
    const ctx = c.getContext('2d')!,
      p: number[] = [],
      uv: number[] = [],
      tags: number[] = []
    list.forEach(({ x, z, y, w, h, a, tag, paint }, i) => {
      const col = i % cols,
        row = Math.floor(i / cols)
      ctx.save()
      // Leave an unpainted gutter around each cell: minified blue plaques
      // must not bleed a blue rule under lettering in the adjacent row.
      ctx.translate(col * 1024 + 32, row * 512 + 32)
      ctx.scale(960 / 1024, 448 / 512)
      ctx.beginPath()
      ctx.rect(0, 0, 1024, 512)
      ctx.clip()
      paint(ctx)
      ctx.restore()
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        const q = at(x, z, a, (u - 0.5) * w, 0)
        p.push(...V(xyz(q, y + (v - 0.5) * h)).toArray())
        uv.push(
          (col * 1024 + 32.5 + u * 959) / c.width,
          1 - (row * 512 + 32.5 + (1 - v) * 447) / c.height,
        )
        tags.push(tag)
      }
    })
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    this.textures.add(tex)
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
    mat.forceSinglePass = true
    this.materials.add(mat)
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uClay: this.clay, uVisit: this.states })
      s.vertexShader =
        'attribute float aTag; varying float vTag;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag=aTag;')
      s.fragmentShader =
        `uniform float uClay,uVisit[${this.states.value.length}]; varying float vTag;\n` +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          if(uClay>.5 && uVisit[int(vTag+.5)]<1.5)diffuseColor.rgb=mix(vec3(.82,.80,.75),vec3(.30,.58,.49),step(.5,uVisit[int(vTag+.5)]));`,
        )
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('aTag', new T.Float32BufferAttribute(tags, 1))
    this.owned.add(geo)
    this.group.add(new T.Mesh(geo, mat))
    list.length = 0
  }
  finish() {
    this.finishInscriptions()
    for (const [key, s] of this.surfaces) {
      const g = new T.BufferGeometry()
      for (const [name, arr, n] of [
        ['position', s.p, 3],
        ['color', s.c, 3],
        ['uv', s.uv, 2],
        ['aInfo', s.info, 4],
      ] as const)
        g.setAttribute(name, new T.Float32BufferAttribute(arr, n))
      g.computeVertexNormals()
      this.owned.add(g)
      const mesh = new T.Mesh(g, this.material)
      this.add(mesh)
    }
    for (const [key, arr] of this.stamps) {
      const g = this.solids.get(key.split(':')[0])!.clone()
      this.owned.add(g)
      g.setAttribute(
        'aInfo',
        new T.InstancedBufferAttribute(new Float32Array(arr.flatMap((x) => x.info)), 4),
      )
      const mesh = new T.InstancedMesh(g, this.instanceMaterial, arr.length)
      arr.forEach((x, i) => {
        mesh.setMatrixAt(i, x.m)
        mesh.setColorAt(i, x.c)
      })
      this.add(mesh)
    }
    this.stamps.clear()
    this.surfaces.clear()
  }
  add(mesh: T.Mesh) {
    mesh.castShadow = mesh.receiveShadow = true
    this.group.add(mesh)
    this.meshes.push(mesh)
  }
  dispose() {
    for (const m of this.meshes) if (m instanceof T.InstancedMesh) m.dispose()
    for (const g of [...this.owned, ...this.solids.values()]) g.dispose()
    for (const m of this.materials) m.dispose()
    for (const t of this.textures) t.dispose()
    this.group.clear()
  }
}

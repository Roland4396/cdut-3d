import * as T from 'three'
import { buildWave } from './cdut-build-wave'
import { inkEdges } from './cdut-ink-edges'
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
 * close-up frustum culling useful; states and styles are uniform data, never cloned materials.
 * Semantic surface layer in aInfo.z: 0=arch, 1=foliage, 2=plinth, 3=turf, 4=road, 5=water. */
export class Kit {
  group = new T.Group()
  owner = ''
  layer = 0
  surfaces = new Map<string, Surface>()
  stamps = new Map<string, Stamp[]>()
  meshes: T.Mesh[] = []
  foliageMeshes: T.Mesh[] = []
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
  printMaterial!: T.MeshBasicMaterial
  instanceMaterial = new T.MeshLambertMaterial()
  dusk = { value: 0 }
  clay = { value: 0 }
  clock = { value: 0 }
  style = { value: 0 }
  build = { value: 1 }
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
        uStyle: this.style,
        uBuild: this.build,
        uVisit: this.states,
      })
      s.vertexShader =
        'uniform float uStyle,uBuild,uTime; attribute vec4 aInfo;\n#ifndef USE_INSTANCING\nattribute vec3 aEdge;\n#endif\nvarying vec3 vEdge; varying vec4 vInfo; varying vec2 vGrid; varying vec3 vWorldPos; varying vec3 vWorldNormal; varying float vBuildVis;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vInfo=aInfo; vGrid=uv;
          vec4 _wpLocal=vec4(transformed,1.0);
          #ifdef USE_INSTANCING
            _wpLocal=instanceMatrix*_wpLocal;
            vEdge=vec3(1.);
          #else
            vEdge=aEdge;
          #endif
          vec4 _wp=modelMatrix*_wpLocal;
          vWorldPos=_wp.xyz;
          vWorldNormal=transformNormalByInverseViewMatrix(transformedNormal,viewMatrix);
          ${buildWave}
          if(aInfo.z>=7.){
            // Immutable seeds: no per-frame particle matrices or CPU uploads.
            float phase=aInfo.w*6.283185, snow=step(8.5,aInfo.z);
            float spin=uTime*(1.8-snow)+phase;
            float sn=sin(spin),cs=cos(spin);
            transformed.xy=mat2(cs,sn,-sn,cs)*transformed.xy;
            transformed.z+=transformed.x*sin(spin*.7);
            transformed.x+=sin(uTime*.8+phase)*.34;
            transformed.z+=cos(uTime*.65+phase)*.29;
            #ifdef USE_INSTANCING
              // Wrap the centre, not individual vertices across the fall seam.
              float cy=instanceMatrix[3].y;
              transformed.y+=mod(cy-uTime*(.18+.24*aInfo.w),3.)+.12-cy;
            #endif
          }else if((uStyle>2.5 && uStyle<3.5) || (uStyle>5.5 && uStyle<6.5)){
            if(aInfo.z>.5 && aInfo.z<1.5){
              float _sway=sin(uTime*1.8+_wp.x*2.4+_wp.z*1.9)*.012;
              #ifdef USE_INSTANCING
                transformed.x+=_sway/max(length(instanceMatrix[0].xyz),.05);
              #else
                transformed.x+=_sway;
              #endif
            }
          }`,
        )
      s.fragmentShader =
        `uniform float uTw,uClay,uTime,uStyle,uBuild; uniform float uVisit[${this.states.value.length}]; varying vec3 vEdge; varying vec4 vInfo; varying vec2 vGrid; varying vec3 vWorldPos; varying vec3 vWorldNormal; varying float vBuildVis;\n` +
        studioLight(s.fragmentShader).replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    if(uStyle>.5 && uStyle<1.5 && uBuild<.999 && vBuildVis<.04) discard;
    int owner=clamp(int(vInfo.x+.5),0,${venues.length});
    float state=uVisit[owner]; float neutral=uClay*float(state<1.5 && vInfo.x>=0.);
    vec3 pigment=diffuseColor.rgb; float emission=0.; float relief=1.;
    float layerId=vInfo.z;
    if(vInfo.y>.5 && vInfo.y<4.5){
      vec2 f=fract(vGrid), fw=clamp(fwidth(vGrid)*.6,vec2(.012),vec2(.24));
      float wide=vInfo.y<1.5?.33:(vInfo.y<2.5?.44:.38);
      float window=(1.-smoothstep(wide-fw.x,wide+fw.x,abs(f.x-.5)))*(1.-smoothstep(.30-fw.y,.30+fw.y,abs(f.y-.52)));
      float bar=(1.-smoothstep(.015,.035+fw.x,abs(f.x-.5)))*.35;
      vec3 pane=mix(vec3(.064,.114,.125),vec3(.16,.25,.26),f.y);
      float lit=step(.45,fract(sin(dot(floor(vGrid)+max(vInfo.w,0.),vec2(12.9898,78.233)))*4375.5453));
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

    vec3 extraEmit=vec3(0.);
    vec3 wN=normalize(vWorldNormal);
    #ifdef DOUBLE_SIDED
      wN*=gl_FrontFacing?1.:-1.;
    #endif
    float ridge=0.;
    if(uStyle>1.5 && uStyle<5.5){
      #ifdef USE_INSTANCING
        vec2 local=min(vGrid,1.-vGrid)/max(fwidth(vGrid),vec2(.00001));
        ridge=(1.-smoothstep(.15,1.05,min(local.x,local.y)))*float(vInfo.w<-.5);
      #else
        vec3 edge=vEdge/max(fwidth(vEdge),vec3(.00001));
        ridge=1.-smoothstep(.10,1.15,min(edge.x,min(edge.y,edge.z)));
      #endif
    }
    float luma=dot(pigment,vec3(.299,.587,.114));

    if(layerId>=6.){
      if(layerId>=7.) extraEmit+=pigment*.38;
    }else if(uStyle>.5 && uStyle<1.5){
      // 1. LEGO Architecture Brick Edition
      pigment=clamp(mix(vec3(luma),pigment,1.42),0.,1.);
      if(layerId>1.5 && layerId<2.5){
        // Black LEGO Architecture display baseplate
        pigment=vec3(.045,.052,.062);
      }else if(layerId>2.5 && layerId<3.5){
        // Classic vibrant LEGO bright green baseplate with subtle stud grid shading
        pigment=mix(vec3(.08,.36,.15),vec3(.14,.46,.19),clamp(luma*1.1,0.,1.));
        vec2 su=fract(vWorldPos.xz*9.5)-.5;
        float studRing=1.-smoothstep(.22,.34,length(su));
        pigment*=mix(.94,1.09,studRing);
      }else if(layerId>3.5 && layerId<4.5){
        // LEGO dark bluish grey road plates
        pigment=mix(vec3(.22,.24,.26),vec3(.34,.36,.38),smoothstep(.35,.75,luma));
      }else if(vInfo.y>5.5 && vInfo.y<6.5){
        // Translucent 1x1 trans-light-blue LEGO stud tiles for Yan Lake & Dongfeng Canal
        vec2 tileUV=vWorldPos.xz*11.0;
        vec2 tf=fract(tileUV);
        float tileEdge=1.-smoothstep(.02,.08,min(min(tf.x,1.-tf.x),min(tf.y,1.-tf.y)));
        float studDot=1.-smoothstep(.18,.30,length(tf-.5));
        float shimmer=.5+.5*sin(floor(tileUV.x)*1.7+floor(tileUV.y)*2.3+uTime*1.4);
        pigment=mix(vec3(.04,.34,.62),vec3(.16,.66,.92),.45+.35*shimmer);
        pigment=mix(pigment,vec3(.65,.92,1.0),studDot*.24);
        pigment*=1.-tileEdge*.28;
        extraEmit+=vec3(.04,.22,.36)*uTw*(.4+.4*shimmer);
      }else{
        // Stacked LEGO brick courses + vertical brick joints on walls
        float courseY=fract(vWorldPos.y*42.0);
        float courseSeam=1.-smoothstep(.0,.12,min(courseY,1.-courseY));
        float rowIdx=floor(vWorldPos.y*42.0);
        float brickX=fract((vWorldPos.x+vWorldPos.z)*13.0+.5*mod(rowIdx,2.));
        float vertSeam=1.-smoothstep(.0,.06,min(brickX,1.-brickX));
        float wallMask=1.-smoothstep(.65,.88,abs(wN.y));
        pigment*=1.-wallMask*max(courseSeam*.16,vertSeam*.11);
        // Subtle top-plate stud grid on flat LEGO roofs
        vec2 ru=fract(vWorldPos.xz*10.5)-.5;
        float topStud=smoothstep(.75,.95,wN.y)*(1.-smoothstep(.20,.32,length(ru)));
        pigment*=1.+topStud*.08;
      }
      pigment*=1.-ridge*.16;
    }else if(uStyle>1.5 && uStyle<2.5){
      // 2. Song Dynasty Blue-Green Shan-Shui Ink Scroll (千里江山图)
      float paperGrain=fract(sin(dot(floor(vWorldPos.xz*38.0),vec2(12.9898,78.233)))*43758.5453);
      vec3 xuan=vec3(.86,.82,.72)*(0.96+0.06*paperGrain);
      float wash=.5+.5*sin(vWorldPos.x*.85+sin(vWorldPos.z*.75)*1.4);
      if(layerId>1.5 && layerId<2.5){
        pigment=mix(vec3(.19,.28,.31),vec3(.74,.67,.54),smoothstep(-.28,.01,vWorldPos.y));
      }else if(layerId>2.5 && layerId<3.5){
        // Azurite & malachite mineral wash over Xuan paper
        pigment=mix(vec3(.12,.36,.28),vec3(.075,.27,.32),wash);
        pigment=mix(pigment,xuan,.13);
      }else if(layerId>.5 && layerId<1.5){
        // Mineral green & azurite pine/camphor foliage with gold-leaf sunlit rim
        pigment=mix(vec3(.024,.16,.135),vec3(.12,.34,.245),wash);
        pigment=mix(pigment,vec3(.82,.68,.36),smoothstep(.65,.95,wN.y)*.22);
      }else if(layerId>3.5 && layerId<4.5){
        pigment=mix(xuan,vec3(.65,.60,.51),.45);
      }else if(vInfo.y>5.5 && vInfo.y<6.5){
        // Song ink-wash water with delicate calligraphic wave lines
        float ripple=abs(sin(vWorldPos.x*14.0+sin(vWorldPos.z*7.5+uTime*.55)*1.8));
        float line=1.-smoothstep(.04,.16,ripple);
        pigment=mix(vec3(.36,.57,.52),vec3(.13,.33,.35),line*.45+uTw*.35);
      }else{
        // Architecture in ochre, indigo-slate and silk ivory
        float warm=clamp(pigment.r-pigment.b,0.,1.);
        vec3 ochre=vec3(.68,.37,.24);
        vec3 indigo=vec3(.11,.22,.26);
        pigment=mix(mix(indigo,xuan,smoothstep(.15,.72,luma)),ochre,smoothstep(.06,.26,warm));
        pigment=mix(pigment,vec3(.84,.69,.38),smoothstep(.75,.98,wN.y)*.14);
      }
      float inkEdge=smoothstep(.18,.58,ridge);
      pigment=mix(pigment,vec3(.09,.13,.13),inkEdge*.52);
      pigment=mix(pigment,xuan*.98,.035);
    }else if(uStyle>2.5 && uStyle<3.5){
      // 3. Shinkai / Ghibli Cel-Shaded Anime Diorama
      pigment=clamp(mix(vec3(luma),pigment,1.34),0.,1.);
      if(layerId>2.5 && layerId<3.5){
        pigment=mix(vec3(.26,.64,.30),vec3(.44,.76,.34),smoothstep(.25,.65,luma));
      }else if(vInfo.y>5.5 && vInfo.y<6.5){
        // Sparkling anime cerulean / kataware-doki sunset water
        float glint=pow(max(0.,sin(vWorldPos.x*22.+uTime*1.9)*sin(vWorldPos.z*24.-uTime*1.5)),10.);
        vec3 dayWater=vec3(.14,.58,.86);
        vec3 duskWater=vec3(.66,.36,.44);
        pigment=mix(dayWater,duskWater,uTw);
        extraEmit+=mix(vec3(.88,.96,1.0),vec3(1.0,.82,.62),uTw)*glint*1.15;
      }else if(layerId>1.5 && layerId<2.5){
        pigment=mix(vec3(.22,.25,.34),vec3(.88,.84,.76),smoothstep(-.26,.01,vWorldPos.y));
      }
      // Crisp warm-indigo hand-drawn ink outlines
      float outline=smoothstep(.24,.56,ridge);
      pigment=mix(pigment,vec3(.12,.11,.22),outline*.50);
    }else if(uStyle>3.5 && uStyle<4.5){
      // 4. Omoshiro Paper-Cut Shadowbox & Backlit Night-Lamp
      float fiber=fract(sin(dot(floor(vWorldPos.xz*48.0),vec2(12.9898,78.233)))*43758.5453);
      if(layerId>1.5 && layerId<2.5){
        // Stacked kraft/ivory memo-pad paper sheet layers
        float sheet=fract(vWorldPos.y*68.0);
        float sheetLine=1.-smoothstep(.0,.18,min(sheet,1.-sheet));
        pigment=mix(vec3(.64,.50,.36),vec3(.88,.82,.72),smoothstep(-.28,.01,vWorldPos.y));
        pigment*=1.-sheetLine*.26;
      }else if(layerId>2.5 && layerId<3.5){
        pigment=vec3(.78,.82,.72)*(.97+.05*fiber);
      }else if(layerId>3.5 && layerId<4.5){
        pigment=vec3(.82,.76,.66)*(.97+.05*fiber);
      }else if(vInfo.y>5.5 && vInfo.y<6.5){
        // Stepped cut-paper ripple contours
        float ring=fract(length(vWorldPos.xz-vec2(-3.2,0.8))*5.2);
        float cut=1.-smoothstep(.0,.12,ring);
        pigment=mix(vec3(.56,.75,.80),vec3(.74,.86,.89),smoothstep(.2,.8,ring))-cut*.12;
      }else{
        // Warm museum cardstock palette (ivory, terracotta, sage, kraft)
        float warm=clamp(pigment.r-pigment.b,0.,1.);
        vec3 ivory=vec3(.92,.88,.80);
        vec3 kraft=vec3(.78,.64,.48);
        vec3 terra=vec3(.76,.46,.34);
        pigment=mix(mix(kraft,ivory,smoothstep(.22,.68,luma)),terra,smoothstep(.08,.28,warm));
        pigment*=.97+.05*fiber;
        // Laser-cut paper strata & delicate scorched fold lines
        float strata=1.-smoothstep(.0,.14,fract(vWorldPos.y*52.0));
        pigment*=1.-strata*.08;
      }
      float scorch=smoothstep(.20,.58,ridge);
      pigment=mix(pigment,vec3(.44,.30,.19),scorch*.44);
      // Warm backlit paper-cut night-lamp glow in twilight
      float innerGlow=smoothstep(.02,.32,vWorldPos.y)*(1.-smoothstep(.65,.95,wN.y));
      extraEmit+=vec3(1.0,.62,.20)*uTw*(.13*innerGlow + .33*emission)*(1.-neutral);
    }else if(uStyle>4.5 && uStyle<5.5){
      // 5. Cyber Holographic CAD War-Room
      vec2 gridUV=fract(vWorldPos.xz*2.2);
      vec2 gridDist=min(gridUV,1.-gridUV)/max(fwidth(vWorldPos.xz*2.2),vec2(.0001));
      float gLine=1.-smoothstep(.05,.85,min(gridDist.x,gridDist.y));
      float scanPos=fract((vWorldPos.x*.055+vWorldPos.z*.045)-uTime*.18);
      float scanDist=(scanPos-.5)*16.;
      float scanWave=exp(-scanDist*scanDist);
      float isHero=step(.5,float(owner>0 && owner<=10));
      vec3 cyan=vec3(.12,.88,1.0);
      vec3 amber=vec3(1.0,.68,.22);
      vec3 wireCol=mix(cyan,amber,isHero*.75);
      if(layerId>1.5 && layerId<4.5){
        pigment=vec3(.02,.06,.10);
        extraEmit+=cyan*(gLine*.10 + scanWave*.052);
      }else if(vInfo.y>5.5 && vInfo.y<6.5){
        float flow=smoothstep(.55,.95,sin(vWorldPos.z*16.-uTime*3.6+sin(vWorldPos.x*5.)*1.5));
        pigment=vec3(.01,.10,.16);
        extraEmit+=vec3(.12,.76,1.0)*(.28+.55*flow+scanWave*.35);
      }else{
        pigment=mix(vec3(.03,.13,.20),vec3(.14,.12,.06),isHero*.55);
        float edgeGlow=smoothstep(.12,.48,ridge);
        float elevBands=1.-smoothstep(.0,.12,fract(vWorldPos.y*24.0));
        extraEmit+=wireCol*(.022 + edgeGlow*.42 + elevBands*.042 + scanWave*.13 + emission*.12);
      }
    }else if(uStyle>5.5 && uStyle<6.5){
      // 6. Golden Ginkgo Autumn Season (金秋银杏)
      if(layerId>.5 && layerId<1.5){
        float hTree=vInfo.w;
        vec3 ginkgoGold=vec3(.94,.53,.045);
        vec3 warmAmber=vec3(.86,.44,.12);
        vec3 mapleRed=vec3(.74,.20,.14);
        vec3 autCol=hTree<.68?mix(ginkgoGold,vec3(.98,.71,.12),hTree/.68):(hTree<.88?warmAmber:mapleRed);
        pigment=mix(pigment,autCol,.90);
      }else if(layerId>2.5 && layerId<3.5){
        // Sunlit olive-gold turf with fallen golden ginkgo leaf speckles
        float speck=step(.84,fract(sin(dot(floor(vWorldPos.xz*16.0),vec2(91.7,37.2)))*43758.5453));
        vec2 leafUV=vWorldPos.xz*16.;
        float fleck=1.-smoothstep(.12,.36+min(.18,length(fwidth(leafUV))),length(fract(leafUV)-.5));
        pigment=mix(pigment*vec3(.82,.96,.74),vec3(.82,.53,.10),speck*fleck*.48);
      }else if(vInfo.y>5.5 && vInfo.y<6.5){
        pigment=mix(pigment,vec3(.24,.40,.34),.25);
        extraEmit+=vec3(.55,.38,.10)*.08;
      }else{
        pigment*=vec3(1.06,1.01,.93);
      }
    }else if(uStyle>6.5){
      // 7. Winter First Snow Globe (冬日初雪)
      float snowNoise=fract(sin(dot(floor(vWorldPos.xz*26.0),vec2(12.9898,78.233)))*43758.5453);
      vec3 snowWhite=mix(vec3(.86,.91,.98),vec3(.97,.985,1.0),.65+.35*snowNoise);
      if(vInfo.y>5.5 && vInfo.y<6.5){
        // Frosted slate-ice winter lake shimmer
        float iceWave=.5+.5*sin(vWorldPos.x*8.+vWorldPos.z*11.+uTime*.35);
        pigment=mix(vec3(.095,.21,.29),vec3(.41,.61,.68),.35+.25*iceWave)*(1.-.45*uTw);
      }else if(layerId>3.5 && layerId<4.5){
        // Damp winter roads with snow-dusted verges
        pigment=mix(pigment*vec3(.58,.68,.75),snowWhite,.14);
      }else if(layerId>2.5 && layerId<3.5){
        // Snow-blanketed campus lawns & fields
        pigment=mix(pigment,snowWhite,.72);
      }else if(layerId>.5 && layerId<1.5){
        // Heavily snow-capped evergreens & frosted canopies
        float topCap=smoothstep(.15,.72,wN.y);
        pigment=mix(pigment*vec3(.62,.74,.78),snowWhite,.35+.58*topCap);
      }else if(layerId<1.5){
        // Crisp snow accumulation on upward-facing roofs, pavilions & eaves
        float roofSnow=smoothstep(.54,.82,wN.y);
        pigment=mix(pigment*vec3(.96,.98,1.02),snowWhite,roofSnow*mix(.56,.94,smoothstep(.045,.11,vWorldPos.y)));
      }
      // Cozy warm glowing windows even during snowy daytime
      extraEmit+=vec3(1.0,.62,.24)*emission*(.42+.74*uTw)*(1.-neutral);
    }

    vec3 clayPigment=mix(vec3(.82,.80,.75),vec3(.30,.58,.49),step(.5,state));
    diffuseColor.rgb=mix(pigment,clayPigment*relief,neutral);
    float practicalTw=uTw*(uStyle>4.5 && uStyle<5.5 ? .12 : 1.);
    totalEmissiveRadiance+=mix(vec3(1.,.405,.127)*.92,vec3(1.,.66,.32)*1.5,step(4.5,vInfo.y))*emission*practicalTw*(1.-neutral)+extraEmit;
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
    const layer = kind === 6 ? 5 : this.layer
    for (const [i, p] of [a, b, c].entries()) {
      batch.p.push((p[0] - 980) / 115, p[1] / 115, (p[2] - 840) / 115)
      batch.uv.push(...uv[i])
      batch.c.push(co.r, co.g, co.b)
      batch.info.push(this.tag, kind, layer, seed)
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
      k =
        key +
        ':' +
        (this.layer === 1
          ? Math.floor((x - 140) / 600) + 3 * Math.floor((z - 150) / 700) + ':f'
          : cell(x, z))
    if (!this.stamps.has(k)) this.stamps.set(k, [])
    this.stamps.get(k)!.push({
      m: mat,
      c: color(hex),
      info: [
        this.tag,
        kind,
        this.layer,
        this.layer === 1 ? hash(Math.floor(x / 10) + Math.floor(z / 10) * 11) : key === 'box' ? -1 : 0,
      ],
    })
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
        uv.push((col * 1024 + 32.5 + u * 959) / c.width, 1 - (row * 512 + 32.5 + (1 - v) * 447) / c.height)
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
    this.printMaterial = mat
    mat.forceSinglePass = true
    this.materials.add(mat)
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        uTime: this.clock,
        uTw: this.dusk,
        uClay: this.clay,
        uStyle: this.style,
        uBuild: this.build,
        uVisit: this.states,
      })
      s.vertexShader =
        'uniform float uTime; attribute float aTag; varying float vTag; varying float vWorldY;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vTag=aTag; vWorldY=(modelMatrix*vec4(transformed,1.)).y;
          if(aTag<=-2. && aTag>=-7.){
            float i=-aTag-2., phase=uTime*(.14+i*.03)+i*1.1;
            transformed.xz+=vec2(sin(phase)*.85,cos(phase*.7)*.25);
          }else if(aTag==-10.){
            float a=uTime*.045, cs=cos(a), sn=sin(a);
            transformed.xz=vec2(.15,.1)+mat2(cs,sn,-sn,cs)*(transformed.xz-vec2(.15,.1));
          }else if(aTag<=-20.){
            transformed.xz+=uv*(fract(uTime*.55+(-aTag-20.)*.2)*.72-.12);
          }`,
        )
      s.fragmentShader =
        `uniform float uTw,uClay,uStyle,uBuild,uVisit[${this.states.value.length}]; varying float vTag; varying float vWorldY;\n` +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float printTag=floor(vTag+.5);
          if(printTag<=-2. && printTag>=-7.){
            vec2 p=(vMapUv-.5)*2.;
            p.y+=.13*sin(p.x*4.+printTag);
            diffuseColor=vec4(.86,.89,.79,(1.-smoothstep(.12,1.,dot(p,p)))*(.30-.09*uTw));
          }else if(printTag<=-10.){
            bool amber=printTag==-12. || printTag<=-23.;
            float alpha=printTag==-11.||printTag==-12. ? .42*(1.-vMapUv.y*.88) : .52;
            diffuseColor=vec4(amber?vec3(.95,.48,.09):vec3(.08,.68,.82),alpha);
          }
          if(uStyle>.5 && uStyle<1.5 && uBuild<.999 && (uBuild*1.26-clamp((vWorldY+.30)/1.70,0.,1.))*5.5<.08) discard;
          if(printTag>=0. && uStyle>4.5 && uStyle<5.5){
            float mL=dot(diffuseColor.rgb,vec3(.3,.59,.11));
            diffuseColor.rgb=mix(vec3(.04,.24,.34),vec3(.42,.95,1.0),smoothstep(.15,.85,mL));
          }
          if(printTag>=0. && uClay>.5 && uVisit[int(printTag+.5)]<1.5)diffuseColor.rgb=mix(vec3(.82,.80,.75),vec3(.30,.58,.49),step(.5,uVisit[int(printTag+.5)]));`,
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
      inkEdges(g)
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
      if (key.endsWith(':f')) this.foliageMeshes.push(mesh)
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
    this.meshes.length = 0
    this.owned.clear()
    this.solids.clear()
    this.textures.clear()
    this.materials.clear()
    this.printMaterial.map = null
    this.foliageMeshes.length = 0
    this.group.clear()
  }
}

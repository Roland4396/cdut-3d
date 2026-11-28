<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import Icon from './components/visual/AtlasIcon.vue'
import Art from './components/visual/CdutCampusArt.vue'
import Plan from './components/visual/CdutPlanSlice.vue'
import { venues, groups, byId, quickViews, num } from './components/visual/cdut-guide'
import type { CampusScene, Pin } from './components/visual/summit-scene'
import { initCampusMood, campusMood, toggleCampusMood } from './utils/campus-mood'
import {
  CAMPUS_STYLES,
  campusStyle,
  getCampusStyleMeta,
  initCampusStyle,
  setCampusStyle,
  type CampusStyleId,
} from './utils/campus-style'
initCampusMood()
initCampusStyle()
const mode = ref<'model' | 'plan' | 'clay'>('model'),
  selected = ref('museum'),
  hover = ref(''),
  view = ref('all')
const isSmall = ref(window.innerWidth < 800),
  folio = ref(!isSmall.value),
  immersive = ref(false),
  opened = ref(0),
  pins = ref<Pin[]>([]),
  ready = ref(false),
  fallback = ref(false)
const host = ref<HTMLDivElement>(),
  browse = ref<HTMLDivElement>()
const sheet = ref<InstanceType<typeof Plan>>()
const active = computed(() => byId[selected.value]),
  tw = computed(() => campusMood.value === 'twilight'),
  styleMeta = computed(() => getCampusStyleMeta(campusStyle.value))
let scene: CampusScene | undefined,
  dead = false
const storageKey = 'cdut-atlas-visits-v1'
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(storageKey) || '{}')
    return Object.fromEntries(venues.map((m) => [m.id, [1, 2].includes(v?.[m.id]) ? v[m.id] : 0]))
  } catch {
    return {}
  }
}
const visits = ref<Record<string, number>>(load()),
  lit = computed(() => Object.values(visits.value).filter((v) => v === 2).length)
const labels = ['素胚白模', '待前往青瓷', '已点亮彩模']
function cycle(id: string) {
  visits.value = { ...visits.value, [id]: ((visits.value[id] || 0) + 1) % 3 }
  try {
    localStorage.setItem(storageKey, JSON.stringify(visits.value))
  } catch {}
}
function select(id: string, mark = true) {
  if (!byId[id]) return
  selected.value = id
  opened.value = byId[id].group
  view.value = id
  if (mode.value === 'clay' && mark) cycle(id)
  scene?.fly(id)
  if (browse.value) browse.value.scrollTop = 0
}
function quick(id: string) {
  if (byId[id]) select(id, false)
  else {
    view.value = id
    scene?.fly(id)
  }
}
function next(n: number) {
  select(venues[(active.value.index - 1 + n + venues.length) % venues.length].id, false)
}
function setMode(m: 'model' | 'plan' | 'clay') {
  mode.value = m
  if (m === 'plan' && view.value === 'all') select('eastLib', false)
}
function bringBack() {
  mode.value = 'model'
  quick('all')
}
function flipFolio() {
  if (immersive.value) {
    immersive.value = false
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }
  folio.value = !folio.value
}
let wasOpen = true
async function expand() {
  if (!immersive.value) {
    wasOpen = folio.value
    folio.value = false
    immersive.value = true
    try {
      await document.documentElement.requestFullscreen?.()
    } catch {}
  } else {
    immersive.value = false
    folio.value = wasOpen
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {}
  }
}
function fullscreenChange() {
  if (!document.fullscreenElement && immersive.value) {
    immersive.value = false
    folio.value = wasOpen
  }
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (immersive.value) {
      immersive.value = false
      folio.value = wasOpen
    } else if (isSmall.value) folio.value = false
  }
}
function resize() {
  const s = window.innerWidth < 800
  if (s !== isSmall.value) {
    isSmall.value = s
    folio.value = !s
  }
}
watch([mode, visits], () => scene?.palette(mode.value === 'clay', visits.value))
watch(tw, () => scene?.twilight(tw.value))
watch(campusStyle, (nextStyle) => {
  if (mode.value === 'plan' && nextStyle !== 'maquette') mode.value = 'model'
  scene?.setStyle(nextStyle, nextStyle === 'lego')?.catch(() => {
    if (!dead && campusStyle.value === nextStyle) setCampusStyle('maquette')
  })
})
function chooseStyle(id: CampusStyleId) {
  if (id === campusStyle.value && id === 'lego') {
    scene?.playBuildUp()
    return
  }
  setCampusStyle(id)
}
onMounted(async () => {
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', key)
  document.addEventListener('fullscreenchange', fullscreenChange)
  await nextTick()
  try {
    const { createScene } = await import('./components/visual/summit-scene')
    if (dead || !host.value) return
    scene = createScene(
      host.value,
      (id) => select(id),
      (p) => (pins.value = p),
      campusStyle.value, tw.value,
    )
    // A cold deep link can fail independently of WebGL (e.g. offline chunk fetch).
    scene.initialReady?.catch(() => { if (!dead) setCampusStyle('maquette') })
    scene.palette(mode.value === 'clay', visits.value)
    scene.fly(view.value, true)
    ready.value = true
    // Opt-in readout for the audit harness; no global debug controls on normal visits.
    if (new URLSearchParams(location.search).has('audit'))
      (window as any).__cdut = {
        scene,
        setStyle: (id: CampusStyleId) => setCampusStyle(id),
        get style() {
          return campusStyle.value
        },
        get state() {
          return { ...visits.value }
        },
        get mode() {
          return mode.value
        },
      }
  } catch (e) {
    fallback.value = true
    console.warn('3D unavailable; using the survey plate.', e)
  }
})
onBeforeUnmount(() => {
  dead = true
  scene?.dispose()
  if ((window as any).__cdut?.scene === scene) delete (window as any).__cdut
  scene = undefined
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', key)
  document.removeEventListener('fullscreenchange', fullscreenChange)
})
</script>
<template>
  <div
    class="atlas"
    :class="{ night: tw, immersive, 'folio-open': folio, 'is-plan': mode === 'plan' }"
    :data-style="campusStyle"
  >
    <header class="topbar">
      <a class="brand" href="#exhibit" @click.prevent="bringBack" aria-label="返回成都主校区全景">
        <span class="brand-symbol"><Icon name="strata" :size="27" /></span>
        <span>
          <strong>成理建筑图志</strong>
          <small>CDUT ARCHITECTURAL ATLAS</small>
        </span>
      </a>
      <nav class="mode-nav" aria-label="展览模式">
        <button
          v-for="(m, i) in ['model', 'plan', 'clay'] as const"
          :key="m"
          :class="{ chosen: mode === m }"
          :aria-pressed="mode === m"
          :aria-label="['实景彩模', '平面蓝图', '素模点亮沙盘'][i]"
          @click="setMode(m)"
        >
          <Icon :name="['cube', 'plan', 'flag'][i]" :size="16" />
          {{ ['实景彩模', '平面蓝图', '足迹沙盘'][i] }}
        </button>
      </nav>
      <div class="global-tools">
        <button
          class="mood"
          @click="toggleCampusMood"
          :aria-pressed="tw"
          :aria-label="tw ? '切换日光' : '切换蓉城暮色'"
        >
          <Icon :name="tw ? 'moon' : 'sun'" :size="16" />
          <span>{{ tw ? '蓉城暮色' : '日光' }}</span>
          <i class="toggle-track"><i /></i>
        </button>
        <a
          class="github"
          href="https://github.com/Roland4396/cdut-3d"
          target="_blank"
          rel="noreferrer"
          aria-label="GitHub 源代码"
        >
          <Icon name="git" :size="17" />
          <span>GitHub</span>
        </a>
      </div>
    </header>
    <div class="workspace">
      <main id="exhibit" class="exhibit">
        <div class="canvas-field" :class="{ closeup: byId[view] && mode !== 'plan' }">
          <div class="model-frame">
            <Art v-if="fallback" full :focus="view" />
            <span v-else-if="!ready" class="loading-model" role="status">正在铺设校园模型…</span>
            <div ref="host" class="webgl" aria-label="成都理工大学可旋转三维沙盘" role="img"></div>
            <span class="inset-caption" v-if="mode === 'plan'">
              <i />
              联动轴测
              <b>3D</b>
            </span>
          </div>
          <div class="plan-sheet" v-if="mode === 'plan'">
            <Plan
              ref="sheet"
              :selected="selected"
              :hover="hover"
              @hover="hover = $event"
              @select="select($event, false)"
            />
          </div>
          <div class="sheet-title">
            <div class="eyebrow">
              <i />
              {{
                mode === 'plan'
                  ? 'SURVEY DRAWING'
                  : mode === 'clay'
                    ? 'VISIT JOURNAL'
                    : styleMeta.en
              }}
              <span>/</span>
              CHENGDU
            </div>
            <h1>
              {{
                mode === 'plan'
                  ? '校园总平面'
                  : mode === 'clay'
                    ? '足迹沙盘'
                    : byId[view]?.name || '成都理工大学'
              }}
            </h1>
            <div class="subtitle">
              <span class="campus-chip" title="成都市成华区二仙桥东三路1号">成都主校区</span>
              <span>
                {{
                  mode === 'plan'
                    ? '北向测绘图纸'
                    : mode === 'clay'
                      ? '点击地标，记录校园足迹'
                      : byId[view]?.en || 'Chengdu University of Technology'
                }}
              </span>
            </div>
          </div>
          <div class="sheet-actions">
            <button
              @click="flipFolio"
              :aria-label="folio ? '收起建筑手册' : '打开建筑手册'"
              :aria-expanded="folio"
              title="建筑手册"
            >
              <Icon name="panel" />
            </button>
            <button
              @click="expand"
              :aria-label="immersive ? '退出全屏' : '全屏展示'"
              :title="immersive ? '退出全屏' : '全屏展示'"
            >
              <Icon :name="immersive ? 'close' : 'expand'" />
            </button>
          </div>
          <template v-if="mode !== 'plan' && ready">
            <button
              v-for="p in pins"
              :key="p.id"
              :class="['map-pin', { lead: p.id === selected, reverse: p.reverse }]"
              :style="{ left: p.x + 'px', top: p.y + 'px' }"
              @click="select(p.id)"
            >
              <i />
              <span>
                <b>{{ num(byId[p.id].index) }}</b>
                {{ p.id === 'waterLib' ? '水上图书馆' : byId[p.id].name }}
              </span>
            </button>
          </template>
          <div class="swatches" v-if="mode === 'clay'">
            <span v-for="(l, i) in labels" :key="l">
              <i :class="'sw' + i" />
              {{ l }}
            </span>
            <b>{{ num(lit) }} / {{ num(venues.length) }}</b>
          </div>
          <div v-if="mode !== 'plan' && campusStyle === 'shanshui'" class="ink-seal" aria-hidden="true">
            <span>成理</span>
          </div>
          <div
            v-if="mode !== 'plan' && ready"
            class="style-dock"
            role="group"
            aria-label="风格工坊"
          >
            <span class="style-dock__tag">风格</span>
            <button
              v-for="s in CAMPUS_STYLES"
              :key="s.id"
              type="button"
              :class="{ chosen: campusStyle === s.id }"
              :aria-pressed="campusStyle === s.id"
              :style="{ '--st-accent': s.accent }"
              @click="chooseStyle(s.id)"
            >
              <i />
              {{ s.short }}
            </button>
            <button
              v-if="campusStyle === 'lego'"
              type="button"
              class="style-dock__action"
              aria-label="重新拼装"
              title="重新拼装"
              @click="scene?.playBuildUp()"
            >
              重新拼装
            </button>
          </div>
          <div class="map-key">
            <div class="compass">
              <span>N</span>
              <svg viewBox="0 0 30 32">
                <path d="m15 2 7 25-7-6z" fill="currentColor" />
                <path d="M15 2 8 27l7-6z" fill="none" stroke="currentColor" />
              </svg>
            </div>
            <div class="scale">
              <b>1 : 2500</b>
              <i />
              <small>ARCHITECTURAL MODEL</small>
            </div>
          </div>
          <div class="camera-tools" v-if="mode !== 'plan' && ready">
            <button @click="scene?.zoom(1.22)" aria-label="放大"><Icon name="plus" /></button>
            <button @click="scene?.zoom(1 / 1.22)" aria-label="缩小"><Icon name="minus" /></button>
            <button @click="quick('all')" aria-label="复位视角"><Icon name="reset" :size="16" /></button>
          </div>
          <div class="camera-tools" v-if="mode === 'plan'">
            <button @click="sheet?.magnify(1.4)" aria-label="放大蓝图"><Icon name="plus" /></button>
            <button @click="sheet?.magnify(1 / 1.4)" aria-label="缩小蓝图"><Icon name="minus" /></button>
            <button @click="sheet?.reset()" aria-label="复位蓝图">
              <Icon name="reset" :size="16" />
            </button>
          </div>
          <span v-if="fallback" class="fallback-note">轴测图版 · WebGL 不可用</span>
        </div>
        <section class="views">
          <div class="view-heading">
            <span class="eyebrow">
              <i />
              CAMERA VIEWS
            </span>
            <b>预设视角</b>
            <small>
              <Icon name="rotate" :size="14" />
              拖动旋转
              <em />
              <Icon name="mouse" :size="13" />
              滚动缩放
            </small>
          </div>
          <div class="campus-view-switch">
            <button
              v-for="([id, n], i) in quickViews"
              :key="id"
              :class="{ chosen: view === id }"
              @click="quick(id)"
            >
              <span>{{ num(i + 1) }}</span>
              {{ n }}
            </button>
          </div>
        </section>
      </main>
      <aside v-if="folio" class="folio" aria-label="建筑手册">
        <div class="folio-head">
          <span>
            <Icon name="book" :size="17" />
            建筑手册
          </span>
          <small>FIELD FOLIO</small>
          <button @click="flipFolio" aria-label="关闭手册"><Icon name="close" :size="15" /></button>
        </div>
        <div class="folio-scroll" ref="browse">
          <article class="specimen">
            <div class="plate" :style="{ '--spine': active.color }">
              <div class="plate-top">
                <span>
                  <i />
                  AXONOMETRIC STUDY
                </span>
                <b>{{ active.zone }} / {{ num(active.index) }}</b>
              </div>
              <Art :id="selected" />
              <div class="plate-bottom">
                <span>
                  CDUT
                  <i />
                  ARCHIVE
                </span>
                <strong>Fig. {{ num(active.index) }}</strong>
              </div>
            </div>
            <div class="record-nav">
              <span>
                地标档案
                <b>/ {{ num(active.index) }}</b>
              </span>
              <div>
                <button @click="next(-1)" aria-label="上一座建筑">
                  <Icon name="left" :size="14" />
                </button>
                <button @click="next(1)" aria-label="下一座建筑">
                  <Icon name="chevron" :size="14" />
                </button>
              </div>
            </div>
            <h2>{{ active.name }}</h2>
            <em class="en-name">{{ active.en }}</em>
            <p>{{ active.lore }}</p>
            <div class="traits">
              <span>
                <i :style="{ background: active.color }" />
                {{ active.material }}
              </span>
              <span>分区 {{ active.zone }}</span>
            </div>
            <button class="locate" @click="select(selected)">
              <Icon :name="mode === 'clay' ? 'flag' : 'aim'" :size="15" />
              {{ mode === 'clay' ? labels[visits[selected] || 0] + ' · 切换状态' : '定位至此地标' }}
              <span>{{ mode === 'clay' ? 'MARK' : 'LOCATE' }}</span>
            </button>
          </article>
          <section class="directory">
            <div class="dir-heading">
              <h3>地标索引</h3>
              <span>
                INDEX
                <b>{{ venues.length }}</b>
              </span>
            </div>
            <div v-for="(g, i) in groups" :key="g" class="group">
              <button
                class="group-head"
                @click="opened = opened === i ? -1 : i"
                :aria-expanded="opened === i"
              >
                <i :style="{ background: venues.find((v) => v.group === i)?.color }" />
                {{ g }}
                <b>{{ num(venues.filter((v) => v.group === i).length) }}</b>
                <Icon :name="opened === i ? 'down' : 'chevron'" :size="13" />
              </button>
              <div v-if="opened === i" class="group-list">
                <button
                  v-for="v in venues.filter((v) => v.group === i)"
                  :key="v.id"
                  class="landmark"
                  :class="{ current: selected === v.id }"
                  @click="select(v.id)"
                  @mouseenter="hover = v.id"
                  @mouseleave="hover = ''"
                >
                  <b>{{ num(v.index) }}</b>
                  {{ v.name }}
                  <i v-if="mode === 'clay'" :class="'sw' + (visits[v.id] || 0)" />
                  <span v-else-if="selected === v.id">●</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
    <footer>
      <span>
        <i class="status-dot" />
        {{ fallback ? '二维轴测图版' : '数字建筑展厅' }}
        <em>/</em>
        <b>CDUT · CHENGDU</b>
      </span>
      <span class="geo">30.68° N &nbsp; 104.14° E</span>
      <span class="credit">
        测绘底图
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors
        </a>
        <em>/</em>
        1:2500
      </span>
    </footer>
  </div>
</template>

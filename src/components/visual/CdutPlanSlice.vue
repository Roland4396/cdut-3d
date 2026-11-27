<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { survey, bridges, triangle, ringLawn, roadWidth } from './cdut-layout'
import { masses, path, pts } from './cdut-artwork'
import { gates, gateApron, gateApproach, bridgeLanding, roofPlan, gatePoint } from './cdut-gates'
import { byId } from './cdut-guide'
import { labels } from './cdut-plan-labels'
const p = defineProps<{ selected: string; hover: string }>()
const emit = defineEmits<{ select: [id: string]; hover: [id: string] }>()
const active = computed(() => p.hover || p.selected)
const zoom = ref(1),
  cx = ref(970),
  cy = ref(845),
  svg = ref<SVGSVGElement>()
const box = computed(() =>
  [cx.value - 940 / zoom.value, cy.value - 750 / zoom.value, 1880 / zoom.value, 1500 / zoom.value].join(
    ' ',
  ),
)
function limit() {
  const w = 940 / zoom.value,
    h = 750 / zoom.value
  cx.value = Math.max(30 + w, Math.min(1910 - w, cx.value))
  cy.value = Math.max(95 + h, Math.min(1595 - h, cy.value))
}
function magnify(z: number) {
  zoom.value = Math.max(1, Math.min(4, zoom.value * z))
  if (zoom.value === 1) {
    cx.value = 970
    cy.value = 845
  }
  limit()
}
function centerOn() {
  const q = labels.find((l) => l.id === p.selected)
  zoom.value = 2.15
  if (q) {
    cx.value = q.px
    cy.value = q.py
  }
  limit()
}
defineExpose({ magnify, reset: () => magnify(0.01), centerOn })
let drag: { x: number; y: number; cx: number; cy: number; scale: number } | null = null,
  moved = false
function down(e: PointerEvent) {
  if (!svg.value) return
  moved = false
  drag = {
    x: e.clientX,
    y: e.clientY,
    cx: cx.value,
    cy: cy.value,
    scale: 1 / (svg.value.getScreenCTM()?.a || 1),
  }
}
function move(e: PointerEvent) {
  if (!drag || zoom.value === 1) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (Math.hypot(dx, dy) > 4) {
    moved = true
    svg.value?.setPointerCapture(e.pointerId)
    cx.value = drag.cx - dx * drag.scale
    cy.value = drag.cy - dy * drag.scale
    limit()
  }
}
function pick(id: string) {
  if (!moved && id) emit('select', id)
}
const special = [
  { id: 'yanLake', r: survey.lake },
  { id: 'dongfengCanal', r: survey.canal },
  { id: 'eastLawn', r: triangle },
  { id: 'ringLawn', r: ringLawn },
].filter((s) => s.r.length)
const gateSymbols = gates.map((g) => ({
  id: g.id,
  name: g.name,
  point: g.point,
  apron: pts(gateApron(g)),
  approach: pts(gateApproach(g)),
  roofs: roofPlan(g).map(path).join(' '),
  // Survey convention: open chevron on the street side of the threshold.
  mouth: pts([gatePoint(g, -4, 5), gatePoint(g, 0, 9), gatePoint(g, 4, 5)]),
}))
const area = (id: string, cx: number, cy: number, sport: string) =>
  cx > 1350 && cy > 1000
    ? 'songlinDorm'
    : cx > 1500
      ? 'camphorTrack'
      : cy > 1240
        ? 'ginkgoCourts'
        : cx < 450
          ? 'westTrack'
          : ''
</script>
<template>
  <svg
    ref="svg"
    class="blueprint"
    :viewBox="box"
    @wheel.prevent="magnify($event.deltaY < 0 ? 1.18 : 1 / 1.18)"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="drag = null"
    @pointercancel="drag = null"
    role="group"
    aria-label="成都主校区北向总平面，选择地标可联动模型"
  >
    <defs>
      <pattern id="survey-grid" width="57.5" height="57.5" patternUnits="userSpaceOnUse">
        <path d="M57.5 0 H0 V57.5" fill="none" stroke="#94a698" stroke-width=".7" />
      </pattern>
    </defs>
    <rect x="30" y="95" width="1880" height="1500" fill="url(#survey-grid)" />
    <polygon :points="pts(survey.perimeter)" fill="#e3e7d5" stroke="#626f59" stroke-width="3" />
    <polygon
      v-for="(s, i) in special"
      :key="i"
      :points="s.r.map((p) => p.join(',')).join(' ')"
      :fill="['yanLake', 'dongfengCanal'].includes(s.id) ? '#98b9b0' : '#bacba9'"
      :class="{ hot: active === s.id }"
      @click="pick(s.id)"
    />
    <polygon :points="pts(survey.island)" fill="#c2d0b5" />
    <polygon v-for="q in survey.waters" :key="q.id" :points="pts(q.pts)" fill="#a1bbb1" />
    <polyline
      v-for="(r, i) in survey.roads"
      :key="'r' + i"
      :points="pts(r.pts)"
      fill="none"
      stroke="#faf9ef"
      :stroke-width="roadWidth(r)"
      stroke-linejoin="round"
    />
    <polygon
      v-for="q in survey.leisure
        .filter((q) => q.kind !== 'park')
        .sort((a, b) => Number(b.kind === 'track') - Number(a.kind === 'track'))"
      :key="q.id"
      :points="pts(q.pts)"
      :fill="q.kind === 'track' ? '#d4b29a' : '#bac8aa'"
      stroke="#92a387"
      :class="{ hot: active === area('', q.cx, q.cy, q.sport) }"
    />
    <g
      v-for="q in survey.leisure.filter((q) => q.sport === 'soccer')"
      :key="'mark' + q.id"
      :transform="`translate(${q.cx} ${q.cy}) rotate(${q.deg})`"
      fill="none"
      stroke="#f6f5e8"
      stroke-width="1.7"
    >
      <rect :x="-q.w * 0.47" :y="-q.d * 0.47" :width="q.w * 0.94" :height="q.d * 0.94" />
      <path :d="`M0 ${-q.d * 0.47}v${q.d * 0.94}`" />
      <circle r="9" />
    </g>
    <path
      v-for="(m, i) in masses.filter((m) => !gateSymbols.some((g) => g.id === m.id))"
      :key="'b' + i"
      :d="path(m.r) + m.holes.map(path).join('')"
      fill-rule="evenodd"
      fill="#bdc5b1"
      stroke="#69816e"
      stroke-width="1.5"
      :class="{ hot: active === m.id }"
      @mouseenter="emit('hover', m.id)"
      @mouseleave="emit('hover', '')"
      @click="pick(m.id)"
    />
    <polyline v-for="r in bridges" :key="r.id" :points="pts(r.pts)" stroke="#8b9c8c" stroke-width="7" />
    <polygon :points="pts(bridgeLanding)" fill="#c9c9b9" stroke="#8b9c8c" />
    <g
      v-for="g in gateSymbols"
      :key="g.id"
      :data-gate="g.id"
      :aria-label="g.name"
      @click="byId[g.id] && pick(g.id)"
      @mouseenter="byId[g.id] && emit('hover', g.id)"
      @mouseleave="emit('hover', '')"
    >
      <title>{{ g.name }}</title>
      <polygon :points="g.approach" fill="#faf9ef" />
      <polygon :points="g.apron" fill="#e3d7b9" stroke="#8f7759" stroke-width="1.4" />
      <path
        :d="g.roofs"
        fill="#877052"
        stroke="#695944"
        stroke-width=".75"
        :class="{ hot: active === g.id }"
      />
      <polyline :points="g.mouth" fill="none" stroke="#9b593d" stroke-width="2.8" />
    </g>
    <g
      v-for="l in labels"
      :key="l.id"
      class="plan-label"
      role="button"
      tabindex="0"
      :aria-label="l.text"
      @focus="emit('hover', l.id)"
      @blur="emit('hover', '')"
      @mouseenter="emit('hover', l.id)"
      @mouseleave="emit('hover', '')"
      @click="pick(l.id)"
      @keydown.enter="emit('select', l.id)"
    >
      <line
        :x1="l.px"
        :y1="l.py"
        :x2="l.x + l.w / 2"
        :y2="l.y + l.h / 2"
        stroke="#677b6e"
        stroke-width="1.6"
      />
      <circle :cx="l.px" :cy="l.py" r="5" :fill="l.id === active ? '#c5643c' : '#46644e'" />
      <rect
        :x="l.x"
        :y="l.y"
        :width="l.w"
        :height="l.h"
        rx="2"
        :fill="l.id === active ? '#365c48' : '#f8f8ec'"
        stroke="#8c9b86"
      />
      <text
        :x="l.x + l.w / 2"
        :y="l.y + 27"
        text-anchor="middle"
        font-size="26"
        :fill="l.id === active ? 'white' : '#324c3c'"
      >
        {{ l.text }}
      </text>
    </g>
  </svg>
</template>

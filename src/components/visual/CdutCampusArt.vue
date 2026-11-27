<script setup lang="ts">
import { computed } from 'vue'
import { gateById } from './cdut-gates'
import { plates } from './cdut-artwork'
const props = defineProps<{ id?: string; full?: boolean; focus?: string }>()
const gateFocus = computed(() => props.full && props.focus && gateById[props.focus])
const art = computed(() =>
  gateFocus.value ? plates(gateFocus.value.id) : plates(props.id || 'museum', props.full),
)
const viewBox = computed(() =>
  !gateFocus.value && props.full && props.focus && !['all', 'overhead'].includes(props.focus)
    ? plates(props.focus).viewBox
    : art.value.viewBox,
)
</script>
<template>
  <svg
    class="axon-art"
    :viewBox="viewBox"
    preserveAspectRatio="xMidYMid meet"
    role="img"
    :aria-label="full ? '成都主校区轴测模型' : '建筑轴测图'"
  >
    <path
      v-for="(f, i) in art.faces"
      :key="i"
      :d="f.cut || 'M' + f.p + 'Z'"
      fill-rule="evenodd"
      :fill="f.fill"
      :stroke="full ? '#8f9484' : '#314f43'"
      :stroke-width="f.line ?? (full ? 0.65 : 0.62)"
      stroke-linejoin="round"
    />
  </svg>
</template>

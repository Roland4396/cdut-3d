<script setup lang="ts">
defineProps<{ name: string; size?: number }>()
const paths: Record<string, string> = {
  strata: 'M3 8 12 3l9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  cube: 'm12 3 8.3 4.8v8.5L12 21l-8.3-4.7V7.8z M3.7 7.8 12 12.6l8.3-4.8 M12 12.6V21',
  plan: 'M3 7 9 4l6 3 6-3v13l-6 3-6-3-6 3z M9 4v13 M15 7v13',
  flag: 'M6 21V4m0 1c4-4 8 3 13 0v9c-5 3-9-4-13 0',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  moon: 'M20.5 13.9a8.6 8.6 0 0 1-10.4-11A9 9 0 1 0 20.5 14z',
  git: 'M9 20c-4 1-4-2-6-2m13 4v-3.4c0-.9-.3-1.5-.8-1.9 2.8-.3 5.8-1.4 5.8-6.3 0-1.4-.5-2.5-1.3-3.4.1-.4.6-1.7-.1-3.4-1.2-.4-3.6 1.3-3.6 1.3a12 12 0 0 0-6.6 0S7 3.2 5.8 3.6c-.7 1.7-.2 3-.1 3.4-.8.9-1.3 2-1.3 3.4 0 4.9 3 6 5.9 6.3-.5.4-.9 1.1-.9 2.1V22',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  reset: 'M3.5 11.5a8.5 8.5 0 1 1 2.6 6.5M3.5 5v6.5H10',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  close: 'm6 6 12 12M18 6 6 18',
  panel: 'M3.5 4.5h17v15h-17z M15 5v14',
  chevron: 'm9 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  left: 'm15 5-7 7 7 7',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  rotate: 'M19 8c-2-4-10-4-13-1M3 5v4h4 M5 16c2 4 10 4 13 1m3 2v-4h-4',
  mouse: 'M7 10V8a5 5 0 0 1 10 0v8a5 5 0 0 1-10 0z M12 4v6',
  book: 'M3 5c4-1.3 6-.7 9 1.2C15 4.3 17 3.7 21 5v14c-4-.9-6-.6-9 1-3-1.6-5-1.9-9-1z M12 6v14',
  aim: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11v6m0-10v1',
  stack: 'M4 6h16M4 12h16M4 18h16',
}
</script>
<template>
  <svg
    :width="size || 18"
    :height="size || 18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>

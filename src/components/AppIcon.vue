<script setup lang="ts">
withDefaults(
  defineProps<{
    name: IconName
    size?: number
    strokeWidth?: number
  }>(),
  {
    size: 20,
    strokeWidth: 1.8,
  },
)

type IconName =
  | 'grid'
  | 'arrow-up-right'
  | 'arrow-right'
  | 'refresh'
  | 'x'
  | 'check'
  | 'keyboard'
  | 'sliders'
  | 'timer'
  | 'chevron-down'
  | 'search'

const icons: Record<IconName, string> = {
  grid: '<rect x="3.25" y="3.25" width="7" height="7" rx="1.8"/><rect x="13.75" y="3.25" width="7" height="7" rx="1.8"/><rect x="3.25" y="13.75" width="7" height="7" rx="1.8"/><rect x="13.75" y="13.75" width="7" height="7" rx="1.8"/>',
  'arrow-up-right': '<path d="M6.5 17.5 17.5 6.5M8 6.5h9.5V16"/>',
  'arrow-right': '<path d="M4 12h15.5M13.5 6l6 6-6 6"/>',
  refresh: '<path d="M19.3 8.5A8 8 0 1 0 20 12"/><path d="M20 4.4v5.2h-5.2"/>',
  x: '<path d="m6.2 6.2 11.6 11.6M17.8 6.2 6.2 17.8"/>',
  check: '<path d="m4.8 12.5 4.6 4.6L19.5 6.8"/>',
  keyboard:
    '<rect x="2.6" y="6" width="18.8" height="12" rx="2.3"/><path d="M6.2 9.6h.1M9.7 9.6h.1M13.2 9.6h.1M16.7 9.6h.1M6.2 12.9h.1M9.7 12.9h.1M13.2 12.9h.1M16.7 12.9h.1M7.4 15.8h9.2"/>',
  sliders:
    '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.25"/><circle cx="9" cy="17" r="2.25"/>',
  timer:
    '<circle cx="12" cy="13.2" r="7.6"/><path d="M12 9.6v3.9l2.6 1.5M9.5 2.7h5"/>',
  'chevron-down': '<path d="m6.5 9.5 5.5 5 5.5-5"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.4 4.4"/>',
}
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    class="block flex-none"
    v-html="icons[name]"
  />
</template>

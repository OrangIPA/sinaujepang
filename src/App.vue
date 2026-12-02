<script setup lang="ts">
import { RouterView } from 'vue-router'
import KanaMapWidget from './components/KanaMapWidget.vue'
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none fixed inset-0 z-[1000] bg-[url('data:image/svg+xml,%3Csvg%20viewBox=%270%200%20200%20200%27%20xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter%20id=%27noise%27%3E%3CfeTurbulence%20type=%27fractalNoise%27%20baseFrequency=%270.82%27%20numOctaves=%274%27%20stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect%20width=%27100%25%27%20height=%27100%25%27%20filter=%27url(%23noise)%27%20opacity=%270.42%27/%3E%3C/svg%3E')] opacity-[0.035] mix-blend-multiply"
  />
  <RouterView />
  <KanaMapWidget />
</template>

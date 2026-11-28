<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <RouterLink
    to="/"
    class="group inline-flex w-fit items-center gap-[11px] rounded-[14px] text-ink no-underline focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-accent"
    aria-label="Sinau Jepang, back to overview"
  >
    <span
      class="grid size-[38px] place-items-center rounded-full bg-accent pb-px font-jp text-[20px] leading-none text-[#faf4e9] shadow-brand transition-transform duration-[220ms] group-hover:rotate-[-7deg]"
      aria-hidden="true"
      >あ</span
    >
    <span class="brand-word flex flex-col gap-px max-[420px]:hidden">
      <span class="font-display text-[25px] font-semibold leading-[0.88] tracking-[-0.04em]">sinau</span>
      <span class="text-[8px] font-bold uppercase leading-[1.3] tracking-[0.25em] text-muted">jepang</span>
    </span>
  </RouterLink>
</template>

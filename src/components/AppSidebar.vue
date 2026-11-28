<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from './AppIcon.vue'
import BrandMark from './BrandMark.vue'
</script>

<template>
  <aside
    class="sticky top-0 z-30 flex h-svh w-[254px] flex-none flex-col overflow-hidden border-r border-ink/[0.08] bg-[#eee7db] bg-sidebar-wash px-5 pb-[22px] pt-[27px] max-[980px]:h-auto max-[980px]:w-full max-[980px]:flex-row max-[980px]:items-center max-[980px]:gap-[18px] max-[980px]:border-r-0 max-[980px]:border-b max-[980px]:border-ink/10 max-[980px]:bg-paper/90 max-[980px]:bg-none max-[980px]:px-[22px] max-[980px]:py-[11px] max-[980px]:backdrop-blur-[18px] max-[560px]:gap-2 max-[560px]:px-4"
  >
    <div class="px-2 max-[980px]:p-0 max-[560px]:[&_.brand-word]:hidden">
      <BrandMark />
    </div>

    <nav
      class="mt-[45px] flex flex-col gap-[30px] max-[980px]:ml-auto max-[980px]:mt-0 max-[980px]:flex-row max-[980px]:gap-0 short-desktop:mt-[30px] short-desktop:gap-[21px]"
      aria-label="Primary navigation"
    >
      <div class="flex flex-col gap-1 max-[980px]:flex-row max-[980px]:items-center max-[980px]:gap-0.5">
        <p
          class="mb-[9px] mt-0 px-[11px] text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d786c] max-[980px]:hidden"
        >
          Study
        </p>
        <RouterLink
          to="/"
          class="group flex min-h-[41px] items-center gap-[11px] rounded-xl px-2.5 py-[5px] text-[13px] font-semibold tracking-[-0.01em] text-[#5e5f54] no-underline transition-[color,background-color] duration-[180ms] ease-[ease] hover:bg-[#fffcf5]/56 hover:text-ink is-active:bg-ink is-active:text-[#f7f0e5] is-active:shadow-nav-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[980px]:min-h-9 max-[980px]:rounded-[9px] max-[980px]:px-2.5 max-[980px]:py-[5px] max-[560px]:px-2 short-desktop:min-h-[37px]"
          exact-active-class="is-active"
        >
          <span
            class="grid size-[25px] flex-none place-items-center rounded-lg border border-ink/[0.09] bg-[#fffcf5]/56 leading-none text-[#77766b] transition-[color,background-color,border-color] duration-[180ms] group-[.is-active]:border-white/12 group-[.is-active]:bg-white/10 group-[.is-active]:text-[#f7f0e5] max-[980px]:hidden"
          >
            <AppIcon name="grid" :size="15" />
          </span>
          <span class="whitespace-nowrap max-[980px]:text-xs max-[560px]:text-[11.5px]">Overview</span>
        </RouterLink>
        <RouterLink
          to="/hiragana"
          class="group flex min-h-[41px] items-center gap-[11px] rounded-xl px-2.5 py-[5px] text-[13px] font-semibold tracking-[-0.01em] text-[#5e5f54] no-underline transition-[color,background-color] duration-[180ms] ease-[ease] hover:bg-[#fffcf5]/56 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[980px]:min-h-9 max-[980px]:rounded-[9px] max-[980px]:px-2.5 max-[980px]:py-[5px] max-[560px]:px-2 short-desktop:min-h-[37px]"
        >
          <span
            class="grid size-[25px] flex-none place-items-center rounded-lg border border-ink/[0.09] bg-[#fffcf5]/56 pb-px font-jp text-[13px] font-medium leading-none text-[#77766b] transition-[color,background-color,border-color] duration-[180ms] max-[980px]:hidden"
            >あ</span
          >
          <span class="whitespace-nowrap max-[980px]:text-xs max-[560px]:text-[11.5px]">Hiragana</span>
        </RouterLink>
        <RouterLink
          to="/katakana"
          class="group flex min-h-[41px] items-center gap-[11px] rounded-xl px-2.5 py-[5px] text-[13px] font-semibold tracking-[-0.01em] text-[#5e5f54] no-underline transition-[color,background-color] duration-[180ms] ease-[ease] hover:bg-[#fffcf5]/56 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[980px]:min-h-9 max-[980px]:rounded-[9px] max-[980px]:px-2.5 max-[980px]:py-[5px] max-[560px]:px-2 short-desktop:min-h-[37px]"
        >
          <span
            class="grid size-[25px] flex-none place-items-center rounded-lg border border-ink/[0.09] bg-[#fffcf5]/56 pb-px font-jp text-[13px] font-medium leading-none text-[#77766b] transition-[color,background-color,border-color] duration-[180ms] max-[980px]:hidden"
            >ア</span
          >
          <span class="whitespace-nowrap max-[980px]:text-xs max-[560px]:text-[11.5px]">Katakana</span>
        </RouterLink>
      </div>

      <div class="flex flex-col gap-1 max-[980px]:hidden">
        <p
          class="mb-[9px] mt-0 px-[11px] text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d786c] max-[980px]:hidden"
        >
          Library
        </p>
        <div
          class="flex min-h-[41px] cursor-default items-center gap-[11px] rounded-xl px-2.5 py-[5px] text-[13px] font-semibold tracking-[-0.01em] text-[#5e5f54] opacity-60 transition-[color,background-color] duration-[180ms] max-[980px]:min-h-9 max-[980px]:rounded-[9px] max-[980px]:px-2.5 max-[980px]:py-[5px] short-desktop:min-h-[37px]"
          aria-disabled="true"
        >
          <span
            class="grid size-[25px] flex-none place-items-center rounded-lg border border-ink/[0.09] bg-[#fffcf5]/56 pb-px font-jp text-[13px] font-medium leading-none text-[#77766b]"
            >漢</span
          >
          <span class="whitespace-nowrap">Kanji</span>
          <span class="ml-auto text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#898376]">Soon</span>
        </div>
        <div
          class="flex min-h-[41px] cursor-default items-center gap-[11px] rounded-xl px-2.5 py-[5px] text-[13px] font-semibold tracking-[-0.01em] text-[#5e5f54] opacity-60 transition-[color,background-color] duration-[180ms] max-[980px]:min-h-9 max-[980px]:rounded-[9px] max-[980px]:px-2.5 max-[980px]:py-[5px] short-desktop:min-h-[37px]"
          aria-disabled="true"
        >
          <span
            class="grid size-[25px] flex-none place-items-center rounded-lg border border-ink/[0.09] bg-[#fffcf5]/56 pb-px font-jp text-[13px] font-medium leading-none text-[#77766b]"
            >語</span
          >
          <span class="whitespace-nowrap">Vocabulary</span>
          <span class="ml-auto text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#898376]">Soon</span>
        </div>
        <div
          class="flex min-h-[41px] cursor-default items-center gap-[11px] rounded-xl px-2.5 py-[5px] text-[13px] font-semibold tracking-[-0.01em] text-[#5e5f54] opacity-60 transition-[color,background-color] duration-[180ms] max-[980px]:min-h-9 max-[980px]:rounded-[9px] max-[980px]:px-2.5 max-[980px]:py-[5px] short-desktop:min-h-[37px]"
          aria-disabled="true"
        >
          <span
            class="grid size-[25px] flex-none place-items-center rounded-lg border border-ink/[0.09] bg-[#fffcf5]/56 pb-px font-jp text-[13px] font-medium leading-none text-[#77766b]"
            >文</span
          >
          <span class="whitespace-nowrap">Sentences</span>
          <span class="ml-auto text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#898376]">Soon</span>
        </div>
      </div>
    </nav>

    <div class="mt-auto max-[980px]:hidden">
      <p class="m-0 flex items-center gap-[7px] pl-[3px] text-[9.5px] font-semibold tracking-[0.02em] text-[#827e72]">
        <span class="size-[5px] rounded-full bg-[#78856e] shadow-[0_0_0_3px_rgba(120,133,110,0.1)]" /> Progress
        saved locally
      </p>
    </div>
  </aside>
</template>

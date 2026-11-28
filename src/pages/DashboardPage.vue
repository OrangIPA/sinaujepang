<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import AppSidebar from '../components/AppSidebar.vue'
import { SCRIPT_META, type ScriptId } from '../data/kana'
import { DAILY_GOAL, toDateKey, useProgress } from '../lib/progress'

const { metrics } = useProgress()

const now = new Date()
const isoDate = toDateKey(now)
const hour = now.getHours()
const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
const dateLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}).format(now)

const goalPercent = computed(() => Math.min(100, (metrics.value.todayCount / DAILY_GOAL) * 100))
const remainingKana = computed(() => Math.max(0, DAILY_GOAL - metrics.value.todayCount))
const streakLabel = computed(() => {
  const streak = metrics.value.streak
  if (streak === 0) return 'Start a streak'
  return `${streak} day${streak === 1 ? '' : 's'} in a row`
})
const dailyNote = computed(() => {
  if (metrics.value.todayCount >= DAILY_GOAL) return 'Goal complete'
  if (metrics.value.todayCount === 0) return `${DAILY_GOAL} kana to go`
  return `${remainingKana.value} kana to go`
})

const scriptChoices = computed(() =>
  (['hiragana', 'katakana'] as const).map((script: ScriptId) => {
    const meta = SCRIPT_META[script]
    const progress = metrics.value.scripts[script]

    return {
      ...meta,
      route: `/${script}`,
      explored: progress.seen,
      total: progress.total,
      percentage: progress.percentage,
    }
  }),
)

const weekMax = computed(() => Math.max(1, ...metrics.value.week.map((day) => day.count)))
const weekAccuracy = computed(() =>
  metrics.value.weekAccuracy === null ? '—' : `${metrics.value.weekAccuracy}%`,
)

function barStyle(count: number) {
  if (count === 0) return { height: '2px' }
  return { height: `${Math.max(12, (count / weekMax.value) * 100)}%` }
}
</script>

<template>
  <div class="flex min-h-svh max-[980px]:block">
    <AppSidebar />

    <main
      class="min-w-0 flex-1 px-[clamp(24px,3.4vw,52px)] pb-[34px] pt-[46px] max-[980px]:pt-7 max-[700px]:px-5 max-[700px]:pb-[26px] max-[700px]:pt-6"
    >
      <div class="mx-auto w-full max-w-[1120px]">
        <section
          class="mb-[38px] grid grid-cols-[minmax(0,1fr)_306px] items-end gap-12 max-[1180px]:mb-8 max-[1180px]:grid-cols-1 max-[1180px]:gap-[25px]"
          aria-labelledby="welcome-title"
        >
          <div>
            <time class="block font-mono text-[9.5px] tracking-[0.04em] text-muted" :datetime="isoDate">{{
              dateLabel
            }}</time>
            <h1
              id="welcome-title"
              class="mb-0 mt-[9px] font-display text-[clamp(50px,5.2vw,72px)] font-normal leading-[0.94] tracking-[-0.035em] max-[700px]:text-[clamp(45px,13vw,58px)]"
            >
              {{ greeting }}<span class="text-accent">.</span>
            </h1>
          </div>

          <div
            class="border-t border-line pt-[13px] max-[1180px]:w-full max-[1180px]:max-w-[380px]"
            aria-label="Today's practice"
          >
            <div class="flex items-baseline justify-between gap-4">
              <span class="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Today</span>
              <span class="font-mono text-[13px] font-medium tracking-[-0.03em] text-ink"
                >{{ metrics.todayCount
                }}<em class="font-normal not-italic text-muted">/{{ DAILY_GOAL }}</em></span
              >
            </div>
            <div
              class="mt-[11px] h-[3px] overflow-hidden rounded-full bg-ink/10"
              role="progressbar"
              aria-label="Daily practice goal"
              :aria-valuenow="metrics.todayCount"
              aria-valuemin="0"
              :aria-valuemax="DAILY_GOAL"
            >
              <span
                class="block h-full rounded-full bg-accent transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                :style="{ width: `${goalPercent}%` }"
              />
            </div>
            <div
              class="mt-2 flex items-center justify-between gap-3.5 text-[10px] text-muted max-[380px]:text-[9.5px]"
            >
              <span>{{ streakLabel }}</span>
              <span class="text-ink-soft">{{ dailyNote }}</span>
            </div>
          </div>
        </section>

        <section aria-labelledby="scripts-title">
          <h2 id="scripts-title" class="sr-only">Practice kana</h2>

          <div class="grid grid-cols-2 gap-[18px] max-[700px]:gap-2.5">
            <RouterLink
              v-for="script in scriptChoices"
              :key="script.id"
              :to="script.route"
              class="group relative isolate flex min-h-[246px] flex-col overflow-hidden rounded-2xl border border-ink/[0.08] bg-[var(--card-bg)] px-6 pb-[21px] pt-[23px] text-ink no-underline transition-[background-color,border-color] duration-[220ms] ease-[ease] hover:border-[color-mix(in_srgb,var(--card-accent)_30%,transparent)] hover:bg-[var(--card-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent max-[700px]:min-h-[214px] max-[700px]:px-3.5 max-[700px]:pb-3.5 max-[700px]:pt-[15px] max-[380px]:min-h-[205px] max-[380px]:px-3"
              :class="
                script.id === 'katakana'
                  ? '[--card-accent:#62745b] [--card-bg:#e4e8dd] [--card-bg-hover:#eaeee6] [--card-muted:#56634f]'
                  : '[--card-accent:var(--color-accent)] [--card-bg:#ecdfd2] [--card-bg-hover:#f0e6da] [--card-muted:#6d5a4d]'
              "
              :aria-label="`Practice ${script.name}. ${script.explored} of ${script.total} core characters explored.`"
            >
              <span
                class="pointer-events-none absolute -bottom-5 right-[18px] z-0 font-jp text-[clamp(130px,13vw,190px)] font-normal leading-none text-[var(--card-accent)] opacity-10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 max-[700px]:-bottom-[5px] max-[700px]:right-0.5 max-[700px]:text-[clamp(88px,26vw,122px)] max-[700px]:opacity-[0.11]"
                lang="ja"
                aria-hidden="true"
                >{{ script.glyph }}</span
              >

              <div class="relative z-[1] flex items-start justify-between gap-4 max-[700px]:gap-2">
                <div>
                  <h2
                    class="m-0 font-display text-[clamp(32px,3.4vw,44px)] font-medium leading-none tracking-[-0.035em] max-[700px]:text-[clamp(22px,6.3vw,30px)] max-[380px]:text-[21px]"
                  >
                    {{ script.name }}
                  </h2>
                  <p
                    class="mb-0 mt-[5px] font-jp text-[11px] tracking-[0.1em] text-[var(--card-muted)] max-[700px]:mt-1 max-[700px]:text-[9.5px] max-[380px]:text-[9px]"
                    lang="ja"
                  >
                    {{ script.jp }}
                  </p>
                </div>
                <span
                  class="grid size-[31px] flex-none place-items-center rounded-full border border-[color-mix(in_srgb,var(--card-accent)_28%,transparent)] text-[var(--card-accent)] transition-[color,background-color,transform] duration-[180ms] ease-[ease] group-hover:-translate-y-px group-hover:translate-x-px group-hover:bg-[var(--card-accent)] group-hover:text-[#f8f2e8] max-[700px]:size-[25px] max-[700px]:[&_svg]:size-[13px]"
                  aria-hidden="true"
                >
                  <AppIcon name="arrow-up-right" :size="16" />
                </span>
              </div>

              <div class="relative z-[1] mt-auto w-full pt-[58px] max-[700px]:pt-9">
                <span
                  class="block font-mono text-[8.5px] tracking-[0.01em] text-[var(--card-muted)] max-[700px]:text-[7.5px] max-[380px]:text-[7px]"
                  >{{ script.explored }} / {{ script.total }} explored</span
                >
                <div class="mt-2 h-[3px] overflow-hidden rounded-full bg-ink/[0.12] max-[700px]:mt-[7px]" aria-hidden="true">
                  <span
                    class="block h-full rounded-full bg-[var(--card-accent)] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    :style="{ width: `${script.percentage}%` }"
                  />
                </div>
              </div>
            </RouterLink>
          </div>
        </section>

        <section
          v-if="metrics.weekTotal > 0"
          class="mt-[34px] grid grid-cols-[160px_minmax(0,1fr)_auto] items-end gap-8 border-t border-line pt-[22px] max-[860px]:mt-7 max-[860px]:grid-cols-1 max-[860px]:gap-[18px]"
          aria-labelledby="week-title"
        >
          <div class="max-[860px]:flex max-[860px]:items-baseline max-[860px]:justify-between max-[860px]:gap-4">
            <h2
              id="week-title"
              class="m-0 font-display text-2xl font-medium leading-none tracking-[-0.03em]"
            >
              This week
            </h2>
            <p class="mb-0 mt-1.5 font-mono text-[8.5px] text-muted max-[860px]:m-0">
              {{ metrics.weekTotal }} kana
            </p>
          </div>

          <div
            class="grid h-[58px] grid-cols-7 gap-[9px] max-[860px]:h-[52px]"
            role="img"
            :aria-label="`${metrics.weekTotal} kana practiced this week`"
          >
            <div
              v-for="day in metrics.week"
              :key="day.key"
              class="flex min-w-0 flex-col items-center justify-end gap-[7px]"
              :title="`${day.count} kana`"
            >
              <span
                class="flex h-10 w-full items-end justify-center border-b border-ink/10 max-[860px]:h-[34px]"
              >
                <span
                  class="block w-[min(24px,60%)] rounded-b-[1px] rounded-t-[3px] transition-[height] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  :class="day.isToday ? 'bg-ink' : day.count > 0 ? 'bg-accent' : 'bg-ink/10'"
                  :style="barStyle(day.count)"
                />
              </span>
              <span
                class="font-mono text-[8px] leading-none"
                :class="day.isToday ? 'text-ink' : 'text-muted'"
                >{{ day.label }}</span
              >
            </div>
          </div>

          <p
            class="mb-0 whitespace-nowrap pb-[15px] font-mono text-[8.5px] text-muted max-[860px]:pb-0"
          >
            {{ weekAccuracy }} accuracy
          </p>
        </section>
      </div>
    </main>
  </div>
</template>

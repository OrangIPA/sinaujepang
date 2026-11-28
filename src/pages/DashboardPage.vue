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
  <div class="app-shell">
    <AppSidebar />

    <main class="dashboard">
      <div class="dashboard-inner">
        <section class="welcome" aria-labelledby="welcome-title">
          <div class="welcome-copy">
            <time class="date-line" :datetime="isoDate">{{ dateLabel }}</time>
            <h1 id="welcome-title">{{ greeting }}<span class="accent-period">.</span></h1>
          </div>

          <div class="today" aria-label="Today's practice">
            <div class="today-head">
              <span class="today-label">Today</span>
              <span class="today-value">{{ metrics.todayCount }}<em>/{{ DAILY_GOAL }}</em></span>
            </div>
            <div
              class="today-track"
              role="progressbar"
              aria-label="Daily practice goal"
              :aria-valuenow="metrics.todayCount"
              aria-valuemin="0"
              :aria-valuemax="DAILY_GOAL"
            >
              <span :style="{ width: `${goalPercent}%` }" />
            </div>
            <div class="today-meta">
              <span>{{ streakLabel }}</span>
              <span>{{ dailyNote }}</span>
            </div>
          </div>
        </section>

        <section class="scripts" aria-labelledby="scripts-title">
          <h2 id="scripts-title" class="sr-only">Practice kana</h2>

          <div class="script-grid">
            <RouterLink
              v-for="script in scriptChoices"
              :key="script.id"
              :to="script.route"
              class="script-card"
              :class="script.id"
              :aria-label="`Practice ${script.name}. ${script.explored} of ${script.total} core characters explored.`"
            >
              <span class="script-watermark" lang="ja" aria-hidden="true">{{ script.glyph }}</span>

              <div class="script-head">
                <div>
                  <h2>{{ script.name }}</h2>
                  <p class="script-jp" lang="ja">{{ script.jp }}</p>
                </div>
                <span class="script-arrow" aria-hidden="true">
                  <AppIcon name="arrow-up-right" :size="16" />
                </span>
              </div>

              <div class="script-progress">
                <span>{{ script.explored }} / {{ script.total }} explored</span>
                <div class="script-track" aria-hidden="true">
                  <span :style="{ width: `${script.percentage}%` }" />
                </div>
              </div>
            </RouterLink>
          </div>
        </section>

        <section v-if="metrics.weekTotal > 0" class="week" aria-labelledby="week-title">
          <div class="week-heading">
            <h2 id="week-title">This week</h2>
            <p>{{ metrics.weekTotal }} kana</p>
          </div>

          <div
            class="week-chart"
            role="img"
            :aria-label="`${metrics.weekTotal} kana practiced this week`"
          >
            <div
              v-for="day in metrics.week"
              :key="day.key"
              class="week-day"
              :class="{ today: day.isToday, active: day.count > 0 }"
              :title="`${day.count} kana`"
            >
              <span class="week-bar-track">
                <span class="week-bar" :style="barStyle(day.count)" />
              </span>
              <span class="week-day-label">{{ day.label }}</span>
            </div>
          </div>

          <p class="week-accuracy">{{ weekAccuracy }} accuracy</p>
        </section>
      </div>
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100svh;
}

.dashboard {
  flex: 1;
  min-width: 0;
  padding: 46px clamp(24px, 3.4vw, 52px) 34px;
}

.dashboard-inner {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

.welcome {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 306px;
  gap: 48px;
  align-items: end;
  margin-bottom: 38px;
}

.date-line {
  display: block;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.04em;
}

.welcome h1 {
  margin: 9px 0 0;
  font-family: var(--font-display);
  font-size: clamp(50px, 5.2vw, 72px);
  font-weight: 400;
  line-height: 0.94;
  letter-spacing: -0.035em;
}

.accent-period {
  color: var(--accent);
}

.today {
  padding-top: 13px;
  border-top: 1px solid var(--line);
}

.today-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}

.today-label {
  color: var(--muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.today-value {
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 500;
  letter-spacing: -0.03em;
}

.today-value em {
  color: var(--muted);
  font-style: normal;
  font-weight: 400;
}

.today-track {
  height: 3px;
  margin-top: 11px;
  overflow: hidden;
  background: rgba(35, 36, 31, 0.1);
  border-radius: 99px;
}

.today-track span {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: inherit;
  transition: width 500ms cubic-bezier(0.22, 1, 0.36, 1);
}

.today-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 8px;
  color: var(--muted);
  font-size: 10px;
}

.today-meta span:last-child {
  color: var(--ink-soft);
}

.script-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.script-card {
  --card-accent: var(--accent);
  --card-muted: #6d5a4d;
  --card-bg: #ecdfd2;
  --card-bg-hover: #f0e6da;

  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 246px;
  padding: 23px 24px 21px;
  overflow: hidden;
  color: var(--ink);
  text-decoration: none;
  background: var(--card-bg);
  border: 1px solid rgba(35, 36, 31, 0.08);
  border-radius: 16px;
  isolation: isolate;
  transition:
    background-color 220ms ease,
    border-color 220ms ease;
}

.script-card.katakana {
  --card-accent: #62745b;
  --card-muted: #56634f;
  --card-bg: #e4e8dd;
  --card-bg-hover: #eaeee6;
}

.script-card:hover {
  background: var(--card-bg-hover);
  border-color: color-mix(in srgb, var(--card-accent) 30%, transparent);
}

.script-card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

.script-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.script-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(32px, 3.4vw, 44px);
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.035em;
}

.script-jp {
  margin: 5px 0 0;
  color: var(--card-muted);
  font-family: var(--font-jp);
  font-size: 11px;
  letter-spacing: 0.1em;
}

.script-arrow {
  display: grid;
  flex: none;
  place-items: center;
  width: 31px;
  height: 31px;
  color: var(--card-accent);
  border: 1px solid color-mix(in srgb, var(--card-accent) 28%, transparent);
  border-radius: 50%;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    transform 180ms ease;
}

.script-card:hover .script-arrow {
  color: #f8f2e8;
  background: var(--card-accent);
  transform: translate(1px, -1px);
}

.script-watermark {
  position: absolute;
  right: 18px;
  bottom: -20px;
  z-index: 0;
  color: var(--card-accent);
  font-family: var(--font-jp);
  font-size: clamp(130px, 13vw, 190px);
  font-weight: 400;
  line-height: 1;
  opacity: 0.1;
  pointer-events: none;
  transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

.script-card:hover .script-watermark {
  transform: translateY(-4px);
}

.script-progress {
  position: relative;
  z-index: 1;
  width: 100%;
  margin-top: auto;
  padding-top: 58px;
}

.script-progress > span {
  display: block;
  color: var(--card-muted);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.01em;
}

.script-track {
  height: 3px;
  margin-top: 8px;
  overflow: hidden;
  background: rgba(35, 36, 31, 0.12);
  border-radius: 99px;
}

.script-track span {
  display: block;
  height: 100%;
  background: var(--card-accent);
  border-radius: inherit;
  transition: width 500ms cubic-bezier(0.22, 1, 0.36, 1);
}

.week {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr) auto;
  gap: 32px;
  align-items: end;
  padding-top: 22px;
  margin-top: 34px;
  border-top: 1px solid var(--line);
}

.week-heading h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.03em;
}

.week-heading p {
  margin: 6px 0 0;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8.5px;
}

.week-chart {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 9px;
  height: 58px;
}

.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  min-width: 0;
}

.week-bar-track {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  height: 40px;
  border-bottom: 1px solid rgba(35, 36, 31, 0.1);
}

.week-bar {
  display: block;
  width: min(24px, 60%);
  background: var(--accent);
  border-radius: 3px 3px 1px 1px;
  transition: height 450ms cubic-bezier(0.22, 1, 0.36, 1);
}

.week-day:not(.active) .week-bar {
  background: rgba(35, 36, 31, 0.1);
}

.week-day.today .week-bar {
  background: var(--ink);
}

.week-day-label {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8px;
  line-height: 1;
}

.week-day.today .week-day-label {
  color: var(--ink);
}

.week-accuracy {
  padding-bottom: 15px;
  margin: 0;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8.5px;
  white-space: nowrap;
}

@media (max-width: 1180px) {
  .welcome {
    grid-template-columns: 1fr;
    gap: 25px;
    margin-bottom: 32px;
  }

  .today {
    width: 100%;
    max-width: 380px;
  }
}

@media (max-width: 980px) {
  .app-shell {
    display: block;
  }

  .dashboard {
    padding-top: 28px;
  }
}

@media (max-width: 860px) {
  .week {
    grid-template-columns: 1fr;
    gap: 18px;
    margin-top: 28px;
  }

  .week-heading {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
  }

  .week-heading p {
    margin: 0;
  }

  .week-chart {
    height: 52px;
  }

  .week-bar-track {
    height: 34px;
  }

  .week-accuracy {
    padding-bottom: 0;
  }
}

@media (max-width: 700px) {
  .dashboard {
    padding: 24px 20px 26px;
  }

  .welcome h1 {
    font-size: clamp(45px, 13vw, 58px);
  }

  .script-grid {
    gap: 10px;
  }

  .script-card {
    min-height: 214px;
    padding: 15px 14px 14px;
  }

  .script-head {
    gap: 8px;
  }

  .script-head h2 {
    font-size: clamp(22px, 6.3vw, 30px);
  }

  .script-jp {
    margin-top: 4px;
    font-size: 9.5px;
  }

  .script-arrow {
    width: 25px;
    height: 25px;
  }

  .script-arrow svg {
    width: 13px;
    height: 13px;
  }

  .script-watermark {
    right: 2px;
    bottom: -5px;
    font-size: clamp(88px, 26vw, 122px);
    opacity: 0.11;
  }

  .script-progress {
    padding-top: 36px;
  }

  .script-progress > span {
    font-size: 7.5px;
  }

  .script-track {
    margin-top: 7px;
  }
}

@media (max-width: 380px) {
  .today-meta {
    font-size: 9.5px;
  }

  .script-card {
    min-height: 205px;
    padding-inline: 12px;
  }

  .script-head h2 {
    font-size: 21px;
  }

  .script-jp {
    font-size: 9px;
  }

  .script-progress > span {
    font-size: 7px;
  }
}
</style>

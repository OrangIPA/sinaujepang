<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import BrandMark from '../components/BrandMark.vue'
import ProgressRing from '../components/ProgressRing.vue'
import {
  KANA_GROUPS,
  SCRIPT_META,
  buildQueue,
  getGroup,
  type GroupId,
  type KanaEntry,
  type ScriptId,
} from '../data/kana'
import { SESSION_LENGTH, recordSession, type SessionPrompt } from '../lib/progress'

const props = defineProps<{ script: ScriptId }>()
const router = useRouter()

const activeGroupId = ref<GroupId>('basic')
const activeGroup = computed(() => getGroup(props.script, activeGroupId.value))
const activeRows = computed(() => activeGroup.value.rows)
const selectedRowIds = ref<string[]>(activeGroup.value.rows.map((kanaRow) => kanaRow.id))
const selectedRows = computed(() =>
  activeRows.value.filter((kanaRow) => selectedRowIds.value.includes(kanaRow.id)),
)
const activeKanaPool = computed(() => selectedRows.value.flatMap((kanaRow) => kanaRow.kana))
const allRowsSelected = computed(() => selectedRowIds.value.length === activeRows.value.length)
const scriptMeta = computed(() => SCRIPT_META[props.script])

const queue = ref<KanaEntry[]>(buildQueue(activeKanaPool.value, SESSION_LENGTH))
const currentIndex = ref(0)
const current = computed(() => queue.value[currentIndex.value] ?? null)

const inputEl = ref<HTMLInputElement | null>(null)
const stageEl = ref<HTMLElement | null>(null)
const rowsFilterEl = ref<HTMLElement | null>(null)
const rowsOpen = ref(false)
const isFocused = ref(false)
const isTransitioning = ref(false)
const isCorrect = ref(false)
const isWrong = ref(false)

const completed = ref(0)
const cleanAnswers = ref(0)
const correctKeystrokes = ref(0)
const missCount = ref(0)
const currentStreak = ref(0)
const bestStreak = ref(0)
const promptMistakes = ref(0)
const sessionPrompts = ref<SessionPrompt[]>([])

let previousInputValue = ''

const startedAt = ref<number | null>(null)
const elapsedMs = ref(0)
const finished = ref(false)

interface SessionResult {
  answered: number
  clean: number
  errors: number
  durationMs: number
  accuracy: number
  kpm: number
  bestStreak: number
}

const result = ref<SessionResult | null>(null)

const emptyResult: SessionResult = {
  answered: 0,
  clean: 0,
  errors: 0,
  durationMs: 0,
  accuracy: 0,
  kpm: 0,
  bestStreak: 0,
}
const resultStats = computed(() => result.value ?? emptyResult)

let timerId: number | undefined
let advanceTimer: number | undefined
let wrongTimer: number | undefined

const groupTabs = computed(() => KANA_GROUPS[props.script])
const currentNumber = computed(() => Math.min(currentIndex.value + 1, SESSION_LENGTH))

const formattedElapsed = computed(() => formatClock(elapsedMs.value))
const accuracyDisplay = computed(() => {
  const totalKeystrokes = correctKeystrokes.value + missCount.value
  if (totalKeystrokes === 0) return '—'
  return `${Math.round((correctKeystrokes.value / totalKeystrokes) * 100)}%`
})
const paceDisplay = computed(() => {
  if (!startedAt.value || elapsedMs.value < 700 || completed.value === 0) return '—'
  return String(Math.round((completed.value / elapsedMs.value) * 60000))
})

const resultMessage = computed(() => {
  const accuracy = resultStats.value.accuracy
  if (accuracy === 100) return 'Clean sweep. Every keystroke landed.'
  if (accuracy >= 92) return 'A sharp, steady run.'
  if (accuracy >= 75) return 'Good rhythm. Keep it close.'
  if (accuracy >= 55) return 'The tricky ones are starting to stick.'
  return 'Every pass makes the shape more familiar.'
})

function isRowSelected(rowId: string) {
  return selectedRowIds.value.includes(rowId)
}

function toggleRowFilter(rowId: string) {
  if (isRowSelected(rowId)) {
    if (selectedRowIds.value.length === 1) return
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== rowId)
  } else {
    selectedRowIds.value = [...selectedRowIds.value, rowId]
  }

  startNewSession(false)
}

function selectAllRows() {
  if (allRowsSelected.value) return
  selectedRowIds.value = activeRows.value.map((kanaRow) => kanaRow.id)
  startNewSession(false)
}

function toggleRowsPanel() {
  if (rowsOpen.value) {
    closeRowsPanel(true)
    return
  }

  rowsOpen.value = true
}

function closeRowsPanel(refocus = true) {
  rowsOpen.value = false
  if (refocus) focusInput()
}

function handleDocumentPointerDown(event: PointerEvent) {
  if (!rowsOpen.value || !(event.target instanceof Node)) return
  if (rowsFilterEl.value?.contains(event.target)) return

  rowsOpen.value = false
}

function formatClock(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000)
  const minutesPart = Math.floor(totalSeconds / 60)
  const secondsPart = totalSeconds % 60
  return `${String(minutesPart).padStart(2, '0')}:${String(secondsPart).padStart(2, '0')}`
}

function focusInput() {
  if (finished.value) return
  void nextTick(() => {
    inputEl.value?.focus({ preventScroll: true })
    if (document.activeElement === inputEl.value) {
      isFocused.value = true
    }
  })
}

function handleWindowFocus() {
  if (finished.value || rowsOpen.value) return
  if (document.activeElement !== inputEl.value) {
    inputEl.value?.focus({ preventScroll: true })
  }
  isFocused.value = document.activeElement === inputEl.value
}

function startTimer() {
  if (startedAt.value !== null) return
  startedAt.value = Date.now()
  elapsedMs.value = 0
  timerId = window.setInterval(() => {
    if (startedAt.value !== null) elapsedMs.value = Date.now() - startedAt.value
  }, 250)
}

function stopTimer() {
  if (timerId !== undefined) {
    window.clearInterval(timerId)
    timerId = undefined
  }
}

function clearInput() {
  if (inputEl.value) inputEl.value.value = ''
  previousInputValue = ''
}

function flashWrong() {
  isWrong.value = true

  stageEl.value?.animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-5px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(0)' },
    ],
    { duration: 230, easing: 'ease-in-out' },
  )

  if (wrongTimer !== undefined) window.clearTimeout(wrongTimer)
  wrongTimer = window.setTimeout(() => {
    isWrong.value = false
  }, 360)
}

function registerMistake() {
  promptMistakes.value += 1
  missCount.value += 1
  currentStreak.value = 0
  flashWrong()
}

function isExactAnswer(value: string): boolean {
  return current.value?.romaji.includes(value) ?? false
}

function isAnswerPrefix(value: string): boolean {
  return current.value?.romaji.some((answer) => answer.startsWith(value)) ?? false
}

function longestValidPrefix(value: string): string {
  let longest = ''
  for (const answer of current.value?.romaji ?? []) {
    for (let length = 1; length <= Math.min(value.length, answer.length); length += 1) {
      const part = value.slice(0, length)
      if (part === answer.slice(0, length) && part.length > longest.length) {
        longest = part
      }
    }
  }
  return longest
}

function handleBeforeInput(event: Event) {
  const inputEvent = event as InputEvent

  if (finished.value || isTransitioning.value || !inputEl.value) {
    event.preventDefault()
    return
  }

  if (inputEvent.inputType === 'insertCompositionText') {
    event.preventDefault()
    return
  }

  if (inputEvent.inputType !== 'insertText' || !inputEvent.data) return

  const letters = inputEvent.data.toLowerCase()
  if (!/^[a-z]+$/.test(letters)) {
    event.preventDefault()
    return
  }

  startTimer()
  const nextValue = inputEl.value.value.toLowerCase() + letters

  if (!isExactAnswer(nextValue) && !isAnswerPrefix(nextValue)) {
    event.preventDefault()
    registerMistake()
  }
}

function handleInput() {
  if (finished.value || isTransitioning.value || !inputEl.value) return

  const rawValue = inputEl.value.value.toLowerCase()

  if (rawValue !== inputEl.value.value) {
    inputEl.value.value = rawValue
  }

  if (!rawValue) {
    previousInputValue = ''
    return
  }

  startTimer()

  if (!isExactAnswer(rawValue) && !isAnswerPrefix(rawValue)) {
    const validPrefix = longestValidPrefix(rawValue)
    correctKeystrokes.value += Math.max(0, validPrefix.length - previousInputValue.length)
    previousInputValue = validPrefix
    inputEl.value.value = validPrefix
    registerMistake()
    return
  }

  correctKeystrokes.value += Math.max(0, rawValue.length - previousInputValue.length)
  previousInputValue = rawValue

  if (isExactAnswer(rawValue)) {
    completePrompt(rawValue)
  }
}

function completePrompt(answer: string) {
  if (!current.value) return

  isTransitioning.value = true
  isCorrect.value = true
  isWrong.value = false
  if (inputEl.value) inputEl.value.value = answer

  const clean = promptMistakes.value === 0
  if (clean) {
    cleanAnswers.value += 1
    currentStreak.value += 1
    bestStreak.value = Math.max(bestStreak.value, currentStreak.value)
  } else {
    currentStreak.value = 0
  }

  sessionPrompts.value.push({
    char: current.value.char,
    clean,
    mistakes: promptMistakes.value,
  })
  completed.value += 1

  advanceTimer = window.setTimeout(() => {
    isCorrect.value = false
    isTransitioning.value = false
    promptMistakes.value = 0

    if (completed.value >= SESSION_LENGTH) {
      finishSession()
      return
    }

    currentIndex.value += 1
    clearInput()
    focusInput()
  }, 360)
}

function finishSession() {
  if (finished.value) return

  isTransitioning.value = false
  isCorrect.value = false
  isWrong.value = false
  stopTimer()

  const durationMs = Math.max(1000, startedAt.value === null ? 0 : Date.now() - startedAt.value)
  const totalKeystrokes = correctKeystrokes.value + missCount.value
  const accuracy = totalKeystrokes
    ? Math.round((correctKeystrokes.value / totalKeystrokes) * 100)
    : 0
  const kpm = Math.round((completed.value / durationMs) * 60000)

  result.value = {
    answered: completed.value,
    clean: cleanAnswers.value,
    errors: missCount.value,
    durationMs,
    accuracy,
    kpm,
    bestStreak: bestStreak.value,
  }

  recordSession({
    script: props.script,
    group: activeGroupId.value,
    answered: completed.value,
    clean: cleanAnswers.value,
    correctKeystrokes: correctKeystrokes.value,
    errors: missCount.value,
    durationMs,
    bestStreak: bestStreak.value,
    prompts: [...sessionPrompts.value],
  })

  finished.value = true
  isFocused.value = false
  inputEl.value?.blur()
}

function startNewSession(shouldFocus = true) {
  if (advanceTimer !== undefined) window.clearTimeout(advanceTimer)
  if (wrongTimer !== undefined) window.clearTimeout(wrongTimer)
  stopTimer()

  queue.value = buildQueue(activeKanaPool.value, SESSION_LENGTH)
  currentIndex.value = 0
  completed.value = 0
  cleanAnswers.value = 0
  correctKeystrokes.value = 0
  missCount.value = 0
  currentStreak.value = 0
  bestStreak.value = 0
  promptMistakes.value = 0
  sessionPrompts.value = []
  previousInputValue = ''
  startedAt.value = null
  elapsedMs.value = 0
  finished.value = false
  result.value = null
  isTransitioning.value = false
  isCorrect.value = false
  isWrong.value = false
  clearInput()

  if (shouldFocus) focusInput()
}

function selectGroup(groupId: GroupId) {
  if (groupId === activeGroupId.value) {
    focusInput()
    return
  }

  activeGroupId.value = groupId
  selectedRowIds.value = activeGroup.value.rows.map((kanaRow) => kanaRow.id)
  rowsOpen.value = false
  startNewSession()
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return

  if (rowsOpen.value) {
    closeRowsPanel(true)
    return
  }

  void router.push('/')
}

watch(
  () => props.script,
  () => {
    rowsOpen.value = false
    startNewSession()
  },
)

onMounted(() => {
  window.addEventListener('keydown', handleWindowKeydown)
  window.addEventListener('focus', handleWindowFocus)
  window.addEventListener('pointerdown', handleDocumentPointerDown)
  focusInput()
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleWindowKeydown)
  window.removeEventListener('focus', handleWindowFocus)
  window.removeEventListener('pointerdown', handleDocumentPointerDown)
  stopTimer()
  if (advanceTimer !== undefined) window.clearTimeout(advanceTimer)
  if (wrongTimer !== undefined) window.clearTimeout(wrongTimer)
})
</script>

<template>
  <div class="practice-page">
    <header class="practice-header">
      <BrandMark />

      <nav class="script-switch" aria-label="Choose a script">
        <RouterLink to="/hiragana" class="script-tab" active-class="is-active">
          <span class="script-tab-glyph" lang="ja">あ</span>
          <span>Hiragana</span>
        </RouterLink>
        <RouterLink to="/katakana" class="script-tab" active-class="is-active">
          <span class="script-tab-glyph" lang="ja">ア</span>
          <span>Katakana</span>
        </RouterLink>
      </nav>

      <div class="header-actions">
        <button
          class="header-action"
          type="button"
          aria-label="Restart session"
          @click="startNewSession()"
        >
          <AppIcon name="refresh" :size="15" />
          <span class="action-label">Restart</span>
        </button>
        <RouterLink
          to="/"
          class="header-action header-exit"
          aria-label="Exit practice and return to overview"
        >
          <span class="action-label">Exit</span>
          <AppIcon name="x" :size="15" />
        </RouterLink>
      </div>
    </header>

    <main class="practice-main">
      <template v-if="!finished">
        <div class="practice-toolbar">
          <div class="group-tabs" role="group" aria-label="Kana set">
            <span class="toolbar-label">Set</span>
            <button
              v-for="group in groupTabs"
              :key="group.id"
              type="button"
              class="group-tab"
              :class="{ 'is-active': group.id === activeGroupId }"
              :aria-pressed="group.id === activeGroupId"
              @click="selectGroup(group.id)"
            >
              {{ group.name }}
              <span>{{ group.kana.length }}</span>
            </button>
          </div>

          <div ref="rowsFilterEl" class="rows-filter">
            <button
              type="button"
              class="rows-trigger"
              :class="{ 'is-open': rowsOpen }"
              :aria-expanded="rowsOpen"
              aria-controls="rows-panel"
              :aria-label="`Choose rows. ${selectedRowIds.length} of ${activeRows.length} rows selected.`"
              @click="toggleRowsPanel"
            >
              <AppIcon name="sliders" :size="14" />
              <span>Rows</span>
              <span class="rows-trigger-count">
                {{ selectedRowIds.length }}<em>/{{ activeRows.length }}</em>
              </span>
              <span class="rows-chevron" :class="{ 'is-open': rowsOpen }">
                <AppIcon name="chevron-down" :size="12" />
              </span>
            </button>

            <div
              v-if="rowsOpen"
              id="rows-panel"
              class="rows-panel"
              role="group"
              aria-label="Choose rows to practice"
            >
              <div class="rows-panel-head">
                <span>Include rows</span>
                <button
                  v-if="!allRowsSelected"
                  type="button"
                  class="rows-select-all"
                  @click="selectAllRows"
                >
                  Select all
                </button>
              </div>

              <div class="rows-list">
                <label
                  v-for="kanaRow in activeRows"
                  :key="kanaRow.id"
                  class="row-option"
                  :class="{ 'is-selected': isRowSelected(kanaRow.id) }"
                >
                  <input
                    class="row-toggle"
                    type="checkbox"
                    :checked="isRowSelected(kanaRow.id)"
                    :disabled="selectedRowIds.length === 1 && isRowSelected(kanaRow.id)"
                    @change="toggleRowFilter(kanaRow.id)"
                  />
                  <span class="row-check" aria-hidden="true">
                    <AppIcon name="check" :size="10" :stroke-width="2.4" />
                  </span>
                  <span class="row-key">{{ kanaRow.label }}</span>
                  <span class="row-kana" lang="ja">
                    {{ kanaRow.kana.map((entry) => entry.char).join(' ') }}
                  </span>
                </label>
              </div>

              <div class="rows-panel-foot">
                <span>{{ selectedRowIds.length }} of {{ activeRows.length }} rows</span>
                <button type="button" class="rows-done" @click="closeRowsPanel(true)">
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="mobile-stats" aria-label="Session statistics">
          <div class="mobile-stat">
            <span>Time</span>
            <strong>{{ formattedElapsed }}</strong>
          </div>
          <div class="mobile-stat">
            <span>Accuracy</span>
            <strong>{{ accuracyDisplay }}</strong>
          </div>
          <div class="mobile-stat">
            <span>Pace</span>
            <strong>{{ paceDisplay }}</strong>
          </div>
          <div class="mobile-stat">
            <span>Streak</span>
            <strong>{{ currentStreak }}</strong>
          </div>
        </div>

        <section
          ref="stageEl"
          class="practice-frame"
          :class="{ 'is-focused': isFocused }"
          :aria-label="`${scriptMeta.name} practice`"
        >
          <aside class="rail rail-left" aria-hidden="true">
            <div class="rail-stats">
              <div class="rail-stat">
                <span class="rail-label">Time</span>
                <strong class="rail-value">{{ formattedElapsed }}</strong>
              </div>
              <div class="rail-stat">
                <span class="rail-label">Accuracy</span>
                <strong class="rail-value">{{ accuracyDisplay }}</strong>
              </div>
            </div>
            <span class="rail-watermark" lang="ja">{{ scriptMeta.jp }}</span>
            <div class="rail-foot">
              <span>Set</span>
              <strong>{{ activeGroup.name }}</strong>
            </div>
          </aside>

          <div
            class="stage"
            :class="{ 'is-correct': isCorrect, 'is-wrong': isWrong }"
            @click="focusInput"
          >
            <div class="stage-top">
              <span class="stage-meta">
                <i aria-hidden="true" />
                {{ scriptMeta.name }}
                <em>/</em>
                {{ activeGroup.name }}
              </span>
              <span class="stage-count">
                {{ String(currentNumber).padStart(2, '0') }}
                <em>/ {{ SESSION_LENGTH }}</em>
              </span>
            </div>

            <div class="prompt-block">
              <div class="kana-area">
                <span class="kana-halo" aria-hidden="true" />
                <span :key="current?.char" class="current-kana" lang="ja">
                  {{ current?.char }}
                </span>
                <span v-if="isCorrect" class="correct-mark" aria-hidden="true">
                  <AppIcon name="check" :size="15" :stroke-width="2.2" />
                </span>
                <span class="sr-only" aria-live="polite">
                  {{ isCorrect ? 'Correct' : isWrong ? 'Not quite. Try again.' : '' }}
                </span>
              </div>

              <div class="entry-area">
                <div class="entry-head">
                  <span>Romaji</span>
                  <span class="entry-feedback" :class="{ 'is-error': isWrong }">
                    <template v-if="isCorrect">Nice</template>
                    <template v-else-if="isWrong">Try again</template>
                  </span>
                </div>
                <input
                  ref="inputEl"
                  class="romaji-input"
                  :class="{ 'is-error': isWrong, 'is-correct': isCorrect }"
                  type="text"
                  inputmode="text"
                  autocomplete="off"
                  autocapitalize="off"
                  autocorrect="off"
                  spellcheck="false"
                  maxlength="6"
                  placeholder="type here"
                  :aria-label="`Type the romaji reading for ${current?.char ?? 'the kana'}`"
                  @beforeinput="handleBeforeInput"
                  @input="handleInput"
                  @focus="isFocused = true"
                  @blur="isFocused = false"
                />
                <div class="input-line" />
              </div>
            </div>

            <div class="stage-progress">
              <span class="progress-caption">{{ completed }} / {{ SESSION_LENGTH }}</span>
              <div
                class="progress-dots"
                role="progressbar"
                :aria-valuenow="completed"
                aria-valuemin="0"
                :aria-valuemax="SESSION_LENGTH"
                aria-label="Characters completed"
              >
                <span
                  v-for="index in SESSION_LENGTH"
                  :key="index"
                  :class="{
                    done: index <= completed,
                    current: index === currentIndex + 1,
                  }"
                />
              </div>
              <span class="progress-caption progress-caption-end">Kana</span>
            </div>

            <button
              v-if="!isFocused && !rowsOpen"
              class="focus-overlay"
              type="button"
              @click.stop="focusInput"
            >
              <span class="focus-pill">
                <AppIcon name="keyboard" :size="15" />
                Click to focus
              </span>
            </button>
          </div>

          <aside class="rail rail-right" aria-hidden="true">
            <div class="rail-stats">
              <div class="rail-stat">
                <span class="rail-label">Pace</span>
                <strong class="rail-value">{{ paceDisplay }}</strong>
                <span class="rail-unit">kana / min</span>
              </div>
              <div class="rail-stat">
                <span class="rail-label">Streak</span>
                <strong class="rail-value">{{ currentStreak }}</strong>
                <span class="rail-unit">clean answers</span>
              </div>
            </div>
            <span class="rail-watermark rail-watermark-right" lang="ja">{{ activeGroup.jp }}</span>
            <div class="rail-foot rail-foot-right">
              <span>Session</span>
              <strong>{{ String(SESSION_LENGTH).padStart(2, '0') }} kana</strong>
            </div>
          </aside>
        </section>

        <footer class="practice-hints">
          <span><kbd>esc</kbd> Exit</span>
          <span class="hint-dot" aria-hidden="true" />
          <span><kbd>⌫</kbd> Refine</span>
        </footer>
      </template>

      <section v-else class="result-panel" aria-label="Session results">
        <span class="result-sun" aria-hidden="true" />
        <div class="result-copy">
          <p class="result-kicker"><span /> Session complete</p>
          <h1 lang="ja">おつかれ<span class="result-period">。</span></h1>
          <p class="result-message">{{ resultMessage }}</p>

          <div class="result-actions">
            <button class="result-primary" type="button" @click="startNewSession()">
              Another round
              <span class="result-primary-icon"><AppIcon name="refresh" :size="15" /></span>
            </button>
            <RouterLink to="/" class="result-secondary">
              Back to overview
              <AppIcon name="arrow-up-right" :size="14" />
            </RouterLink>
          </div>

          <div class="result-meta">
            <span>{{ scriptMeta.name }}</span>
            <i />
            <span>{{ activeGroup.name }}</span>
            <i />
            <span>{{ resultStats.answered }} characters</span>
          </div>
        </div>

        <div class="result-score">
          <div class="result-ring-wrap">
            <ProgressRing
              :value="resultStats.accuracy"
              :size="164"
              :stroke="7"
              color="#f7f0e5"
              track-color="rgba(247, 240, 229, 0.12)"
            >
              <strong class="result-ring-value">{{ resultStats.accuracy }}<small>%</small></strong>
              <span class="result-ring-caption">accuracy</span>
            </ProgressRing>
          </div>

          <div class="result-grid">
            <div class="result-stat">
              <span>Pace</span>
              <strong>{{ resultStats.kpm }}<small>kana/min</small></strong>
            </div>
            <div class="result-stat">
              <span>Time</span>
              <strong>{{ formatClock(resultStats.durationMs) }}</strong>
            </div>
            <div class="result-stat">
              <span>Best streak</span>
              <strong>{{ resultStats.bestStreak }}</strong>
            </div>
            <div class="result-stat">
              <span>Clean answers</span>
              <strong>{{ resultStats.clean }}<small>/ {{ resultStats.answered }}</small></strong>
            </div>
          </div>

          <p class="result-saved"><span /> Saved to this device</p>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.practice-page {
  display: flex;
  flex-direction: column;
  min-height: 100svh;
  background:
    radial-gradient(ellipse at 50% -12%, rgba(255, 253, 246, 0.9), transparent 48%),
    var(--paper);
}

.practice-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 20px;
  width: 100%;
  max-width: 1260px;
  margin: 0 auto;
  padding: 16px clamp(20px, 3.2vw, 38px);
  border-bottom: 1px solid rgba(35, 36, 31, 0.08);
}

.script-switch {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px;
  background: rgba(232, 224, 212, 0.7);
  border: 1px solid rgba(35, 36, 31, 0.06);
  border-radius: 99px;
}

.script-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 13px;
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-decoration: none;
  border-radius: 99px;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    box-shadow 180ms ease;
}

.script-tab:hover {
  color: var(--ink);
}

.script-tab.is-active {
  color: var(--ink);
  background: var(--surface);
  box-shadow: 0 2px 7px rgba(54, 43, 28, 0.08);
}

.script-tab-glyph {
  color: var(--accent);
  font-family: var(--font-jp);
  font-size: 11px;
  line-height: 1;
}

.header-actions {
  display: flex;
  align-items: center;
  justify-self: end;
  gap: 5px;
}

.header-action {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  color: var(--muted);
  font-size: 10.5px;
  font-weight: 600;
  text-decoration: none;
  border: 1px solid transparent;
  border-radius: 8px;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    border-color 180ms ease;
}

.header-action:hover {
  color: var(--ink);
  background: rgba(251, 248, 242, 0.6);
  border-color: var(--line);
}

.practice-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  max-width: 1260px;
  margin: 0 auto;
  padding: 14px clamp(20px, 3.2vw, 38px) 16px;
}

.practice-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  min-height: 49px;
}

.group-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
}

.toolbar-label {
  margin-right: 7px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.group-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: 8px;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    border-color 180ms ease;
}

.group-tab span {
  color: var(--faint);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 400;
  transition: color 180ms ease;
}

.group-tab:hover {
  color: var(--ink);
  background: rgba(251, 248, 242, 0.55);
}

.group-tab.is-active {
  color: var(--ink);
  background: var(--surface);
  border-color: var(--line);
  box-shadow: 0 2px 8px rgba(54, 43, 28, 0.045);
}

.group-tab.is-active span {
  color: var(--accent);
}

.rows-filter {
  position: relative;
  z-index: 20;
}

.rows-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 9px;
  color: var(--muted);
  font-size: 10.5px;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: 8px;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    border-color 180ms ease;
}

.rows-trigger:hover,
.rows-trigger.is-open {
  color: var(--ink);
  background: var(--surface);
  border-color: var(--line);
}

.rows-trigger-count {
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: -0.02em;
}

.rows-trigger-count em {
  color: var(--faint);
  font-style: normal;
}

.rows-chevron {
  display: grid;
  place-items: center;
  transition: transform 180ms ease;
}

.rows-chevron.is-open {
  transform: rotate(180deg);
}

.rows-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: min(334px, calc(100vw - 32px));
  max-height: min(460px, calc(100svh - 180px));
  padding: 13px 13px 11px;
  color: var(--ink);
  background: var(--surface);
  border-radius: 14px;
  box-shadow:
    0 18px 42px rgba(54, 43, 28, 0.16),
    0 2px 8px rgba(54, 43, 28, 0.06);
}

.rows-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 2px 4px 9px;
  color: var(--muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.rows-select-all {
  color: var(--accent-deep);
  font-size: 9.5px;
  font-weight: 700;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.rows-select-all:focus-visible,
.rows-done:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.rows-list {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.row-option {
  position: relative;
  display: grid;
  grid-template-columns: 15px 22px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  padding: 6px 5px;
  cursor: pointer;
  border-radius: 7px;
  transition: background-color 140ms ease;
}

.row-option:hover {
  background: rgba(35, 36, 31, 0.045);
}

.row-toggle {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.row-check {
  display: grid;
  place-items: center;
  width: 15px;
  height: 15px;
  color: transparent;
  background: transparent;
  border: 1px solid #c6bdaf;
  border-radius: 4px;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    border-color 140ms ease;
}

.row-toggle:checked + .row-check {
  color: #f8f2e8;
  background: var(--ink);
  border-color: var(--ink);
}

.row-toggle:disabled + .row-check {
  opacity: 0.45;
}

.row-toggle:focus-visible + .row-check {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.row-key {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 500;
}

.row-kana {
  overflow: hidden;
  color: var(--ink-soft);
  font-family: var(--font-jp);
  font-size: 11.5px;
  letter-spacing: 0.08em;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rows-panel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 4px 0;
  margin-top: 4px;
  border-top: 1px solid rgba(35, 36, 31, 0.08);
}

.rows-panel-foot > span {
  color: var(--faint);
  font-family: var(--font-mono);
  font-size: 8px;
}

.rows-done {
  padding: 6px 13px;
  color: #f8f2e8;
  font-size: 9.5px;
  font-weight: 600;
  background: var(--ink);
  border-radius: 99px;
  transition: background-color 160ms ease;
}

.rows-done:hover {
  background: var(--accent-deep);
}

.mobile-stats {
  display: none;
}

.practice-frame {
  position: relative;
  display: grid;
  flex: 1;
  grid-template-columns: minmax(138px, 0.57fr) minmax(400px, 2.45fr) minmax(138px, 0.57fr);
  min-height: 500px;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 27px;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.7) inset,
    0 22px 55px rgba(54, 43, 28, 0.065);
  transition: border-color 240ms ease;
}

.practice-frame.is-focused {
  border-color: #cbbfae;
}

.rail {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  padding: 27px 23px 23px;
  overflow: hidden;
  background:
    radial-gradient(circle at 10% 4%, rgba(255, 253, 248, 0.85), transparent 45%),
    var(--surface-soft);
}

.rail-left {
  border-right: 1px solid rgba(35, 36, 31, 0.07);
}

.rail-right {
  align-items: flex-end;
  text-align: right;
  border-left: 1px solid rgba(35, 36, 31, 0.07);
}

.rail-stats {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 24px;
}

.rail-right .rail-stats {
  align-items: flex-end;
}

.rail-stat {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rail-right .rail-stat {
  align-items: flex-end;
}

.rail-label {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.rail-value {
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 22px;
  font-weight: 400;
  line-height: 1;
  letter-spacing: -0.05em;
}

.rail-unit {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 7.5px;
  letter-spacing: 0.02em;
}

.rail-watermark {
  position: absolute;
  bottom: 67px;
  left: 15px;
  color: var(--ink);
  font-family: var(--font-jp);
  font-size: 46px;
  line-height: 1;
  letter-spacing: 0.15em;
  opacity: 0.045;
  writing-mode: vertical-rl;
}

.rail-watermark-right {
  right: 14px;
  left: auto;
  font-size: 39px;
}

.rail-foot {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.rail-foot strong {
  color: var(--ink-soft);
  font-family: var(--font-sans);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: none;
}

.rail-foot-right {
  align-items: flex-end;
}

.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 22px 28px 17px;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 252, 246, 0.92), transparent 47%),
    linear-gradient(180deg, rgba(255, 253, 249, 0.5), rgba(247, 242, 233, 0.22));
  cursor: text;
}

.stage::before {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  background-image: radial-gradient(rgba(35, 36, 31, 0.08) 0.65px, transparent 0.65px);
  background-size: 17px 17px;
  mask-image: radial-gradient(circle at 50% 42%, black, transparent 64%);
  opacity: 0.2;
}

.stage-top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.stage-meta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.stage-meta i {
  width: 4px;
  height: 4px;
  background: var(--accent);
  border-radius: 50%;
}

.stage-meta em {
  color: #c1b9ac;
  font-style: normal;
}

.stage-count {
  color: var(--ink-soft);
  font-size: 9px;
  letter-spacing: 0.045em;
}

.stage-count em {
  color: var(--faint);
  font-style: normal;
  font-weight: 400;
}

.prompt-block {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(18px, 5vh, 48px);
  min-height: 0;
}

.kana-area {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 100%;
  height: clamp(190px, 33vh, 310px);
}

.kana-halo {
  position: absolute;
  top: 50%;
  left: 50%;
  width: clamp(210px, 25vw, 330px);
  aspect-ratio: 1;
  pointer-events: none;
  background: radial-gradient(circle, rgba(189, 67, 43, 0.06), transparent 66%);
  border: 1px solid rgba(189, 67, 43, 0.08);
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.kana-halo::after {
  position: absolute;
  inset: 19px;
  content: '';
  border: 1px dashed rgba(35, 36, 31, 0.055);
  border-radius: 50%;
}

.current-kana {
  position: relative;
  z-index: 1;
  color: var(--ink);
  font-family: var(--font-jp);
  font-size: clamp(154px, 17vw, 230px);
  font-weight: 400;
  line-height: 0.9;
  text-align: center;
  animation: kana-in 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: color 160ms ease;
}

@keyframes kana-in {
  from {
    transform: translateY(9px) scale(0.975);
  }
  to {
    transform: translateY(0) scale(1);
  }
}

.stage.is-wrong .current-kana {
  color: var(--accent);
}

.stage.is-correct .current-kana {
  color: var(--sage);
}

.correct-mark {
  position: absolute;
  z-index: 2;
  top: calc(50% - 58px);
  left: calc(50% + 63px);
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  color: #fbf7ee;
  background: var(--sage);
  border-radius: 50%;
  box-shadow: 0 4px 10px rgba(79, 97, 68, 0.2);
  animation: pop-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes pop-in {
  from {
    opacity: 0;
    transform: scale(0.65);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.entry-area {
  position: relative;
  flex: none;
  width: min(330px, 80%);
  margin: 0 auto;
}

.entry-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 5px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.entry-feedback {
  color: var(--accent);
  letter-spacing: 0.04em;
  text-transform: none;
  opacity: 0;
  transition: opacity 140ms ease;
}

.entry-feedback.is-error {
  opacity: 1;
}

.romaji-input {
  display: block;
  width: 100%;
  padding: 8px 4px 9px;
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: clamp(20px, 2vw, 25px);
  font-weight: 400;
  letter-spacing: 0.18em;
  text-align: center;
  text-transform: lowercase;
  background: transparent;
  border: 0;
  outline: none;
}

.romaji-input::placeholder {
  color: #a9a194;
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 0.04em;
  text-transform: lowercase;
}

.romaji-input.is-error {
  color: var(--accent);
}

.romaji-input.is-correct {
  color: var(--sage);
}

.input-line {
  width: 100%;
  height: 1px;
  background: #d8cfc0;
  transition:
    background-color 180ms ease,
    transform 180ms ease;
}

.romaji-input:focus + .input-line {
  background: var(--ink);
  transform: scaleX(1.015);
}

.stage.is-wrong .input-line {
  background: var(--accent);
}

.stage.is-correct .input-line {
  background: var(--sage);
}

.stage-progress {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 21px;
}

.progress-caption {
  flex: none;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
}

.progress-caption-end {
  text-align: right;
}

.progress-dots {
  display: flex;
  flex: 1;
  gap: 4px;
  align-items: center;
}

.progress-dots span {
  flex: 1;
  height: 2px;
  background: rgba(35, 36, 31, 0.1);
  border-radius: 9px;
  transition:
    background-color 220ms ease,
    transform 220ms ease;
}

.progress-dots span.done {
  background: var(--ink);
}

.progress-dots span.current {
  background: var(--accent);
  transform: scaleY(2);
}

.focus-overlay {
  position: absolute;
  z-index: 5;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--ink);
  background: rgba(251, 248, 242, 0.52);
  border-radius: inherit;
  backdrop-filter: blur(2px);
}

.focus-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  color: var(--ink-soft);
  font-size: 10px;
  font-weight: 600;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 99px;
  box-shadow: 0 8px 22px rgba(54, 43, 28, 0.08);
}

.practice-hints {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 35px;
  color: var(--muted);
  font-size: 9px;
  font-weight: 500;
}

.hint-dot {
  width: 2px;
  height: 2px;
  background: #b8b0a3;
  border-radius: 50%;
}

.practice-hints kbd {
  padding: 2px 4px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 8px;
  background: rgba(251, 248, 242, 0.68);
  border: 1px solid rgba(35, 36, 31, 0.09);
  border-radius: 4px;
  box-shadow: 0 1px 0 rgba(35, 36, 31, 0.05);
}

.mobile-stats {
  display: none;
}

.result-panel {
  position: relative;
  display: grid;
  flex: 0 0 auto;
  grid-template-columns: minmax(0, 1.16fr) minmax(310px, 0.84fr);
  width: 100%;
  height: clamp(540px, calc(100svh - 340px), 620px);
  min-height: 540px;
  margin-block: auto;
  overflow: hidden;
  color: #f7f0e5;
  background:
    radial-gradient(circle at 84% 54%, rgba(189, 67, 43, 0.22), transparent 26%),
    linear-gradient(135deg, #252720 0%, #1d1f19 72%);
  border-radius: 27px;
  box-shadow: 0 22px 55px rgba(43, 38, 28, 0.14);
  animation: result-in 450ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes result-in {
  from {
    transform: translateY(10px);
  }
  to {
    transform: translateY(0);
  }
}

.result-sun {
  position: absolute;
  top: 50%;
  right: 18%;
  width: 280px;
  height: 280px;
  pointer-events: none;
  background: var(--accent);
  border-radius: 50%;
  opacity: 0.12;
  transform: translateY(-50%);
}

.result-copy {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 49px 45px;
}

.result-kicker {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 20px;
  color: rgba(247, 240, 229, 0.6);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.result-kicker span {
  width: 5px;
  height: 5px;
  background: var(--accent);
  border-radius: 50%;
}

.result-copy h1 {
  margin: 0;
  color: #f7f0e5;
  font-family: var(--font-jp);
  font-size: clamp(54px, 6vw, 80px);
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
}

.result-period {
  color: var(--accent-soft);
}

.result-message {
  max-width: 300px;
  margin: 18px 0 0;
  color: rgba(247, 240, 229, 0.66);
  font-size: 12.5px;
  line-height: 1.6;
}

.result-actions {
  display: flex;
  align-items: center;
  gap: 21px;
  margin-top: 33px;
}

.result-primary {
  display: inline-flex;
  align-items: center;
  gap: 17px;
  padding: 6px 6px 6px 18px;
  color: var(--ink);
  font-size: 11px;
  font-weight: 700;
  background: #f7f0e5;
  border-radius: 99px;
  transition:
    background-color 200ms ease,
    transform 200ms ease;
}

.result-primary:hover {
  background: #fffaf1;
  transform: translateY(-2px);
}

.result-primary-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  color: #fbf5eb;
  background: var(--accent);
  border-radius: 50%;
  transition: transform 220ms ease;
}

.result-primary:hover .result-primary-icon {
  transform: rotate(-25deg);
}

.result-secondary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(247, 240, 229, 0.55);
  font-size: 10px;
  font-weight: 600;
  text-decoration: none;
  transition: color 180ms ease;
}

.result-secondary:hover {
  color: #f7f0e5;
}

.result-meta {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 37px;
  color: rgba(247, 240, 229, 0.46);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.result-meta i {
  width: 2px;
  height: 2px;
  background: rgba(247, 240, 229, 0.22);
  border-radius: 50%;
}

.result-score {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 37px;
  background: rgba(255, 252, 245, 0.025);
  border-left: 1px solid rgba(247, 240, 229, 0.1);
}

.result-ring-wrap {
  display: grid;
  place-items: center;
}

.result-ring-value {
  color: #f7f0e5;
  font-family: var(--font-display);
  font-size: 42px;
  font-weight: 400;
  line-height: 0.9;
  letter-spacing: -0.06em;
}

.result-ring-value small {
  color: rgba(247, 240, 229, 0.44);
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0;
}

.result-ring-caption {
  margin-top: 6px;
  color: rgba(247, 240, 229, 0.55);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.result-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 21px 33px;
  width: 100%;
  max-width: 288px;
  margin-top: 31px;
  padding-top: 25px;
  border-top: 1px solid rgba(247, 240, 229, 0.11);
}

.result-stat {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.result-stat span {
  color: rgba(247, 240, 229, 0.56);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.result-stat strong {
  color: #f2e9dc;
  font-family: var(--font-mono);
  font-size: 18px;
  font-weight: 400;
  letter-spacing: -0.04em;
}

.result-stat strong small {
  margin-left: 3px;
  color: rgba(247, 240, 229, 0.5);
  font-size: 8px;
  letter-spacing: 0;
}

.result-saved {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 27px 0 0;
  color: rgba(247, 240, 229, 0.48);
  font-size: 8.5px;
  letter-spacing: 0.02em;
}

.result-saved span {
  width: 4px;
  height: 4px;
  background: #9aaa8c;
  border-radius: 50%;
}

@media (max-width: 1100px) {
  .practice-frame {
    grid-template-columns: minmax(120px, 0.48fr) minmax(350px, 2.5fr) minmax(120px, 0.48fr);
  }

  .rail {
    padding-inline: 18px;
  }

  .result-copy {
    padding: 42px 35px;
  }
}

@media (max-width: 920px) {
  .practice-frame {
    grid-template-columns: 1fr;
    min-height: 465px;
  }

  .rail {
    display: none;
  }

  .mobile-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1px;
    margin-bottom: 10px;
    overflow: hidden;
    background: rgba(35, 36, 31, 0.08);
    border: 1px solid var(--line);
    border-radius: 14px;
  }

  .mobile-stat {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 7px;
    padding: 9px 12px;
    background: rgba(251, 248, 242, 0.9);
  }

  .mobile-stat span {
    color: var(--muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .mobile-stat strong {
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 11.5px;
    font-weight: 500;
  }

  .stage {
    padding-bottom: 15px;
  }

  .result-panel {
    grid-template-columns: minmax(0, 1.05fr) minmax(280px, 0.95fr);
    min-height: 500px;
  }

  .result-copy {
    padding: 35px 28px;
  }

  .result-copy h1 {
    font-size: clamp(49px, 7vw, 66px);
  }

  .result-score {
    padding: 28px;
  }
}

@media (max-width: 740px) {
  .practice-header {
    gap: 9px;
    padding-block: 11px;
  }

  .result-panel {
    height: auto;
    min-height: 0;
    margin-block: 0;
  }

  .practice-header :deep(.brand-word) {
    display: none;
  }

  .script-switch {
    padding: 3px;
  }

  .script-tab {
    gap: 5px;
    padding: 6px 10px;
    font-size: 9.5px;
  }

  .script-tab-glyph {
    font-size: 10px;
  }

  .action-label {
    display: none;
  }

  .header-action {
    padding: 7px;
  }

  .header-actions {
    gap: 1px;
  }

  .practice-main {
    padding-top: 8px;
    padding-bottom: 10px;
  }

  .practice-toolbar {
    min-height: 45px;
  }

  .mobile-stat {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 8px 10px;
  }

  .mobile-stat strong {
    font-size: 11px;
  }

  .practice-frame {
    min-height: 350px;
    border-radius: 22px;
  }

  .stage {
    padding: 16px 20px 13px;
  }

  .prompt-block {
    gap: 18px;
  }

  .kana-area {
    height: clamp(150px, 26vh, 200px);
  }

  .current-kana {
    font-size: clamp(118px, 27vh, 185px);
  }

  .kana-halo {
    width: clamp(190px, 55vw, 260px);
  }

  .correct-mark {
    top: calc(50% - 47px);
    left: calc(50% + 51px);
    width: 25px;
    height: 25px;
  }

  .entry-area {
    width: min(300px, 88%);
  }

  .romaji-input {
    font-size: 21px;
  }

  .progress-dots {
    gap: 3px;
  }

  .practice-hints {
    min-height: 28px;
  }

  .result-panel {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-radius: 22px;
  }

  .result-sun {
    top: 18%;
    right: -50px;
    width: 210px;
    height: 210px;
  }

  .result-copy {
    padding: 30px 24px 24px;
  }

  .result-kicker {
    margin-bottom: 15px;
  }

  .result-copy h1 {
    font-size: clamp(48px, 12vw, 62px);
  }

  .result-message {
    margin-top: 13px;
    font-size: 11px;
  }

  .result-actions {
    gap: 17px;
    margin-top: 25px;
  }

  .result-meta {
    margin-top: 25px;
  }

  .result-score {
    padding: 26px 24px 28px;
    border-top: 1px solid rgba(247, 240, 229, 0.1);
    border-left: 0;
  }

  .result-ring-wrap {
    transform: scale(0.9);
  }

  .result-grid {
    max-width: 330px;
    margin-top: 20px;
    padding-top: 20px;
  }

  .result-saved {
    margin-top: 20px;
  }
}

@media (max-width: 460px) {
  .practice-header {
    padding-inline: 14px;
  }

  .script-tab {
    padding-inline: 8px;
  }

  .script-tab-glyph {
    display: none;
  }

  .practice-main {
    padding-inline: 12px;
  }

  .toolbar-label {
    display: none;
  }

  .group-tab {
    gap: 5px;
    padding: 7px 8px;
    font-size: 9.5px;
  }

  .group-tab span {
    display: none;
  }

  .practice-toolbar {
    gap: 8px;
  }

  .rows-trigger {
    gap: 5px;
    padding-inline: 7px;
  }

  .rows-trigger > svg {
    display: none;
  }

  .rows-panel {
    width: calc(100vw - 24px);
    max-height: calc(100svh - 160px);
  }

  .practice-frame {
    min-height: 340px;
  }

  .stage {
    padding: 14px 15px 11px;
  }

  .stage-top {
    font-size: 7.5px;
  }

  .prompt-block {
    gap: 15px;
  }

  .kana-area {
    height: clamp(140px, 25vh, 180px);
  }

  .current-kana {
    font-size: clamp(112px, 25vh, 165px);
  }

  .kana-halo {
    width: min(220px, 72vw);
  }

  .kana-halo::after {
    inset: 13px;
  }

  .correct-mark {
    top: calc(50% - 40px);
    left: calc(50% + 43px);
    width: 23px;
    height: 23px;
  }

  .entry-area {
    width: 92%;
  }

  .stage-progress {
    gap: 8px;
    padding-top: 16px;
  }

  .progress-caption {
    font-size: 7px;
  }

  .mobile-stat {
    padding: 7px 8px;
  }

  .mobile-stat span {
    font-size: 7.5px;
    letter-spacing: 0.03em;
  }

  .mobile-stat strong {
    font-size: 10.5px;
  }

  .practice-hints {
    font-size: 8.5px;
  }

  .result-actions {
    align-items: flex-start;
    flex-direction: column;
    gap: 15px;
  }

  .result-primary {
    padding-left: 16px;
  }

  .result-copy {
    padding: 25px 20px 22px;
  }

  .result-score {
    padding: 22px 20px 24px;
  }

  .result-grid {
    gap: 16px;
  }

  .result-stat strong {
    font-size: 15px;
  }

  .result-meta {
    flex-wrap: wrap;
    gap: 6px;
  }

  .result-message {
    max-width: 260px;
  }
}
</style>

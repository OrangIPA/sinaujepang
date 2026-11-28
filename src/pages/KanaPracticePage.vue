<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import BrandMark from '../components/BrandMark.vue'
import ProgressRing from '../components/ProgressRing.vue'
import {
  DEFAULT_GLYPH_STYLE,
  GLYPH_STYLES,
  buildGlyphPlan,
  type GlyphStyle,
} from '../data/glyphs'
import {
  KANA_GROUPS,
  SCRIPT_META,
  buildQueue,
  getGroup,
  type GroupId,
  type KanaEntry,
  type ScriptId,
} from '../data/kana'
import {
  SESSION_LENGTH_OPTIONS,
  loadPracticePreferences,
  savePracticePreferences,
  type PracticePreferences,
} from '../lib/preferences'
import { recordSession, type SessionPrompt } from '../lib/progress'

const props = defineProps<{ script: ScriptId }>()
const router = useRouter()

let storedPreferences: PracticePreferences = loadPracticePreferences()

function initialGroupId(): GroupId {
  return KANA_GROUPS[props.script].some((group) => group.id === storedPreferences.group)
    ? storedPreferences.group
    : 'basic'
}

function rowsForGroup(groupId: GroupId): string[] {
  const rows = getGroup(props.script, groupId).rows
  const saved = storedPreferences.rows[groupId]
  const selected = saved?.filter((rowId) => rows.some((row) => row.id === rowId)) ?? []

  return selected.length > 0 ? selected : rows.map((row) => row.id)
}

const activeGroupId = ref<GroupId>(initialGroupId())
const activeGroup = computed(() => getGroup(props.script, activeGroupId.value))
const activeRows = computed(() => activeGroup.value.rows)
const selectedRowIds = ref<string[]>(rowsForGroup(activeGroupId.value))
const selectedRows = computed(() =>
  activeRows.value.filter((kanaRow) => selectedRowIds.value.includes(kanaRow.id)),
)
const activeKanaPool = computed(() => selectedRows.value.flatMap((kanaRow) => kanaRow.kana))
const allRowsSelected = computed(() => selectedRowIds.value.length === activeRows.value.length)
const scriptMeta = computed(() => SCRIPT_META[props.script])
const sessionLength = ref(storedPreferences.sessionLength)

const queue = ref<KanaEntry[]>(buildQueue(activeKanaPool.value, sessionLength.value))
const currentIndex = ref(0)
const current = computed(() => queue.value[currentIndex.value] ?? null)
const glyphPlan = ref<GlyphStyle[]>(buildGlyphPlan(sessionLength.value))
const currentGlyphStyle = computed(
  () => glyphPlan.value[currentIndex.value] ?? DEFAULT_GLYPH_STYLE,
)

const inputEl = ref<HTMLInputElement | null>(null)
const stageEl = ref<HTMLElement | null>(null)
const rowsFilterEl = ref<HTMLElement | null>(null)
const rowsOpen = ref(false)
const lengthFilterEl = ref<HTMLElement | null>(null)
const lengthOpen = ref(false)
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
const currentNumber = computed(() => Math.min(currentIndex.value + 1, sessionLength.value))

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

function persistPreferences() {
  storedPreferences = {
    version: 1,
    group: activeGroupId.value,
    rows: {
      ...storedPreferences.rows,
      [activeGroupId.value]: [...selectedRowIds.value],
    },
    sessionLength: sessionLength.value,
  }
  savePracticePreferences(storedPreferences)
}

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

  lengthOpen.value = false
  rowsOpen.value = true
}

function closeRowsPanel(refocus = true) {
  rowsOpen.value = false
  if (refocus) focusInput()
}

function toggleLengthPanel() {
  if (lengthOpen.value) {
    closeLengthPanel(true)
    return
  }

  rowsOpen.value = false
  lengthOpen.value = true
}

function closeLengthPanel(refocus = true) {
  lengthOpen.value = false
  if (refocus) focusInput()
}

function selectSessionLength(length: number) {
  closeLengthPanel(false)

  if (length === sessionLength.value) {
    focusInput()
    return
  }

  sessionLength.value = length
  startNewSession()
}

function handleDocumentPointerDown(event: PointerEvent) {
  if (!(event.target instanceof Node)) return

  if (rowsOpen.value && !rowsFilterEl.value?.contains(event.target)) {
    rowsOpen.value = false
  }

  if (lengthOpen.value && !lengthFilterEl.value?.contains(event.target)) {
    lengthOpen.value = false
  }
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

function warmGlyphFonts() {
  if (!('fonts' in document)) return

  for (const style of GLYPH_STYLES) {
    void document.fonts.load(`1em "${style.family}"`, 'あア').catch(() => {
      // If a face fails, the glyph falls back to the next family in its stack.
    })
  }
}

function handleWindowFocus() {
  if (finished.value || rowsOpen.value || lengthOpen.value) return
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

    if (completed.value >= sessionLength.value) {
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

  queue.value = buildQueue(activeKanaPool.value, sessionLength.value)
  glyphPlan.value = buildGlyphPlan(sessionLength.value)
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
  selectedRowIds.value = rowsForGroup(groupId)
  rowsOpen.value = false
  startNewSession()
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return

  if (lengthOpen.value) {
    closeLengthPanel(true)
    return
  }

  if (rowsOpen.value) {
    closeRowsPanel(true)
    return
  }

  void router.push('/')
}

watch([activeGroupId, selectedRowIds, sessionLength], persistPreferences)

watch(
  () => props.script,
  () => {
    rowsOpen.value = false
    lengthOpen.value = false
    startNewSession()
  },
)

onMounted(() => {
  window.addEventListener('keydown', handleWindowKeydown)
  window.addEventListener('focus', handleWindowFocus)
  window.addEventListener('pointerdown', handleDocumentPointerDown)
  warmGlyphFonts()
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
  <div class="flex min-h-svh flex-col bg-paper bg-practice-wash">
    <header
      class="mx-auto grid w-full max-w-[1260px] grid-cols-[1fr_auto_1fr] items-center gap-5 border-b border-ink/[0.08] px-[clamp(20px,3.2vw,38px)] py-4 max-[740px]:gap-[9px] max-[740px]:py-[11px] max-[740px]:[&_.brand-word]:hidden max-[460px]:px-3.5"
    >
      <BrandMark />

      <nav
        class="flex items-center gap-[3px] rounded-full border border-ink/[0.06] bg-[#e8e0d4]/70 p-1 max-[740px]:p-[3px]"
        aria-label="Choose a script"
      >
        <RouterLink
          to="/hiragana"
          class="inline-flex items-center gap-[7px] rounded-full px-[13px] py-[7px] text-[11px] font-semibold tracking-[-0.01em] text-muted no-underline transition-[color,background-color,box-shadow] duration-[180ms] ease-[ease] hover:text-ink is-active:bg-surface is-active:text-ink is-active:shadow-tab max-[740px]:gap-[5px] max-[740px]:px-2.5 max-[740px]:py-1.5 max-[740px]:text-[9.5px] max-[460px]:px-2"
          active-class="is-active"
        >
          <span class="font-jp text-[11px] leading-none text-accent max-[740px]:text-[10px] max-[460px]:hidden" lang="ja">あ</span>
          <span>Hiragana</span>
        </RouterLink>
        <RouterLink
          to="/katakana"
          class="inline-flex items-center gap-[7px] rounded-full px-[13px] py-[7px] text-[11px] font-semibold tracking-[-0.01em] text-muted no-underline transition-[color,background-color,box-shadow] duration-[180ms] ease-[ease] hover:text-ink is-active:bg-surface is-active:text-ink is-active:shadow-tab max-[740px]:gap-[5px] max-[740px]:px-2.5 max-[740px]:py-1.5 max-[740px]:text-[9.5px] max-[460px]:px-2"
          active-class="is-active"
        >
          <span class="font-jp text-[11px] leading-none text-accent max-[740px]:text-[10px] max-[460px]:hidden" lang="ja">ア</span>
          <span>Katakana</span>
        </RouterLink>
      </nav>

      <div class="flex items-center justify-self-end gap-[5px] max-[740px]:gap-px">
        <button
          class="inline-flex cursor-pointer items-center gap-[7px] rounded-lg border border-transparent px-2.5 py-[7px] text-[10.5px] font-semibold text-muted no-underline transition-[color,background-color,border-color] duration-[180ms] ease-[ease] hover:border-line hover:bg-surface/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[740px]:p-[7px]"
          type="button"
          aria-label="Restart session"
          @click="startNewSession()"
        >
          <AppIcon name="refresh" :size="15" />
          <span class="max-[740px]:hidden">Restart</span>
        </button>
        <RouterLink
          to="/"
          class="inline-flex items-center gap-[7px] rounded-lg border border-transparent px-2.5 py-[7px] text-[10.5px] font-semibold text-muted no-underline transition-[color,background-color,border-color] duration-[180ms] ease-[ease] hover:border-line hover:bg-surface/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[740px]:p-[7px]"
          aria-label="Exit practice and return to overview"
        >
          <span class="max-[740px]:hidden">Exit</span>
          <AppIcon name="x" :size="15" />
        </RouterLink>
      </div>
    </header>

    <main
      class="mx-auto flex w-full max-w-[1260px] flex-1 flex-col px-[clamp(20px,3.2vw,38px)] pb-4 pt-3.5 max-[740px]:pb-2.5 max-[740px]:pt-2 max-[460px]:px-3"
    >
      <template v-if="!finished">
        <div class="flex min-h-[49px] items-center justify-between gap-[18px] max-[740px]:min-h-[45px] max-[460px]:gap-2">
          <div class="flex items-center gap-1" role="group" aria-label="Kana set">
            <span
              class="mr-[7px] font-mono text-[8.5px] font-medium uppercase tracking-[0.13em] text-muted max-[460px]:hidden"
              >Set</span
            >
            <button
              v-for="group in groupTabs"
              :key="group.id"
              type="button"
              class="group inline-flex cursor-pointer items-center gap-[7px] rounded-lg border border-transparent px-2.5 py-[7px] text-[11px] font-semibold text-muted transition-[color,background-color,border-color] duration-[180ms] ease-[ease] hover:bg-surface/55 hover:text-ink is-active:border-line is-active:bg-surface is-active:text-ink is-active:shadow-group-tab focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[460px]:gap-[5px] max-[460px]:px-2 max-[460px]:py-[7px] max-[460px]:text-[9.5px]"
              :class="{ 'is-active': group.id === activeGroupId }"
              :aria-pressed="group.id === activeGroupId"
              @click="selectGroup(group.id)"
            >
              {{ group.name }}
              <span
                class="font-mono text-[8.5px] font-normal text-faint transition-colors duration-[180ms] group-[.is-active]:text-accent max-[460px]:hidden"
                >{{ group.kana.length }}</span
              >
            </button>
          </div>

          <div class="flex items-center gap-1 max-[460px]:gap-0">
            <div ref="lengthFilterEl" class="relative z-20">
              <button
                type="button"
                class="inline-flex cursor-pointer items-center gap-[7px] rounded-lg border border-transparent px-2.5 py-[7px] text-[10.5px] font-semibold text-muted transition-[color,background-color,border-color] duration-[180ms] ease-[ease] hover:border-line hover:bg-surface hover:text-ink is-open:border-line is-open:bg-surface is-open:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[460px]:gap-[5px] max-[460px]:px-[7px] max-[460px]:[&>svg]:hidden"
                :class="{ 'is-open': lengthOpen }"
                :aria-expanded="lengthOpen"
                aria-controls="length-panel"
                :aria-label="`Choose round length. ${sessionLength} kana per round.`"
                @click="toggleLengthPanel"
              >
                <AppIcon name="timer" :size="14" />
                <span class="max-[460px]:hidden">Length</span>
                <span class="font-mono text-[8.5px] font-medium tracking-[-0.02em] text-ink-soft">{{ sessionLength }}</span>
                <span
                  class="grid place-items-center transition-transform duration-[180ms]"
                  :class="{ 'is-open': lengthOpen }"
                >
                  <AppIcon name="chevron-down" :size="12" />
                </span>
              </button>

              <div
                v-if="lengthOpen"
                id="length-panel"
                class="absolute right-0 top-[calc(100%_+_8px)] z-40 w-[172px] rounded-[14px] bg-surface p-[7px] text-ink shadow-rows-panel"
                role="group"
                aria-label="Choose round length"
              >
                <p
                  class="px-2 pb-1.5 pt-1 font-mono text-[8px] font-medium uppercase tracking-[0.13em] text-muted"
                >
                  Kana per round
                </p>
                <button
                  v-for="option in SESSION_LENGTH_OPTIONS"
                  :key="option"
                  type="button"
                  class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[7px] px-2 py-[7px] text-[11px] font-semibold text-ink-soft transition-colors duration-[140ms] hover:bg-ink/[0.045] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  :class="{ 'bg-ink/[0.045] text-ink': option === sessionLength }"
                  :aria-pressed="option === sessionLength"
                  @click="selectSessionLength(option)"
                >
                  <span>{{ option }} kana</span>
                  <span
                    class="grid size-[15px] place-items-center rounded-full transition-colors duration-[140ms]"
                    :class="option === sessionLength ? 'bg-ink text-[#f8f2e8]' : 'text-transparent'"
                    aria-hidden="true"
                  >
                    <AppIcon name="check" :size="9" :stroke-width="2.6" />
                  </span>
                </button>
              </div>
            </div>

            <div ref="rowsFilterEl" class="relative z-20">
              <button
                type="button"
                class="inline-flex cursor-pointer items-center gap-[7px] rounded-lg border border-transparent px-2.5 py-[7px] text-[10.5px] font-semibold text-muted transition-[color,background-color,border-color] duration-[180ms] ease-[ease] hover:border-line hover:bg-surface hover:text-ink is-open:border-line is-open:bg-surface is-open:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[460px]:gap-[5px] max-[460px]:px-[7px] max-[460px]:[&>svg]:hidden"
                :class="{ 'is-open': rowsOpen }"
                :aria-expanded="rowsOpen"
                aria-controls="rows-panel"
                :aria-label="`Choose rows. ${selectedRowIds.length} of ${activeRows.length} rows selected.`"
                @click="toggleRowsPanel"
              >
                <AppIcon name="sliders" :size="14" />
                <span>Rows</span>
                <span class="font-mono text-[8.5px] font-medium tracking-[-0.02em] text-ink-soft"
                  >{{ selectedRowIds.length }}<em class="not-italic text-faint">/{{ activeRows.length }}</em></span
                >
                <span
                  class="grid place-items-center transition-transform duration-[180ms]"
                  :class="{ 'is-open': rowsOpen }"
                >
                  <AppIcon name="chevron-down" :size="12" />
                </span>
              </button>

              <div
                v-if="rowsOpen"
                id="rows-panel"
                class="absolute right-0 top-[calc(100%_+_8px)] z-40 flex max-h-[min(460px,calc(100svh_-_180px))] w-[min(334px,calc(100vw_-_32px))] flex-col rounded-[14px] bg-surface p-[13px_13px_11px] text-ink shadow-rows-panel max-[460px]:max-h-[calc(100svh_-_160px)] max-[460px]:w-[calc(100vw_-_24px)]"
                role="group"
                aria-label="Choose rows to practice"
              >
                <div
                  class="flex items-center justify-between gap-3.5 px-1 pb-[9px] pt-0.5 text-[10px] font-bold tracking-[0.02em] text-muted"
                >
                  <span>Include rows</span>
                  <button
                    v-if="!allRowsSelected"
                    type="button"
                    class="cursor-pointer text-[9.5px] font-bold text-accent-deep underline decoration-1 underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    @click="selectAllRows"
                  >
                    Select all
                  </button>
                </div>

                <div class="min-h-0 overflow-y-auto overscroll-contain">
                  <label
                    v-for="kanaRow in activeRows"
                    :key="kanaRow.id"
                    class="relative grid cursor-pointer grid-cols-[15px_22px_minmax(0,1fr)] items-center gap-2 rounded-[7px] px-[5px] py-1.5 transition-colors duration-[140ms] hover:bg-ink/[0.045]"
                  >
                    <input
                      class="peer absolute size-px opacity-0"
                      type="checkbox"
                      :checked="isRowSelected(kanaRow.id)"
                      :disabled="selectedRowIds.length === 1 && isRowSelected(kanaRow.id)"
                      @change="toggleRowFilter(kanaRow.id)"
                    />
                    <span
                      class="grid size-[15px] place-items-center rounded-[4px] border border-[#c6bdaf] bg-transparent text-transparent transition-[color,background-color,border-color] duration-[140ms] peer-checked:border-ink peer-checked:bg-ink peer-checked:text-[#f8f2e8] peer-disabled:opacity-45 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                      aria-hidden="true"
                    >
                      <AppIcon name="check" :size="10" :stroke-width="2.4" />
                    </span>
                    <span class="font-mono text-[9px] font-medium text-muted">{{ kanaRow.label }}</span>
                    <span
                      class="overflow-hidden whitespace-nowrap text-right font-jp text-[11.5px] tracking-[0.08em] text-ellipsis text-ink-soft"
                      lang="ja"
                    >
                      {{ kanaRow.kana.map((entry) => entry.char).join(' ') }}
                    </span>
                  </label>
                </div>

                <div
                  class="mt-1 flex items-center justify-between gap-3.5 border-t border-ink/[0.08] px-1 pt-2.5"
                >
                  <span class="font-mono text-[8px] text-faint"
                    >{{ selectedRowIds.length }} of {{ activeRows.length }} rows</span
                  >
                  <button
                    type="button"
                    class="cursor-pointer rounded-full bg-ink px-[13px] py-1.5 text-[9.5px] font-semibold text-[#f8f2e8] transition-colors duration-[160ms] hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    @click="closeRowsPanel(true)"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          class="hidden max-[920px]:mb-2.5 max-[920px]:grid max-[920px]:grid-cols-4 max-[920px]:gap-px max-[920px]:overflow-hidden max-[920px]:rounded-[14px] max-[920px]:border max-[920px]:border-line max-[920px]:bg-ink/[0.08]"
          aria-label="Session statistics"
        >
          <div
            class="flex items-baseline justify-between gap-[7px] bg-surface/90 px-3 py-[9px] max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-[3px] max-[740px]:px-2.5 max-[740px]:py-2 max-[460px]:px-2 max-[460px]:py-[7px]"
          >
            <span class="font-mono text-[8px] uppercase tracking-[0.08em] text-muted max-[460px]:text-[7.5px] max-[460px]:tracking-[0.03em]">Time</span>
            <strong class="font-mono text-[11.5px] font-medium text-ink max-[740px]:text-[11px] max-[460px]:text-[10.5px]">{{ formattedElapsed }}</strong>
          </div>
          <div
            class="flex items-baseline justify-between gap-[7px] bg-surface/90 px-3 py-[9px] max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-[3px] max-[740px]:px-2.5 max-[740px]:py-2 max-[460px]:px-2 max-[460px]:py-[7px]"
          >
            <span class="font-mono text-[8px] uppercase tracking-[0.08em] text-muted max-[460px]:text-[7.5px] max-[460px]:tracking-[0.03em]">Accuracy</span>
            <strong class="font-mono text-[11.5px] font-medium text-ink max-[740px]:text-[11px] max-[460px]:text-[10.5px]">{{ accuracyDisplay }}</strong>
          </div>
          <div
            class="flex items-baseline justify-between gap-[7px] bg-surface/90 px-3 py-[9px] max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-[3px] max-[740px]:px-2.5 max-[740px]:py-2 max-[460px]:px-2 max-[460px]:py-[7px]"
          >
            <span class="font-mono text-[8px] uppercase tracking-[0.08em] text-muted max-[460px]:text-[7.5px] max-[460px]:tracking-[0.03em]">Pace</span>
            <strong class="font-mono text-[11.5px] font-medium text-ink max-[740px]:text-[11px] max-[460px]:text-[10.5px]">{{ paceDisplay }}</strong>
          </div>
          <div
            class="flex items-baseline justify-between gap-[7px] bg-surface/90 px-3 py-[9px] max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-[3px] max-[740px]:px-2.5 max-[740px]:py-2 max-[460px]:px-2 max-[460px]:py-[7px]"
          >
            <span class="font-mono text-[8px] uppercase tracking-[0.08em] text-muted max-[460px]:text-[7.5px] max-[460px]:tracking-[0.03em]">Streak</span>
            <strong class="font-mono text-[11.5px] font-medium text-ink max-[740px]:text-[11px] max-[460px]:text-[10.5px]">{{ currentStreak }}</strong>
          </div>
        </div>

        <section
          ref="stageEl"
          class="relative grid min-h-[500px] flex-1 grid-cols-[minmax(138px,0.57fr)_minmax(400px,2.45fr)_minmax(138px,0.57fr)] overflow-hidden rounded-[27px] border border-line bg-surface shadow-frame transition-colors duration-[240ms] is-focused:border-[#cbbfae] max-[1100px]:grid-cols-[minmax(120px,0.48fr)_minmax(350px,2.5fr)_minmax(120px,0.48fr)] max-[920px]:min-h-[465px] max-[920px]:grid-cols-1 max-[740px]:min-h-[350px] max-[740px]:rounded-[22px] max-[460px]:min-h-[340px]"
          :class="{ 'is-focused': isFocused }"
          :aria-label="`${scriptMeta.name} practice`"
        >
          <aside
            class="relative flex flex-col justify-between overflow-hidden border-r border-ink/[0.07] bg-surface-soft bg-rail-wash p-[27px_23px_23px] max-[1100px]:px-[18px] max-[920px]:hidden"
            aria-hidden="true"
          >
            <div class="relative z-[1] flex w-full flex-col gap-6">
              <div class="flex flex-col gap-1.5">
                <span class="font-mono text-[8.5px] font-medium uppercase tracking-[0.13em] text-muted">Time</span>
                <strong class="font-mono text-[22px] font-normal leading-none tracking-[-0.05em] text-ink">{{ formattedElapsed }}</strong>
              </div>
              <div class="flex flex-col gap-1.5">
                <span class="font-mono text-[8.5px] font-medium uppercase tracking-[0.13em] text-muted">Accuracy</span>
                <strong class="font-mono text-[22px] font-normal leading-none tracking-[-0.05em] text-ink">{{ accuracyDisplay }}</strong>
              </div>
            </div>
            <span
              class="absolute bottom-[67px] left-[15px] font-jp text-[46px] leading-none tracking-[0.15em] text-ink opacity-[0.045] [writing-mode:vertical-rl]"
              lang="ja"
              >{{ scriptMeta.jp }}</span
            >
            <div
              class="relative z-[1] flex flex-col gap-[3px] font-mono text-[8px] uppercase tracking-[0.1em] text-muted"
            >
              <span>Set</span>
              <strong class="font-sans text-[10px] font-bold normal-case tracking-normal text-ink-soft">{{ activeGroup.name }}</strong>
            </div>
          </aside>

          <div
            class="group relative flex min-w-0 cursor-text flex-col overflow-hidden bg-stage-wash p-[22px_28px_17px] before:pointer-events-none before:absolute before:inset-0 before:bg-dot-grid before:opacity-20 before:content-[''] before:[background-size:17px_17px] before:[mask-image:radial-gradient(circle_at_50%_42%,black,transparent_64%)] max-[920px]:pb-[15px] max-[740px]:p-[16px_20px_13px] max-[460px]:p-[14px_15px_11px]"
            :class="{ 'is-correct': isCorrect, 'is-wrong': isWrong }"
            @click="focusInput"
          >
            <div
              class="relative z-[2] flex items-center justify-between gap-3.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted max-[460px]:text-[7.5px]"
            >
              <span class="inline-flex items-center gap-[7px]">
                <i class="size-1 rounded-full bg-accent" aria-hidden="true" />
                {{ scriptMeta.name }}
                <em class="not-italic text-[#c1b9ac]">/</em>
                {{ activeGroup.name }}
              </span>
              <span class="flex items-baseline gap-1.5 text-[9px] tracking-[0.045em] text-ink-soft">
                <span
                  class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted max-[460px]:text-[7.5px]"
                  >{{ currentGlyphStyle.label }}</span
                >
                <span class="text-[#c1b9ac]" aria-hidden="true">·</span>
                <span>
                  {{ String(currentNumber).padStart(2, '0') }}
                  <em class="font-normal not-italic text-faint">/ {{ sessionLength }}</em>
                </span>
              </span>
            </div>

            <div
              class="relative z-[2] flex min-h-0 flex-1 flex-col items-center justify-center gap-[clamp(18px,5vh,48px)] max-[740px]:gap-[18px] max-[460px]:gap-[15px]"
            >
              <div
                class="relative grid h-[clamp(190px,33vh,310px)] w-full flex-none place-items-center max-[740px]:h-[clamp(150px,26vh,200px)] max-[460px]:h-[clamp(140px,25vh,180px)]"
              >
                <span
                  class="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[clamp(210px,25vw,330px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/[0.08] bg-kana-halo after:absolute after:inset-[19px] after:rounded-full after:border after:border-dashed after:border-ink/[0.055] after:content-[''] max-[740px]:w-[clamp(190px,55vw,260px)] max-[460px]:w-[min(220px,72vw)] max-[460px]:after:inset-[13px]"
                  aria-hidden="true"
                />
                <span
                  :key="`${currentIndex}-${current?.char}-${currentGlyphStyle.id}`"
                  class="kana-glyph relative z-[1] animate-kana-in text-center text-ink transition-colors duration-[160ms] group-[.is-wrong]:text-accent group-[.is-correct]:text-sage"
                  :class="`kana-glyph--${currentGlyphStyle.id}`"
                  lang="ja"
                >
                  {{ current?.char }}
                </span>
                <span
                  v-if="isCorrect"
                  class="absolute left-[calc(50%_+_63px)] top-[calc(50%_-_58px)] z-[2] grid size-[29px] animate-pop-in place-items-center rounded-full bg-sage text-[#fbf7ee] shadow-correct max-[740px]:left-[calc(50%_+_51px)] max-[740px]:top-[calc(50%_-_47px)] max-[740px]:size-[25px] max-[460px]:left-[calc(50%_+_43px)] max-[460px]:top-[calc(50%_-_40px)] max-[460px]:size-[23px]"
                  aria-hidden="true"
                >
                  <AppIcon name="check" :size="15" :stroke-width="2.2" />
                </span>
                <span class="sr-only" aria-live="polite">
                  {{ isCorrect ? 'Correct' : isWrong ? 'Not quite. Try again.' : '' }}
                </span>
              </div>

              <div class="relative mx-auto w-[min(330px,80%)] flex-none max-[740px]:w-[min(300px,88%)] max-[460px]:w-[92%]">
                <div
                  class="flex items-center justify-between px-[5px] font-mono text-[8px] uppercase tracking-[0.13em] text-muted"
                >
                  <span>Romaji</span>
                  <span
                    class="normal-case tracking-[0.04em] text-accent transition-opacity duration-[140ms]"
                    :class="isWrong ? 'opacity-100' : 'opacity-0'"
                  >
                    <template v-if="isCorrect">Nice</template>
                    <template v-else-if="isWrong">Try again</template>
                  </span>
                </div>
                <input
                  ref="inputEl"
                  class="peer block w-full min-w-0 border-0 bg-transparent px-1 pb-[9px] pt-2 text-center font-mono text-[clamp(20px,2vw,25px)] font-normal lowercase tracking-[0.18em] outline-none placeholder:text-[14px] placeholder:font-normal placeholder:lowercase placeholder:tracking-[0.04em] placeholder:text-[#a9a194] max-[740px]:text-[21px]"
                  :class="isWrong ? 'text-accent' : isCorrect ? 'text-sage' : 'text-ink'"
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
                <div
                  class="h-px w-full transition-[background-color,transform] duration-[180ms]"
                  :class="
                    isWrong
                      ? 'bg-accent'
                      : isCorrect
                        ? 'bg-sage'
                        : 'bg-[#d8cfc0] peer-focus:scale-x-[1.015] peer-focus:bg-ink'
                  "
                />
              </div>
            </div>

            <div class="relative z-[2] flex items-center gap-3 pt-[21px] max-[460px]:gap-2 max-[460px]:pt-4">
              <span
                class="flex-none whitespace-nowrap font-mono text-[8px] uppercase tracking-[0.05em] text-muted max-[460px]:text-[7px]"
                >{{ completed }} / {{ sessionLength }}</span
              >
              <div
                class="flex flex-1 items-center gap-1 max-[740px]:gap-[3px]"
                role="progressbar"
                :aria-valuenow="completed"
                aria-valuemin="0"
                :aria-valuemax="sessionLength"
                aria-label="Characters completed"
              >
                <span
                  v-for="index in sessionLength"
                  :key="index"
                  class="h-0.5 flex-1 rounded-[9px] transition-[background-color,transform] duration-[220ms]"
                  :class="
                    index === currentIndex + 1
                      ? 'scale-y-2 bg-accent'
                      : index <= completed
                        ? 'bg-ink'
                        : 'bg-ink/10'
                  "
                />
              </div>
              <span
                class="flex-none whitespace-nowrap text-right font-mono text-[8px] uppercase tracking-[0.05em] text-muted max-[460px]:text-[7px]"
                >Kana</span
              >
            </div>

            <button
              v-if="!isFocused && !rowsOpen && !lengthOpen"
              class="absolute inset-0 z-[5] grid cursor-pointer place-items-center rounded-[inherit] bg-surface/[0.52] text-ink backdrop-blur-[2px]"
              type="button"
              @click.stop="focusInput"
            >
              <span
                class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2.5 text-[10px] font-semibold text-ink-soft shadow-focus"
              >
                <AppIcon name="keyboard" :size="15" />
                Click to focus
              </span>
            </button>
          </div>

          <aside
            class="relative flex flex-col items-end justify-between overflow-hidden border-l border-ink/[0.07] bg-surface-soft bg-rail-wash p-[27px_23px_23px] text-right max-[1100px]:px-[18px] max-[920px]:hidden"
            aria-hidden="true"
          >
            <div class="relative z-[1] flex w-full flex-col items-end gap-6">
              <div class="flex flex-col items-end gap-1.5">
                <span class="font-mono text-[8.5px] font-medium uppercase tracking-[0.13em] text-muted">Pace</span>
                <strong class="font-mono text-[22px] font-normal leading-none tracking-[-0.05em] text-ink">{{ paceDisplay }}</strong>
                <span class="font-mono text-[7.5px] tracking-[0.02em] text-muted">kana / min</span>
              </div>
              <div class="flex flex-col items-end gap-1.5">
                <span class="font-mono text-[8.5px] font-medium uppercase tracking-[0.13em] text-muted">Streak</span>
                <strong class="font-mono text-[22px] font-normal leading-none tracking-[-0.05em] text-ink">{{ currentStreak }}</strong>
                <span class="font-mono text-[7.5px] tracking-[0.02em] text-muted">clean answers</span>
              </div>
            </div>
            <span
              class="absolute bottom-[67px] right-3.5 font-jp text-[39px] leading-none tracking-[0.15em] text-ink opacity-[0.045] [writing-mode:vertical-rl]"
              lang="ja"
              >{{ activeGroup.jp }}</span
            >
            <div
              class="relative z-[1] flex flex-col items-end gap-[3px] font-mono text-[8px] uppercase tracking-[0.1em] text-muted"
            >
              <span>Session</span>
              <strong class="font-sans text-[10px] font-bold normal-case tracking-normal text-ink-soft">{{ String(sessionLength).padStart(2, '0') }} kana</strong>
            </div>
          </aside>
        </section>

        <footer
          class="flex min-h-[35px] items-center justify-center gap-[9px] text-[9px] font-medium text-muted max-[740px]:min-h-7 max-[460px]:text-[8.5px]"
        >
          <span><kbd class="rounded-[4px] border border-ink/[0.09] bg-surface/68 px-1 py-0.5 font-mono text-[8px] text-muted shadow-kbd">esc</kbd> Exit</span>
          <span class="size-0.5 rounded-full bg-[#b8b0a3]" aria-hidden="true" />
          <span><kbd class="rounded-[4px] border border-ink/[0.09] bg-surface/68 px-1 py-0.5 font-mono text-[8px] text-muted shadow-kbd">⌫</kbd> Refine</span>
        </footer>
      </template>

      <section
        v-else
        class="relative my-auto grid h-[clamp(540px,calc(100svh_-_340px),620px)] min-h-[540px] w-full flex-none animate-result-in grid-cols-[minmax(0,1.16fr)_minmax(310px,0.84fr)] overflow-hidden rounded-[27px] bg-result-wash text-[#f7f0e5] shadow-result max-[920px]:min-h-[500px] max-[920px]:grid-cols-[minmax(0,1.05fr)_minmax(280px,0.95fr)] max-[740px]:my-0 max-[740px]:flex max-[740px]:h-auto max-[740px]:min-h-0 max-[740px]:flex-col max-[740px]:rounded-[22px]"
        aria-label="Session results"
      >
        <span
          class="pointer-events-none absolute right-[18%] top-1/2 size-[280px] -translate-y-1/2 rounded-full bg-accent opacity-[0.12] max-[740px]:right-[-50px] max-[740px]:top-[18%] max-[740px]:size-[210px]"
          aria-hidden="true"
        />
        <div
          class="relative z-[1] flex flex-col items-start justify-center p-[49px_45px] max-[1100px]:p-[42px_35px] max-[920px]:p-[35px_28px] max-[740px]:p-[30px_24px_24px] max-[460px]:p-[25px_20px_22px]"
        >
          <p
            class="mb-5 flex items-center gap-2 font-mono text-[8.5px] font-medium uppercase tracking-[0.16em] text-[#f7f0e5]/60 max-[740px]:mb-[15px]"
          >
            <span class="size-[5px] rounded-full bg-accent" /> Session complete
          </p>
          <h1
            class="m-0 font-jp text-[clamp(54px,6vw,80px)] font-normal leading-none tracking-[0.02em] text-[#f7f0e5] max-[920px]:text-[clamp(49px,7vw,66px)] max-[740px]:text-[clamp(48px,12vw,62px)]"
            lang="ja"
          >
            おつかれ<span class="text-accent-soft">。</span>
          </h1>
          <p
            class="mb-0 mt-[18px] max-w-[300px] text-[12.5px] leading-[1.6] text-[#f7f0e5]/66 max-[740px]:mt-[13px] max-[740px]:text-[11px] max-[460px]:max-w-[260px]"
          >
            {{ resultMessage }}
          </p>

          <div
            class="mt-[33px] flex items-center gap-[21px] max-[740px]:mt-[25px] max-[740px]:gap-[17px] max-[460px]:flex-col max-[460px]:items-start max-[460px]:gap-[15px]"
          >
            <button
              class="group inline-flex cursor-pointer items-center gap-[17px] rounded-full bg-[#f7f0e5] py-1.5 pl-[18px] pr-1.5 text-[11px] font-bold text-ink transition-[background-color,transform] duration-200 ease-[ease] hover:-translate-y-0.5 hover:bg-[#fffaf1] max-[460px]:pl-4"
              type="button"
              @click="startNewSession()"
            >
              Another round
              <span
                class="grid size-[30px] place-items-center rounded-full bg-accent text-[#fbf5eb] transition-transform duration-[220ms] group-hover:rotate-[-25deg]"
              >
                <AppIcon name="refresh" :size="15" />
              </span>
            </button>
            <RouterLink
              to="/"
              class="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#f7f0e5]/55 no-underline transition-colors duration-[180ms] hover:text-[#f7f0e5]"
            >
              Back to overview
              <AppIcon name="arrow-up-right" :size="14" />
            </RouterLink>
          </div>

          <div
            class="mt-[37px] flex items-center gap-[9px] font-mono text-[8px] uppercase tracking-[0.06em] text-[#f7f0e5]/46 max-[740px]:mt-[25px] max-[460px]:flex-wrap max-[460px]:gap-1.5"
          >
            <span>{{ scriptMeta.name }}</span>
            <i class="size-0.5 rounded-full bg-[#f7f0e5]/22" />
            <span>{{ activeGroup.name }}</span>
            <i class="size-0.5 rounded-full bg-[#f7f0e5]/22" />
            <span>{{ resultStats.answered }} characters</span>
          </div>
        </div>

        <div
          class="relative z-[1] flex flex-col items-center justify-center border-l border-[#f7f0e5]/10 bg-white/[0.025] p-[37px] max-[920px]:p-7 max-[740px]:border-l-0 max-[740px]:border-t max-[740px]:border-[#f7f0e5]/10 max-[740px]:p-[26px_24px_28px] max-[460px]:p-[22px_20px_24px]"
        >
          <div class="grid place-items-center max-[740px]:scale-90">
            <ProgressRing
              :value="resultStats.accuracy"
              :size="164"
              :stroke="7"
              color="#f7f0e5"
              track-color="rgba(247, 240, 229, 0.12)"
            >
              <strong
                class="font-display text-[42px] font-normal leading-[0.9] tracking-[-0.06em] text-[#f7f0e5]"
                >{{ resultStats.accuracy
                }}<small class="font-mono text-xs tracking-normal text-[#f7f0e5]/44">%</small></strong
              >
              <span
                class="mt-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-[#f7f0e5]/55"
                >accuracy</span
              >
            </ProgressRing>
          </div>

          <div
            class="mt-[31px] grid w-full max-w-[288px] grid-cols-2 gap-[21px_33px] border-t border-[#f7f0e5]/11 pt-[25px] max-[740px]:mt-5 max-[740px]:max-w-[330px] max-[740px]:pt-5 max-[460px]:gap-4"
          >
            <div class="flex flex-col gap-[5px]">
              <span class="font-mono text-[8px] uppercase tracking-[0.1em] text-[#f7f0e5]/56">Pace</span>
              <strong class="font-mono text-[18px] font-normal tracking-[-0.04em] text-[#f2e9dc] max-[460px]:text-[15px]"
                >{{ resultStats.kpm }}<small class="ml-[3px] text-[8px] tracking-normal text-[#f7f0e5]/50">kana/min</small></strong
              >
            </div>
            <div class="flex flex-col gap-[5px]">
              <span class="font-mono text-[8px] uppercase tracking-[0.1em] text-[#f7f0e5]/56">Time</span>
              <strong class="font-mono text-[18px] font-normal tracking-[-0.04em] text-[#f2e9dc] max-[460px]:text-[15px]">{{ formatClock(resultStats.durationMs) }}</strong>
            </div>
            <div class="flex flex-col gap-[5px]">
              <span class="font-mono text-[8px] uppercase tracking-[0.1em] text-[#f7f0e5]/56">Best streak</span>
              <strong class="font-mono text-[18px] font-normal tracking-[-0.04em] text-[#f2e9dc] max-[460px]:text-[15px]">{{ resultStats.bestStreak }}</strong>
            </div>
            <div class="flex flex-col gap-[5px]">
              <span class="font-mono text-[8px] uppercase tracking-[0.1em] text-[#f7f0e5]/56">Clean answers</span>
              <strong class="font-mono text-[18px] font-normal tracking-[-0.04em] text-[#f2e9dc] max-[460px]:text-[15px]"
                >{{ resultStats.clean }}<small class="ml-[3px] text-[8px] tracking-normal text-[#f7f0e5]/50">/ {{ resultStats.answered }}</small></strong
              >
            </div>
          </div>

          <p class="mt-[27px] inline-flex items-center gap-[7px] text-[8.5px] tracking-[0.02em] text-[#f7f0e5]/48 max-[740px]:mt-5">
            <span class="size-1 rounded-full bg-[#9aaa8c]" /> Saved to this device
          </p>
        </div>
      </section>
    </main>
  </div>
</template>

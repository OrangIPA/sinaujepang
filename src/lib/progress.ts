import { computed, ref } from 'vue'
import type { ScriptId } from '../data/kana'
import { KANA_GROUPS } from '../data/kana'

export const DAILY_GOAL = 20
export const SESSION_LENGTH = 20

const STORAGE_KEY = 'sinau-jepang.progress.v1'
const MAX_SESSIONS = 200

export interface SessionPrompt {
  char: string
  clean: boolean
  mistakes: number
}

export interface SessionSubmission {
  script: ScriptId
  group: 'basic' | 'dakuten' | 'combos'
  answered: number
  clean: number
  correctKeystrokes: number
  errors: number
  durationMs: number
  bestStreak: number
  prompts: SessionPrompt[]
}

export interface SessionRecord {
  id: string
  script: ScriptId
  group: SessionSubmission['group']
  answered: number
  clean: number
  correctKeystrokes: number
  errors: number
  durationMs: number
  bestStreak: number
  dateKey: string
  completedAt: number
}

interface GlyphRecord {
  seen: number
  mistakes: number
}

interface Totals {
  sessions: number
  answered: number
  clean: number
  correctKeystrokes: number
  errors: number
  durationMs: number
}

interface ProgressState {
  version: 1
  glyphs: Record<string, GlyphRecord>
  sessions: SessionRecord[]
  totals: Totals
}

export interface WeekDay {
  key: string
  label: string
  dayNumber: number
  count: number
  isToday: boolean
}

export interface ScriptProgress {
  seen: number
  total: number
  percentage: number
}

function emptyState(): ProgressState {
  return {
    version: 1,
    glyphs: {},
    sessions: [],
    totals: {
      sessions: 0,
      answered: 0,
      clean: 0,
      correctKeystrokes: 0,
      errors: 0,
      durationMs: 0,
    },
  }
}

function loadState(): ProgressState {
  if (typeof window === 'undefined') return emptyState()

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()

    const parsed = JSON.parse(raw) as Partial<ProgressState>
    if (
      parsed.version !== 1 ||
      typeof parsed.glyphs !== 'object' ||
      parsed.glyphs === null ||
      !Array.isArray(parsed.sessions) ||
      typeof parsed.totals !== 'object' ||
      parsed.totals === null
    ) {
      return emptyState()
    }

    return {
      version: 1,
      glyphs: parsed.glyphs,
      sessions: parsed.sessions.slice(0, MAX_SESSIONS),
      totals: {
        sessions: Number(parsed.totals.sessions) || 0,
        answered: Number(parsed.totals.answered) || 0,
        clean: Number(parsed.totals.clean) || 0,
        correctKeystrokes: Number(parsed.totals.correctKeystrokes) || 0,
        errors: Number(parsed.totals.errors) || 0,
        durationMs: Number(parsed.totals.durationMs) || 0,
      },
    }
  } catch {
    return emptyState()
  }
}

const state = ref<ProgressState>(loadState())

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
  } catch {
    // Practice should keep working even if storage is unavailable.
  }
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function weekStart(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = result.getDay()
  const offset = day === 0 ? -6 : 1 - day
  result.setDate(result.getDate() + offset)
  return result
}

function calculateStreak(sessions: SessionRecord[]): number {
  if (!sessions.length) return 0

  const activeDays = new Set(sessions.map((session) => session.dateKey))
  const cursor = new Date()

  if (!activeDays.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }

  let streak = 0
  while (activeDays.has(toDateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  return streak
}

function uniqueId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function recordSession(submission: SessionSubmission): SessionRecord {
  const completedAt = Date.now()
  const record: SessionRecord = {
    id: uniqueId(),
    script: submission.script,
    group: submission.group,
    answered: submission.answered,
    clean: submission.clean,
    correctKeystrokes: submission.correctKeystrokes,
    errors: submission.errors,
    durationMs: submission.durationMs,
    bestStreak: submission.bestStreak,
    dateKey: toDateKey(new Date(completedAt)),
    completedAt,
  }

  const glyphs = { ...state.value.glyphs }
  for (const prompt of submission.prompts) {
    const key = `${submission.script}:${prompt.char}`
    const previous = glyphs[key] ?? { seen: 0, mistakes: 0 }
    glyphs[key] = {
      seen: previous.seen + 1,
      mistakes: previous.mistakes + prompt.mistakes,
    }
  }

  state.value = {
    version: 1,
    glyphs,
    sessions: [record, ...state.value.sessions].slice(0, MAX_SESSIONS),
    totals: {
      sessions: state.value.totals.sessions + 1,
      answered: state.value.totals.answered + submission.answered,
      clean: state.value.totals.clean + submission.clean,
      correctKeystrokes:
        state.value.totals.correctKeystrokes + submission.correctKeystrokes,
      errors: state.value.totals.errors + submission.errors,
      durationMs: state.value.totals.durationMs + submission.durationMs,
    },
  }

  persist()
  return record
}

const progressMetrics = computed(() => {
  const sessions = state.value.sessions
  const todayKey = toDateKey(new Date())
  const todayCount = sessions
    .filter((session) => session.dateKey === todayKey)
    .reduce((total, session) => total + session.answered, 0)

  const monday = weekStart(new Date())
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const week: WeekDay[] = dayLabels.map((label, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    const key = toDateKey(date)
    const count = sessions
      .filter((session) => session.dateKey === key)
      .reduce((total, session) => total + session.answered, 0)

    return {
      key,
      label,
      dayNumber: date.getDate(),
      count,
      isToday: key === todayKey,
    }
  })

  const scriptProgress = {} as Record<ScriptId, ScriptProgress>
  for (const script of ['hiragana', 'katakana'] as const) {
    const basic = KANA_GROUPS[script].find((group) => group.id === 'basic')
    const total = basic?.kana.length ?? 0
    const seen =
      basic?.kana.filter((entry) => {
        const stat = state.value.glyphs[`${script}:${entry.char}`]
        return (stat?.seen ?? 0) > 0
      }).length ?? 0

    scriptProgress[script] = {
      seen,
      total,
      percentage: total ? (seen / total) * 100 : 0,
    }
  }

  const bestKpm = sessions.reduce((best, session) => {
    if (session.answered === 0 || session.durationMs === 0) return best
    return Math.max(best, Math.round((session.answered / session.durationMs) * 60000))
  }, 0)

  const weekKeys = new Set(week.map((day) => day.key))
  const weekSessions = sessions.filter((session) => weekKeys.has(session.dateKey))
  const weekAnswered = weekSessions.reduce((total, session) => total + session.answered, 0)
  const weekClean = weekSessions.reduce((total, session) => total + session.clean, 0)
  const weekCorrectKeystrokes = weekSessions.reduce(
    (total, session) => total + (session.correctKeystrokes ?? 0),
    0,
  )
  const weekErrors = weekSessions.reduce((total, session) => total + session.errors, 0)
  const weekTimeMs = weekSessions.reduce((total, session) => total + session.durationMs, 0)
  const weekBestKpm = weekSessions.reduce((best, session) => {
    if (session.answered === 0 || session.durationMs === 0) return best
    return Math.max(best, Math.round((session.answered / session.durationMs) * 60000))
  }, 0)

  const totalKeystrokes = state.value.totals.correctKeystrokes + state.value.totals.errors
  const weekKeystrokes = weekCorrectKeystrokes + weekErrors

  let accuracy: number | null = null
  if (state.value.totals.correctKeystrokes > 0) {
    accuracy = Math.round(
      (state.value.totals.correctKeystrokes / Math.max(1, totalKeystrokes)) * 100,
    )
  } else if (state.value.totals.answered > 0) {
    accuracy = Math.round((state.value.totals.clean / state.value.totals.answered) * 100)
  }

  let weekAccuracy: number | null = null
  if (weekCorrectKeystrokes > 0) {
    weekAccuracy = Math.round((weekCorrectKeystrokes / Math.max(1, weekKeystrokes)) * 100)
  } else if (weekAnswered > 0) {
    weekAccuracy = Math.round((weekClean / weekAnswered) * 100)
  }

  return {
    sessions: state.value.totals.sessions,
    answered: state.value.totals.answered,
    accuracy,
    totalTimeMs: state.value.totals.durationMs,
    todayCount,
    streak: calculateStreak(sessions),
    bestKpm,
    week,
    weekTotal: week.reduce((total, day) => total + day.count, 0),
    weekAnswered,
    weekAccuracy,
    weekTimeMs,
    weekBestKpm,
    scripts: scriptProgress,
    lastScript: sessions[0]?.script ?? null,
  }
})

export function useProgress() {
  return {
    metrics: progressMetrics,
    recordSession,
  }
}

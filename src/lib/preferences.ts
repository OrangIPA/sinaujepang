import type { GroupId } from '../data/kana'

export const DEFAULT_SESSION_LENGTH = 20
export const SESSION_LENGTH_OPTIONS = [10, 20, 30, 50] as const

/** Practice setup that should survive a reload: active kana set, row choices, and round length. */
export interface PracticePreferences {
  version: 1
  group: GroupId
  /** Selected row ids per kana set. A missing entry means "all rows". */
  rows: Partial<Record<GroupId, string[]>>
  /** Number of kana prompts in each round. */
  sessionLength: number
}

const STORAGE_KEY = 'sinau-jepang.preferences.v1'
const GROUP_IDS: readonly GroupId[] = ['basic', 'dakuten', 'combos']

function defaultPreferences(): PracticePreferences {
  return { version: 1, group: 'basic', rows: {}, sessionLength: DEFAULT_SESSION_LENGTH }
}

function isGroupId(value: unknown): value is GroupId {
  return value === 'basic' || value === 'dakuten' || value === 'combos'
}

function readSessionLength(value: unknown): number {
  const length = Number(value)
  return (SESSION_LENGTH_OPTIONS as readonly number[]).includes(length)
    ? length
    : DEFAULT_SESSION_LENGTH
}

function readRows(value: unknown): Partial<Record<GroupId, string[]>> {
  if (typeof value !== 'object' || value === null) return {}

  const rows: Partial<Record<GroupId, string[]>> = {}
  const record = value as Record<string, unknown>

  for (const groupId of GROUP_IDS) {
    const entry = record[groupId]
    if (!Array.isArray(entry)) continue

    const rowIds = entry.filter((item): item is string => typeof item === 'string')
    rows[groupId] = [...new Set(rowIds)]
  }

  return rows
}

export function loadPracticePreferences(): PracticePreferences {
  if (typeof window === 'undefined') return defaultPreferences()

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultPreferences()

    const parsed = JSON.parse(raw) as Partial<PracticePreferences>
    if (parsed.version !== 1) return defaultPreferences()

    return {
      version: 1,
      group: isGroupId(parsed.group) ? parsed.group : 'basic',
      rows: readRows(parsed.rows),
      sessionLength: readSessionLength(parsed.sessionLength),
    }
  } catch {
    return defaultPreferences()
  }
}

export function savePracticePreferences(preferences: PracticePreferences): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // Preferences are optional; practice keeps working if storage is unavailable.
  }
}

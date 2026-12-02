<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import {
  KANA_GROUPS,
  SCRIPT_META,
  type KanaEntry,
  type KanaGroup,
  type KanaRow,
  type ScriptId,
} from '../data/kana'

type Vowel = 'a' | 'i' | 'u' | 'e' | 'o'

const VOWELS: readonly Vowel[] = ['a', 'i', 'u', 'e', 'o']

interface MapColumn {
  id: string
  label: string
  a11yLabel: string
}

interface MapCell {
  column: MapColumn
  entry: KanaEntry | null
  match: boolean
}

interface MapRow {
  vowel: Vowel
  cells: MapCell[]
}

interface MapGroup {
  id: KanaGroup['id']
  name: string
  jp: string
  columns: MapColumn[]
  rows: MapRow[]
  total: number
  matchCount: number
}

const route = useRoute()

const isOpen = ref(false)
const activeScript = ref<ScriptId>('hiragana')
const query = ref('')

const triggerEl = ref<HTMLButtonElement | null>(null)
const panelEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const searchEl = ref<HTMLInputElement | null>(null)

let focusBeforeOpen: HTMLElement | null = null
let previousBodyOverflow = ''
let previousHtmlOverflow = ''
let previousBodyPaddingRight = ''

const scriptChoices = (['hiragana', 'katakana'] as const).map((id) => SCRIPT_META[id])
const scriptMeta = computed(() => SCRIPT_META[activeScript.value])
const searchTerm = computed(() => query.value.trim().toLowerCase())

const mapGroups = computed(() =>
  KANA_GROUPS[activeScript.value]
    .map((group) => buildMapGroup(group))
    .filter((group) => searchTerm.value.length === 0 || group.matchCount > 0),
)

const visibleCount = computed(() =>
  mapGroups.value.reduce((total, group) => total + group.matchCount, 0),
)
const totalCount = computed(() =>
  KANA_GROUPS[activeScript.value].reduce((total, group) => total + group.kana.length, 0),
)

function matchesEntry(entry: KanaEntry): boolean {
  const term = searchTerm.value
  if (!term) return true

  return entry.char.includes(term) || entry.romaji.some((romaji) => romaji.includes(term))
}

function columnMeta(row: KanaRow): MapColumn {
  if (row.id === 'a') {
    return { id: row.id, label: '∅', a11yLabel: 'Vowel only' }
  }

  if (row.id === 'n-final') {
    return { id: row.id, label: "n'", a11yLabel: 'Syllable-final n' }
  }

  return { id: row.id, label: row.label, a11yLabel: `${row.label} consonant` }
}

function vowelOf(entry: KanaEntry): Vowel {
  const reading = entry.romaji[0] ?? ''
  const last = reading.slice(-1)

  if ((VOWELS as readonly string[]).includes(last)) return last as Vowel

  // ん has no vowel; it traditionally sits at the end of the final (o) row.
  return 'o'
}

function buildMapGroup(group: KanaGroup): MapGroup {
  const columns = group.rows.map(columnMeta)
  const entryByCell = new Map<string, KanaEntry>()

  for (const row of group.rows) {
    for (const entry of row.kana) {
      entryByCell.set(`${vowelOf(entry)}:${row.id}`, entry)
    }
  }

  const rows: MapRow[] = VOWELS.map((vowel) => ({
    vowel,
    cells: columns.map((column) => {
      const entry = entryByCell.get(`${vowel}:${column.id}`) ?? null
      return { column, entry, match: entry ? matchesEntry(entry) : false }
    }),
  })).filter((row) => row.cells.some((cell) => cell.entry !== null))

  return {
    id: group.id,
    name: group.name,
    jp: group.jp,
    columns,
    rows,
    total: group.kana.length,
    matchCount: group.kana.filter((entry) => matchesEntry(entry)).length,
  }
}

function focusableElements(): HTMLElement[] {
  if (!panelEl.value) return []

  return Array.from(
    panelEl.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.offsetParent !== null)
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (!isOpen.value) return

  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    closeMap()
    return
  }

  if (event.key !== 'Tab') return

  const items = focusableElements()

  if (items.length === 0) {
    event.preventDefault()
    panelEl.value?.focus({ preventScroll: true })
    return
  }

  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement

  if (event.shiftKey && (active === first || active === panelEl.value)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

function handleFocusIn(event: FocusEvent) {
  if (!isOpen.value || !panelEl.value) return

  const target = event.target
  if (target instanceof Node && panelEl.value.contains(target)) return

  panelEl.value.focus({ preventScroll: true })
}

function openMap() {
  if (isOpen.value) return

  if (route.path.startsWith('/katakana')) {
    activeScript.value = 'katakana'
  } else if (route.path.startsWith('/hiragana')) {
    activeScript.value = 'hiragana'
  }

  query.value = ''
  focusBeforeOpen =
    document.activeElement instanceof HTMLElement ? document.activeElement : triggerEl.value
  isOpen.value = true

  const appRoot = document.getElementById('app')
  if (appRoot instanceof HTMLElement) appRoot.inert = true

  previousBodyOverflow = document.body.style.overflow
  previousHtmlOverflow = document.documentElement.style.overflow
  previousBodyPaddingRight = document.body.style.paddingRight

  const scrollbarGap = window.innerWidth - document.documentElement.clientWidth
  document.body.style.overflow = 'hidden'
  document.documentElement.style.overflow = 'hidden'
  if (scrollbarGap > 0) document.body.style.paddingRight = `${scrollbarGap}px`

  window.addEventListener('keydown', handleWindowKeydown, true)
  document.addEventListener('focusin', handleFocusIn)

  void nextTick(() => panelEl.value?.focus({ preventScroll: true }))
}

function closeMap() {
  if (!isOpen.value) return

  isOpen.value = false
  window.removeEventListener('keydown', handleWindowKeydown, true)
  document.removeEventListener('focusin', handleFocusIn)

  const appRoot = document.getElementById('app')
  if (appRoot instanceof HTMLElement) appRoot.inert = false

  document.body.style.overflow = previousBodyOverflow
  document.documentElement.style.overflow = previousHtmlOverflow
  document.body.style.paddingRight = previousBodyPaddingRight

  const target = focusBeforeOpen ?? triggerEl.value
  focusBeforeOpen = null
  void nextTick(() => target?.focus({ preventScroll: true }))
}

function selectScript(script: ScriptId) {
  if (activeScript.value === script) return

  activeScript.value = script
  void nextTick(() => contentEl.value?.scrollTo({ top: 0 }))
}

function clearSearch() {
  query.value = ''
  void nextTick(() => searchEl.value?.focus())
}

onUnmounted(() => {
  window.removeEventListener('keydown', handleWindowKeydown, true)
  document.removeEventListener('focusin', handleFocusIn)

  if (isOpen.value) {
    const appRoot = document.getElementById('app')
    if (appRoot instanceof HTMLElement) appRoot.inert = false

    document.body.style.overflow = previousBodyOverflow
    document.documentElement.style.overflow = previousHtmlOverflow
    document.body.style.paddingRight = previousBodyPaddingRight
  }
})
</script>

<template>
  <button
    ref="triggerEl"
    type="button"
    class="group fixed bottom-[max(18px,env(safe-area-inset-bottom))] right-[max(18px,env(safe-area-inset-right))] z-[1100] grid size-[54px] cursor-pointer place-items-center rounded-full bg-ink text-[#f8f2e8] shadow-[0_14px_30px_rgba(35,36,31,0.28),inset_0_1px_0_rgba(255,255,255,0.14)] ring-1 ring-[#f8f2e8]/25 transition-[background-color,transform] duration-200 ease-[ease] hover:-translate-y-0.5 hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent active:translate-y-0 max-[460px]:size-[50px]"
    aria-label="Open the kana map"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    aria-controls="kana-map-dialog"
    @click="openMap"
  >
    <span
      class="pointer-events-none absolute right-[calc(100%_+_10px)] top-1/2 translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-[10px] font-semibold text-ink-soft opacity-0 shadow-focus transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 max-[560px]:hidden"
      aria-hidden="true"
    >
      Kana map <span class="ml-0.5 font-mono text-[8px] font-normal text-faint">あ → A</span>
    </span>
    <span class="font-jp text-[22px] leading-none max-[460px]:text-[20px]" lang="ja">あ</span>
    <span
      class="absolute -bottom-0.5 -right-0.5 grid size-[17px] place-items-center rounded-full bg-accent font-mono text-[8px] font-semibold leading-none text-[#fffaf0] ring-2 ring-paper"
      aria-hidden="true"
      >A</span
    >
  </button>

  <Teleport to="body">
    <Transition name="kana-map">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-[1200] flex items-center justify-center bg-[#1b1c17]/44 p-4 backdrop-blur-[3px] max-[560px]:p-0"
        @mousedown.self="closeMap"
      >
        <section
          id="kana-map-dialog"
          ref="panelEl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kana-map-title"
          aria-describedby="kana-map-description"
          tabindex="-1"
          class="kana-map-panel flex max-h-[min(780px,calc(100svh_-_2rem))] min-h-[min(460px,calc(100svh_-_2rem))] w-full max-w-[900px] flex-col overflow-hidden rounded-[24px] border border-white/55 bg-paper bg-paper-wash text-ink shadow-result outline-none max-[560px]:h-[100svh] max-[560px]:max-h-[100svh] max-[560px]:min-h-0 max-[560px]:w-screen max-[560px]:rounded-none max-[560px]:border-0"
        >
          <header
            class="relative flex items-start gap-4 border-b border-line/80 px-6 pb-[15px] pt-5 max-[560px]:px-4 max-[560px]:pb-3.5 max-[560px]:pt-4"
          >
            <div class="min-w-0 flex-1">
              <p
                class="m-0 flex items-center gap-2 font-mono text-[8.5px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                <span class="size-1 rounded-full bg-accent" aria-hidden="true" />
                Kana reference
              </p>
              <div class="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2
                  id="kana-map-title"
                  class="m-0 font-display text-[clamp(26px,3.4vw,34px)] font-normal leading-none tracking-[-0.03em]"
                >
                  Kana map
                </h2>
                <span class="font-jp text-[12px] tracking-[0.12em] text-accent" lang="ja">かな表</span>
              </div>
              <p
                id="kana-map-description"
                class="m-0 mt-1.5 text-[11px] leading-relaxed text-muted max-[460px]:text-[10.5px]"
              >
                Every core character, Japanese script alongside its Latin reading.
              </p>
            </div>

            <button
              type="button"
              class="grid size-9 flex-none cursor-pointer place-items-center rounded-full border border-line bg-surface/70 text-muted transition-colors duration-150 hover:border-ink/20 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              aria-label="Close the kana map"
              @click="closeMap"
            >
              <AppIcon name="x" :size="15" />
            </button>
          </header>

          <div
            class="flex flex-wrap items-center gap-2.5 border-b border-line/70 px-6 py-3 max-[560px]:gap-2 max-[560px]:px-4 max-[560px]:py-2.5"
          >
            <div
              class="flex rounded-full border border-line bg-[#e8e0d4]/60 p-0.5"
              role="group"
              aria-label="Choose a script"
            >
              <button
                v-for="script in scriptChoices"
                :key="script.id"
                type="button"
                class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-semibold transition-[color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[460px]:px-2.5 max-[460px]:py-1"
                :class="
                  activeScript === script.id
                    ? 'bg-ink text-[#f8f2e8] shadow-tab'
                    : 'text-muted hover:text-ink'
                "
                :aria-pressed="activeScript === script.id"
                @click="selectScript(script.id)"
              >
                <span
                  class="font-jp text-[10.5px] leading-none"
                  :class="activeScript === script.id ? 'text-accent-soft' : 'text-accent'"
                  lang="ja"
                  >{{ script.glyph }}</span
                >
                {{ script.name }}
              </button>
            </div>

            <label
              class="relative ml-auto block w-[224px] flex-none max-[760px]:order-last max-[760px]:ml-0 max-[760px]:w-full"
            >
              <span class="sr-only">Search kana or romaji</span>
              <span
                class="pointer-events-none absolute left-3 top-1/2 grid -translate-y-1/2 place-items-center text-faint"
                aria-hidden="true"
              >
                <AppIcon name="search" :size="13" />
              </span>
              <input
                ref="searchEl"
                v-model="query"
                type="search"
                class="block w-full appearance-none rounded-full border border-line bg-surface/75 py-[7px] pl-8 pr-8 text-[11px] font-medium text-ink outline-none transition-[border-color,background-color] duration-150 placeholder:font-normal placeholder:text-faint focus:border-[#c7b9a6] focus:bg-surface [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
                placeholder="Search kana or romaji"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
              />
              <button
                v-if="query"
                type="button"
                class="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                aria-label="Clear search"
                @click="clearSearch"
              >
                <AppIcon name="x" :size="11" />
              </button>
            </label>
          </div>

          <div
            ref="contentEl"
            class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-5 pt-0 [scrollbar-color:#c9c0b1_transparent] [scrollbar-width:thin] max-[560px]:px-4 max-[560px]:pb-4"
          >
            <template v-if="mapGroups.length > 0">
              <p
                class="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 pt-5 font-mono text-[8px] font-medium uppercase tracking-[0.11em] text-faint"
              >
                <span class="flex items-center gap-x-2">
                  <span class="size-[3px] rounded-full bg-accent/70" aria-hidden="true" />
                  <span
                    >Rows = vowels
                    <span class="text-line" aria-hidden="true">/</span> Columns = consonants</span
                  >
                </span>
                <span
                  v-if="
                    mapGroups.some((group) =>
                      group.columns.some((column) => column.id === 'a'),
                    )
                  "
                  class="ml-auto normal-case tracking-normal text-faint/80"
                  >∅ = vowel only
                  <span class="px-1 text-line" aria-hidden="true">·</span> n' = final n</span
                >
              </p>

              <div class="flex flex-col gap-[22px]">
                <section
                  v-for="group in mapGroups"
                  :key="group.id"
                  :aria-labelledby="`kana-map-group-${group.id}`"
                >
                  <div
                    class="sticky top-0 z-[2] mb-2 flex items-baseline gap-2 border-b border-ink/[0.06] bg-paper/95 pb-1.5 pt-1 backdrop-blur-[2px]"
                  >
                    <h3
                      :id="`kana-map-group-${group.id}`"
                      class="m-0 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted"
                    >
                      {{ group.name }}
                    </h3>
                    <span class="font-jp text-[10px] tracking-[0.08em] text-faint" lang="ja">{{
                      group.jp
                    }}</span>
                    <span class="ml-auto font-mono text-[7.5px] tracking-[0.04em] text-faint">
                      <template v-if="searchTerm"
                        >{{ group.matchCount }}<span class="text-faint/60"> / {{ group.total }}</span></template
                      >
                      <template v-else>{{ group.total }}</template>
                    </span>
                  </div>

                  <div
                    class="-mx-1 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-color:#c9c0b1_transparent] [scrollbar-width:thin]"
                  >
                    <table
                      class="w-full table-fixed border-separate border-spacing-[3px] text-center"
                      :class="group.columns.length > 6 ? 'min-w-[700px]' : 'max-w-[460px]'"
                    >
                      <caption class="sr-only">
                        {{ scriptMeta.name }} {{ group.name }} table. Rows are vowels; columns are
                        consonants.
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col" class="w-5">
                            <span class="sr-only">Vowel</span>
                          </th>
                          <th
                            v-for="column in group.columns"
                            :key="column.id"
                            scope="col"
                            class="pb-0.5 align-bottom"
                            :aria-label="column.a11yLabel"
                            :title="column.a11yLabel"
                          >
                            <span
                              class="block font-mono text-[8px] font-medium uppercase leading-none tracking-[0.12em]"
                              :class="column.id === 'a' ? 'text-faint' : 'text-muted'"
                              >{{ column.label }}</span
                            >
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="row in group.rows" :key="row.vowel">
                          <th
                            scope="row"
                            class="sticky left-0 z-[1] w-5 bg-paper align-middle after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-[3px] after:bg-paper after:content-['']"
                          >
                            <span
                              class="font-mono text-[8.5px] font-medium uppercase tracking-[0.02em] text-muted"
                              >{{ row.vowel }}</span
                            >
                          </th>
                          <td
                            v-for="cell in row.cells"
                            :key="cell.column.id"
                            class="align-middle"
                          >
                            <div
                              v-if="cell.entry"
                              class="flex min-h-[56px] flex-col items-center justify-center gap-[3px] rounded-[8px] border px-1 py-1.5 transition-[border-color,background-color,opacity] duration-150"
                              :class="
                                searchTerm
                                  ? cell.match
                                    ? 'border-accent/35 bg-accent/[0.06]'
                                    : 'border-ink/[0.04] bg-surface/35 opacity-30'
                                  : 'border-ink/[0.06] bg-surface/65 hover:border-ink/15 hover:bg-surface'
                              "
                            >
                              <span
                                class="font-jp text-[23px] leading-[1.05] tracking-[0.02em] text-ink max-[460px]:text-[21px]"
                                lang="ja"
                                >{{ cell.entry.char }}</span
                              >
                              <span
                                class="text-center font-mono text-[10px] font-medium leading-[1.25] text-ink-soft"
                                >{{ cell.entry.romaji.join(' · ') }}</span
                              >
                            </div>
                            <div
                              v-else
                              class="grid min-h-[56px] place-items-center rounded-[8px] border border-transparent"
                              aria-hidden="true"
                            >
                              <span class="size-[2px] rounded-full bg-ink/10" />
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </template>

            <div v-else class="grid min-h-[240px] place-items-center px-6 text-center">
              <div>
                <span
                  class="mx-auto grid size-12 place-items-center rounded-full border border-line bg-surface font-jp text-[18px] text-muted"
                  aria-hidden="true"
                  >無</span
                >
                <p class="mb-0 mt-3 text-[12px] font-semibold text-ink">No matches</p>
                <p class="mb-0 mt-1 text-[10px] leading-relaxed text-muted">
                  Try a kana like <span class="font-jp text-ink-soft" lang="ja">きゃ</span> or a
                  reading like “sha”.
                </p>
                <button
                  type="button"
                  class="mt-3 cursor-pointer rounded-full border border-line bg-surface px-3.5 py-1.5 text-[9.5px] font-semibold text-ink-soft transition-colors duration-150 hover:border-ink/20 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  @click="clearSearch"
                >
                  Clear search
                </button>
              </div>
            </div>
          </div>

          <footer
            class="flex items-center justify-between gap-3 border-t border-line/80 bg-surface/40 px-6 py-2.5 text-[8.5px] font-medium text-muted max-[560px]:px-4"
          >
            <span role="status" aria-live="polite">
              <template v-if="searchTerm">{{ visibleCount }} of {{ totalCount }}</template>
              <template v-else>{{ totalCount }}</template>
              {{ scriptMeta.name.toLowerCase() }} characters
            </span>
            <span class="flex items-center gap-2 max-[460px]:hidden">
              <kbd
                class="rounded-[4px] border border-ink/[0.09] bg-surface/68 px-1 py-0.5 font-mono text-[8px] text-muted shadow-kbd"
                >esc</kbd
              >
              Close
            </span>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.kana-map-enter-active,
.kana-map-leave-active {
  transition: opacity 180ms ease;
}

.kana-map-enter-active .kana-map-panel,
.kana-map-leave-active .kana-map-panel {
  transition:
    opacity 180ms ease,
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.kana-map-enter-from,
.kana-map-leave-to {
  opacity: 0;
}

.kana-map-enter-from .kana-map-panel,
.kana-map-leave-to .kana-map-panel {
  opacity: 0;
  transform: translateY(12px) scale(0.985);
}
</style>

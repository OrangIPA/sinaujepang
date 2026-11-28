export type GlyphStyleId =
  | 'mincho'
  | 'gothic'
  | 'handwritten'
  | 'rounded'
  | 'brush'
  | 'marker'
  | 'pixel'

export interface GlyphStyle {
  id: GlyphStyleId
  label: string
  /** Family name used to warm the webfont before its first prompt. */
  family: string
}

// Each id maps to a `.kana-glyph--<id>` rule in src/style.css.
const mincho: GlyphStyle = { id: 'mincho', label: 'Mincho', family: 'Noto Serif JP' }

export const DEFAULT_GLYPH_STYLE = mincho

export const GLYPH_STYLES: readonly GlyphStyle[] = [
  mincho,
  { id: 'gothic', label: 'Gothic', family: 'Noto Sans JP' },
  { id: 'handwritten', label: 'Handwritten', family: 'Klee One' },
  { id: 'rounded', label: 'Rounded', family: 'Zen Maru Gothic' },
  { id: 'brush', label: 'Brush', family: 'Yuji Syuku' },
  { id: 'marker', label: 'Marker', family: 'Hachi Maru Pop' },
  { id: 'pixel', label: 'Pixel', family: 'DotGothic16' },
]

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = current
  }

  return result
}

/**
 * Builds one typeface per prompt. Each shuffled bag contains every style once,
 * so a session sees every form, and consecutive prompts never repeat a style.
 * The first prompt stays Mincho so the session opens on the familiar printed
 * form.
 */
export function buildGlyphPlan(length: number): GlyphStyle[] {
  if (length <= 0) return []

  const plan: GlyphStyle[] = [DEFAULT_GLYPH_STYLE]

  while (plan.length < length) {
    const bag = shuffle(GLYPH_STYLES)
    const last = plan[plan.length - 1]
    const first = bag[0]

    if (last && first && first.id === last.id) {
      const swapIndex = bag.findIndex((style) => style.id !== last.id)
      const swap = bag[swapIndex]

      if (swap) {
        bag[0] = swap
        bag[swapIndex] = first
      }
    }

    plan.push(...bag)
  }

  return plan.slice(0, length)
}

export type ScriptId = 'hiragana' | 'katakana'
export type GroupId = 'basic' | 'dakuten' | 'combos'

export interface KanaEntry {
  char: string
  /** Accepted romaji spellings, Kunrei-shiki and Hepburn included. */
  romaji: string[]
}

export interface KanaRow {
  id: string
  label: string
  kana: KanaEntry[]
}

export interface KanaGroup {
  id: GroupId
  name: string
  jp: string
  rows: KanaRow[]
  kana: KanaEntry[]
}

export interface ScriptMeta {
  id: ScriptId
  name: string
  jp: string
  glyph: string
  index: string
}

const k = (char: string, ...romaji: string[]): KanaEntry => ({ char, romaji })
const row = (id: string, label: string, kana: KanaEntry[]): KanaRow => ({ id, label, kana })
const group = (id: GroupId, name: string, jp: string, rows: KanaRow[]): KanaGroup => ({
  id,
  name,
  jp,
  rows,
  kana: rows.flatMap((kanaRow) => kanaRow.kana),
})

const hiraganaGroups: KanaGroup[] = [
  group('basic', 'Basic', '基本', [
    row('a', 'a', [
      k('あ', 'a'),
      k('い', 'i'),
      k('う', 'u'),
      k('え', 'e'),
      k('お', 'o'),
    ]),
    row('k', 'k', [
      k('か', 'ka'),
      k('き', 'ki'),
      k('く', 'ku'),
      k('け', 'ke'),
      k('こ', 'ko'),
    ]),
    row('s', 's', [
      k('さ', 'sa'),
      k('し', 'shi', 'si'),
      k('す', 'su'),
      k('せ', 'se'),
      k('そ', 'so'),
    ]),
    row('t', 't', [
      k('た', 'ta'),
      k('ち', 'chi', 'ti'),
      k('つ', 'tsu', 'tu'),
      k('て', 'te'),
      k('と', 'to'),
    ]),
    row('n', 'n', [
      k('な', 'na'),
      k('に', 'ni'),
      k('ぬ', 'nu'),
      k('ね', 'ne'),
      k('の', 'no'),
    ]),
    row('h', 'h', [
      k('は', 'ha'),
      k('ひ', 'hi'),
      k('ふ', 'fu', 'hu'),
      k('へ', 'he'),
      k('ほ', 'ho'),
    ]),
    row('m', 'm', [
      k('ま', 'ma'),
      k('み', 'mi'),
      k('む', 'mu'),
      k('め', 'me'),
      k('も', 'mo'),
    ]),
    row('y', 'y', [k('や', 'ya'), k('ゆ', 'yu'), k('よ', 'yo')]),
    row('r', 'r', [
      k('ら', 'ra'),
      k('り', 'ri'),
      k('る', 'ru'),
      k('れ', 're'),
      k('ろ', 'ro'),
    ]),
    row('w', 'w', [k('わ', 'wa'), k('を', 'wo', 'o')]),
    row('n-final', 'n', [k('ん', 'n')]),
  ]),
  group('dakuten', 'Dakuten', '濁音', [
    row('g', 'g', [
      k('が', 'ga'),
      k('ぎ', 'gi'),
      k('ぐ', 'gu'),
      k('げ', 'ge'),
      k('ご', 'go'),
    ]),
    row('z', 'z', [
      k('ざ', 'za'),
      k('じ', 'ji', 'zi'),
      k('ず', 'zu'),
      k('ぜ', 'ze'),
      k('ぞ', 'zo'),
    ]),
    row('d', 'd', [
      k('だ', 'da'),
      k('ぢ', 'ji', 'di'),
      k('づ', 'zu', 'du'),
      k('で', 'de'),
      k('ど', 'do'),
    ]),
    row('b', 'b', [
      k('ば', 'ba'),
      k('び', 'bi'),
      k('ぶ', 'bu'),
      k('べ', 'be'),
      k('ぼ', 'bo'),
    ]),
    row('p', 'p', [
      k('ぱ', 'pa'),
      k('ぴ', 'pi'),
      k('ぷ', 'pu'),
      k('ぺ', 'pe'),
      k('ぽ', 'po'),
    ]),
  ]),
  group('combos', 'Combos', '拗音', [
    row('ky', 'ky', [k('きゃ', 'kya'), k('きゅ', 'kyu'), k('きょ', 'kyo')]),
    row('sh', 'sh', [k('しゃ', 'sha', 'sya'), k('しゅ', 'shu', 'syu'), k('しょ', 'sho', 'syo')]),
    row('ch', 'ch', [k('ちゃ', 'cha', 'tya'), k('ちゅ', 'chu', 'tyu'), k('ちょ', 'cho', 'tyo')]),
    row('ny', 'ny', [k('にゃ', 'nya'), k('にゅ', 'nyu'), k('にょ', 'nyo')]),
    row('hy', 'hy', [k('ひゃ', 'hya'), k('ひゅ', 'hyu'), k('ひょ', 'hyo')]),
    row('my', 'my', [k('みゃ', 'mya'), k('みゅ', 'myu'), k('みょ', 'myo')]),
    row('ry', 'ry', [k('りゃ', 'rya'), k('りゅ', 'ryu'), k('りょ', 'ryo')]),
    row('gy', 'gy', [k('ぎゃ', 'gya'), k('ぎゅ', 'gyu'), k('ぎょ', 'gyo')]),
    row('j', 'j', [
      k('じゃ', 'ja', 'jya', 'zya'),
      k('じゅ', 'ju', 'jyu', 'zyu'),
      k('じょ', 'jo', 'jyo', 'zyo'),
    ]),
    row('by', 'by', [k('びゃ', 'bya'), k('びゅ', 'byu'), k('びょ', 'byo')]),
    row('py', 'py', [k('ぴゃ', 'pya'), k('ぴゅ', 'pyu'), k('ぴょ', 'pyo')]),
  ]),
]

function toKatakana(text: string): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0
      return code >= 0x3041 && code <= 0x3096
        ? String.fromCodePoint(code + 0x60)
        : character
    })
    .join('')
}

const katakanaGroups: KanaGroup[] = hiraganaGroups.map((sourceGroup) => {
  const rows = sourceGroup.rows.map((sourceRow) => ({
    ...sourceRow,
    kana: sourceRow.kana.map((entry) => ({
      ...entry,
      char: toKatakana(entry.char),
    })),
  }))

  return {
    ...sourceGroup,
    rows,
    kana: rows.flatMap((kanaRow) => kanaRow.kana),
  }
})

export const KANA_GROUPS: Record<ScriptId, KanaGroup[]> = {
  hiragana: hiraganaGroups,
  katakana: katakanaGroups,
}

export const SCRIPT_META: Record<ScriptId, ScriptMeta> = {
  hiragana: {
    id: 'hiragana',
    name: 'Hiragana',
    jp: 'ひらがな',
    glyph: 'あ',
    index: '01',
  },
  katakana: {
    id: 'katakana',
    name: 'Katakana',
    jp: 'カタカナ',
    glyph: 'ア',
    index: '02',
  },
}

export function getGroup(script: ScriptId, groupId: GroupId): KanaGroup {
  return KANA_GROUPS[script].find((group) => group.id === groupId) ?? KANA_GROUPS[script][0]
}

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

export function buildQueue(kanaPool: readonly KanaEntry[], length: number): KanaEntry[] {
  if (kanaPool.length === 0) return []

  const queue: KanaEntry[] = []

  while (queue.length < length) {
    queue.push(...shuffle(kanaPool))
  }

  return queue.slice(0, length)
}

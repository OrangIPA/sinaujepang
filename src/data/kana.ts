export type ScriptId = 'hiragana' | 'katakana'
export type GroupId = 'basic' | 'dakuten' | 'combos'

export interface KanaEntry {
  char: string
  /** Accepted romaji spellings, Kunrei-shiki and Hepburn included. */
  romaji: string[]
}

export interface KanaGroup {
  id: GroupId
  name: string
  jp: string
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

const hiraganaGroups: KanaGroup[] = [
  {
    id: 'basic',
    name: 'Basic',
    jp: '基本',
    kana: [
      k('あ', 'a'),
      k('い', 'i'),
      k('う', 'u'),
      k('え', 'e'),
      k('お', 'o'),
      k('か', 'ka'),
      k('き', 'ki'),
      k('く', 'ku'),
      k('け', 'ke'),
      k('こ', 'ko'),
      k('さ', 'sa'),
      k('し', 'shi', 'si'),
      k('す', 'su'),
      k('せ', 'se'),
      k('そ', 'so'),
      k('た', 'ta'),
      k('ち', 'chi', 'ti'),
      k('つ', 'tsu', 'tu'),
      k('て', 'te'),
      k('と', 'to'),
      k('な', 'na'),
      k('に', 'ni'),
      k('ぬ', 'nu'),
      k('ね', 'ne'),
      k('の', 'no'),
      k('は', 'ha'),
      k('ひ', 'hi'),
      k('ふ', 'fu', 'hu'),
      k('へ', 'he'),
      k('ほ', 'ho'),
      k('ま', 'ma'),
      k('み', 'mi'),
      k('む', 'mu'),
      k('め', 'me'),
      k('も', 'mo'),
      k('や', 'ya'),
      k('ゆ', 'yu'),
      k('よ', 'yo'),
      k('ら', 'ra'),
      k('り', 'ri'),
      k('る', 'ru'),
      k('れ', 're'),
      k('ろ', 'ro'),
      k('わ', 'wa'),
      k('を', 'wo', 'o'),
      k('ん', 'n'),
    ],
  },
  {
    id: 'dakuten',
    name: 'Dakuten',
    jp: '濁音',
    kana: [
      k('が', 'ga'),
      k('ぎ', 'gi'),
      k('ぐ', 'gu'),
      k('げ', 'ge'),
      k('ご', 'go'),
      k('ざ', 'za'),
      k('じ', 'ji', 'zi'),
      k('ず', 'zu'),
      k('ぜ', 'ze'),
      k('ぞ', 'zo'),
      k('だ', 'da'),
      k('ぢ', 'ji', 'di'),
      k('づ', 'zu', 'du'),
      k('で', 'de'),
      k('ど', 'do'),
      k('ば', 'ba'),
      k('び', 'bi'),
      k('ぶ', 'bu'),
      k('べ', 'be'),
      k('ぼ', 'bo'),
      k('ぱ', 'pa'),
      k('ぴ', 'pi'),
      k('ぷ', 'pu'),
      k('ぺ', 'pe'),
      k('ぽ', 'po'),
    ],
  },
  {
    id: 'combos',
    name: 'Combos',
    jp: '拗音',
    kana: [
      k('きゃ', 'kya'),
      k('きゅ', 'kyu'),
      k('きょ', 'kyo'),
      k('しゃ', 'sha', 'sya'),
      k('しゅ', 'shu', 'syu'),
      k('しょ', 'sho', 'syo'),
      k('ちゃ', 'cha', 'tya'),
      k('ちゅ', 'chu', 'tyu'),
      k('ちょ', 'cho', 'tyo'),
      k('にゃ', 'nya'),
      k('にゅ', 'nyu'),
      k('にょ', 'nyo'),
      k('ひゃ', 'hya'),
      k('ひゅ', 'hyu'),
      k('ひょ', 'hyo'),
      k('みゃ', 'mya'),
      k('みゅ', 'myu'),
      k('みょ', 'myo'),
      k('りゃ', 'rya'),
      k('りゅ', 'ryu'),
      k('りょ', 'ryo'),
      k('ぎゃ', 'gya'),
      k('ぎゅ', 'gyu'),
      k('ぎょ', 'gyo'),
      k('じゃ', 'ja', 'jya', 'zya'),
      k('じゅ', 'ju', 'jyu', 'zyu'),
      k('じょ', 'jo', 'jyo', 'zyo'),
      k('びゃ', 'bya'),
      k('びゅ', 'byu'),
      k('びょ', 'byo'),
      k('ぴゃ', 'pya'),
      k('ぴゅ', 'pyu'),
      k('ぴょ', 'pyo'),
    ],
  },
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

const katakanaGroups: KanaGroup[] = hiraganaGroups.map((group) => ({
  ...group,
  kana: group.kana.map((entry) => ({
    ...entry,
    char: toKatakana(entry.char),
  })),
}))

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

export function buildQueue(group: KanaGroup, length: number): KanaEntry[] {
  const queue: KanaEntry[] = []

  while (queue.length < length) {
    queue.push(...shuffle(group.kana))
  }

  return queue.slice(0, length)
}

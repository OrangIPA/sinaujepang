# Sinau Jepang

A quiet, keyboard-first space for practicing Japanese kana. Built as a self-study desk rather than a full curriculum: a dashboard for your rhythm, and focused one-character practice for hiragana and katakana.

## What's inside

- **Overview** — equal hiragana and katakana choices, today's goal, a compact streak line, and weekly rhythm once there is activity.
- **Hiragana & katakana practice** — monkeytype-style rounds of 10–50 characters at a time, with a single kana prompt, romaji input, alternate spellings, live accuracy and pace, and a session summary.
- **Typeface variation** — each prompt is set in one of seven Japanese typefaces (Mincho, Gothic, Handwritten, Rounded, Brush, Marker, Pixel), so recognition does not depend on a single font's glyph shapes.
- **Row filters** — choose which kana rows appear in a session with checkboxes (a, k, s, t, and so on), scoped to the active basic, dakuten, or combos set.
- **Remembered setup** — the active kana set, row choices, and round length are saved to `localStorage` the moment they change, so the next visit opens where you left off.
- **Three hardcoded sets per script** — basic (46), dakuten (25), and combos (33).
- **Local progress** — sessions, per-character history, daily goals, and streaks are stored in `localStorage`, ready to be swapped for a database later.

Kanji, vocabulary, and sentences are intentionally represented as forthcoming library sections. No backend or full lesson curriculum is included yet.

## Run it

```bash
pnpm install
pnpm dev
```

Production build:

```bash
pnpm build
```

## Stack

Vue 3, TypeScript, Vite, and Vue Router. No UI framework; the visual system lives in the component styles and `src/style.css`. The practice card's kana-only webfont subsets are self-hosted in `public/fonts/` under the SIL Open Font License (license files sit alongside each face); Noto Serif JP and the Latin UI faces load from Google Fonts.

## Project map

```text
src/
├── components/     # sidebar navigation, icons, brand, progress ring
├── data/glyphs.ts  # typeface rotation for the practice card
├── data/kana.ts    # hardcoded kana sets and romaji variants
├── lib/preferences.ts # remembered set, rows, and round length
├── lib/progress.ts # local progress store and derived dashboard metrics
├── pages/          # dashboard and kana practice screens
├── router.ts
└── style.css       # tokens, typography, base styles
```

Progress is intentionally kept client-side for now. The stored `glyphs` map and session records leave room for moving practice history to a database when the wider library is added.

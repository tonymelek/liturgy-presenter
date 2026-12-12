# Basil Liturgy Presenter

Slide presenter for the Coptic Orthodox **Liturgy of St. Basil**. Shows English, Coptic, and Arabic side by side, with optional English/Arabic phonetics for Coptic text. The sequence follows the calendar season (annual or feast-specific) via `coptic-readings`.

## Features

- **Trilingual slides** — English · Coptic · Arabic columns, aligned by line for dialogues
- **Phonetics** — Coptic pronunciation in English and Arabic (`coptic-pronounce`)
- **Season-aware sequence** — annual base, or a full occasion manifest when a feast/fast is active
- **Daily readings** — Pauline, Catholic, Praxis, Acts, Psalm, and Gospel spliced in liturgical order
- **Search** — jump to any slide from the drawer
- **Dark / light** presentation UI with language and phonetic toggles

## Quick start

Requires **Node 20+** and **Yarn 4** (via Corepack):

```bash
corepack enable
yarn
yarn dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

```bash
yarn build      # rebuild liturgy public data, typecheck, Vite production build
yarn preview    # serve the production build
```

The repo pins `packageManager: yarn@4.18.1` so Cloudflare / CI immutable installs match local Yarn Berry (`nodeLinker: node-modules`).

## Scripts

| Command | What it does |
| --- | --- |
| `yarn dev` | Vite dev server |
| `yarn build:liturgy` | Build `src/data/sections` → `public/liturgy` |
| `yarn import:seasons` | Import seasonal variants from extract, then rebuild public data |
| `yarn build` | Liturgy build + `vue-tsc` + Vite build |

Source of truth for text is `src/data/sections/`. The app loads from `public/liturgy/` at runtime (Psalmody-style manifests + JSON pieces).

## Keyboard

| Key | Action |
| --- | --- |
| `←` / `→` | Previous / next slide |
| `↑` / `↓` | Previous / next section |

## Project layout

```
src/
  components/     # Slide, LiturgyView, nav, search, phonetics
  composables/    # Keyboard nav, search, slide index
  data/
    schema.ts     # LiturgicalText, blocks, pages, dialogue lines
    sections/     # Source JSON (01–09 liturgy parts)
  lib/            # Readings splice, seasons, subsections
  services/       # liturgyService — manifests + fetch
  stores/         # Pinia liturgy store
scripts/
  build-liturgy-public.mjs   # sections → public/liturgy
  import-seasons.mjs         # seasonal hymns/fractions from extract
public/liturgy/
  manifests/
    annual.json
    sections.json
    occasions/*.json         # full sequences per feast/fast
  data/
    common/…                 # annual pieces
    occasions/…              # seasonal pieces
```

### Liturgy sections (source)

1. Offering & Thanksgiving  
2. Absolution & Tai Shori  
3. Hiteni / Behmot  
4. Readings & Gospel  
5. Creed & Reconciliation  
6. Anaphora  
7. Litanies & Commemoration  
8. Fraction & Confession  
9. Communion & End  

### Data shape (brief)

Blocks are `rubric`, `speaker`, or `reading`. Long prayers use `pages[]` (one slide each). Dialogue openings use newline-aligned EN/Coptic/AR (and `ph_en` / `ph_ar`) so each turn sits on one row across languages. Optional `lines[]` renders per-turn speaker pills instead.

```ts
// src/data/schema.ts
interface LiturgicalText {
  en?: string; ar?: string; cop?: string;
  ph?: string; ph_en?: string; ph_ar?: string;
}
```

## Seasons

Season context comes from `coptic-readings` (`src/lib/season.ts`). When an occasion applies, `liturgyService` loads that occasion’s full sequence; otherwise it uses `annual.json`.

Occasion manifests cover (among others): Kiahk, Nativity, Theophany, Great Lent, Jonah, Hosanna, Resurrection / Holy Fifty, Pentecost, Apostles, Cross, St. Mary, and major dominical feasts. Kiahk and Lent also select week- or weekday-specific responses.

## Stack

Vue 3 · TypeScript · Vite · Pinia · Tailwind CSS 4 · `coptic-readings` · `coptic-pronounce` · `bible-citation-text`

## License

Private project.

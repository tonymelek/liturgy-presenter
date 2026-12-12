#!/usr/bin/env node
/**
 * Migrate src/data/sections → public/liturgy/{manifests,data}
 * Psalmody-style: annual base sequence + full per-season occasion manifests.
 *
 * Usage: node scripts/build-liturgy-public.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src/data/sections');
const OUT = path.join(ROOT, 'public/liturgy');
const DATA = path.join(OUT, 'data');
const MANIFESTS = path.join(OUT, 'manifests');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`);
}

function slugOf(filename) {
  return filename.replace(/\.json$/, '').replace(/^\d+-/, '');
}

function sectionDirSlug(dirName) {
  return dirName.replace(/^\d+-/, '');
}

/** Map feast season tags → occasion manifest slugs. */
function occasionSlug(season) {
  if (!season) return null;
  if (Array.isArray(season)) {
    const first = season.find((s) => s !== 'annual') || season[0];
    return occasionSlug(first);
  }
  const map = {
    cross_1: 'cross',
    cross_2: 'cross',
    memory_of_3_feasts_tout: 'joyful_29th',
    memory_of_3_feasts_baba: 'joyful_29th',
    memory_of_3_feasts_hator: 'joyful_29th',
    memory_of_3_feasts_baramouda: 'joyful_29th',
    memory_of_3_feasts_bashans: 'joyful_29th',
    memory_of_3_feasts_paona: 'joyful_29th',
    memory_of_3_feasts_epep: 'joyful_29th',
  };
  return map[season] || season;
}

function seasonList(season) {
  if (!season) return [];
  return Array.isArray(season) ? season : [season];
}

function contentOnly(file) {
  const { title, blocks } = file;
  return { title, blocks };
}

function publicPath(rel) {
  return `/liturgy/data/${rel}`.replace(/\\/g, '/');
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

const SLOT_NAMES = new Set(['praxis-response', 'gospel-response', 'aspasmos-adam', 'fraction']);

// ---------------------------------------------------------------------------
// Scan source sections
// ---------------------------------------------------------------------------
const sectionDirs = fs
  .readdirSync(SRC)
  .filter((d) => fs.statSync(path.join(SRC, d)).isDirectory())
  .sort();

const sectionsMeta = [];
/** @type {Array<object>} */
const pieces = [];

for (const dir of sectionDirs) {
  const sectionPath = path.join(SRC, dir, 'section.json');
  if (!fs.existsSync(sectionPath)) continue;
  const meta = readJson(sectionPath);
  const sectionSlug = sectionDirSlug(dir);
  sectionsMeta.push({ dir, sectionSlug, meta });

  const files = fs
    .readdirSync(path.join(SRC, dir))
    .filter((f) => /^\d.*\.json$/.test(f))
    .sort();

  for (const file of files) {
    const data = readJson(path.join(SRC, dir, file));
    pieces.push({
      dir,
      sectionSlug,
      sectionId: meta.id,
      file,
      slug: slugOf(file),
      seasons: seasonList(data.season),
      slot: data.slot || null,
      weeks: data.weeks || null,
      sunday: data.sunday,
      daysFromEaster: data.daysFromEaster || null,
      weekday: data.weekday,
      insertAfter: data.insertAfter || null,
      title: data.title,
      data: contentOnly(data),
    });
  }
}

// Wipe and recreate output
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(MANIFESTS, 'occasions'), { recursive: true });
fs.mkdirSync(path.join(DATA, 'common'), { recursive: true });
fs.mkdirSync(path.join(DATA, 'occasions'), { recursive: true });

function writePiece(piece, rel) {
  writeJson(path.join(DATA, rel), piece.data);
  return publicPath(rel);
}

const descriptorPaths = new Map();

for (const piece of pieces) {
  const isAnnualOnly = piece.seasons.length === 1 && piece.seasons[0] === 'annual';
  const isShared = piece.seasons.length === 0;

  if (isShared || isAnnualOnly) {
    const rel = `common/${piece.sectionSlug}/${piece.slug}.json`;
    descriptorPaths.set(`${piece.sectionSlug}/${piece.slug}`, writePiece(piece, rel));
    continue;
  }

  const occasions = [...new Set(piece.seasons.map(occasionSlug).filter(Boolean))];
  const primary = occasions[0] || 'misc';
  const rel = `occasions/${primary}/${piece.slug}.json`;
  const p = writePiece(piece, rel);
  descriptorPaths.set(`${piece.sectionSlug}/${piece.slug}`, p);
  for (const occ of occasions) {
    descriptorPaths.set(`occ:${occ}:${piece.slug}`, p);
  }
}

writeJson(path.join(MANIFESTS, 'sections.json'), {
  version: 1,
  sections: sectionsMeta.map(({ meta }) => meta),
});

function descriptorFor(piece) {
  return {
    id: piece.slug,
    name: piece.title?.en || piece.slug,
    path: descriptorPaths.get(`${piece.sectionSlug}/${piece.slug}`),
    section: piece.sectionId,
  };
}

// ---------------------------------------------------------------------------
// Build annual base sequence (shared + slots + annual fallbacks)
// ---------------------------------------------------------------------------
/** @type {Array<object>} */
const annualSequence = [];

for (const { dir, meta } of sectionsMeta) {
  const sectionPieces = pieces
    .filter((p) => p.dir === dir)
    .sort((a, b) => a.file.localeCompare(b.file));

  const emittedSlots = new Set();

  for (const piece of sectionPieces) {
    const isAnnualOnly = piece.seasons.length === 1 && piece.seasons[0] === 'annual';
    const isShared = piece.seasons.length === 0;

    if (piece.slot && SLOT_NAMES.has(piece.slot) && !emittedSlots.has(piece.slot)) {
      annualSequence.push({ slot: piece.slot, section: meta.id });
      emittedSlots.add(piece.slot);
    }

    if (piece.slot && isAnnualOnly) {
      annualSequence.push({ ...descriptorFor(piece), when: 'annual' });
      continue;
    }

    if (isShared) {
      annualSequence.push(descriptorFor(piece));
    }
    // Seasonal pieces are NOT in annual — they live in per-season manifests.
  }
}

writeJson(path.join(MANIFESTS, 'annual.json'), {
  version: 1,
  id: 'annual',
  sequence: annualSequence,
});

// ---------------------------------------------------------------------------
// Collect per-occasion slots + additive inserts
// ---------------------------------------------------------------------------
/** @type {Map<string, { slots: Record<string, object>, inserts: Map<string, object[]> }>} */
const occasionParts = new Map();

function ensureOccasion(slug) {
  if (!occasionParts.has(slug)) {
    occasionParts.set(slug, { slots: {}, inserts: new Map() });
  }
  return occasionParts.get(slug);
}

function addInsert(slug, afterId, descriptor) {
  const occ = ensureOccasion(slug);
  if (!occ.inserts.has(afterId)) occ.inserts.set(afterId, []);
  occ.inserts.get(afterId).push(descriptor);
}

for (const piece of pieces) {
  if (!piece.slot) continue;
  if (piece.seasons.length === 1 && piece.seasons[0] === 'annual') continue;
  if (piece.seasons.length === 0) continue;

  for (const season of piece.seasons) {
    if (season === 'annual') continue;
    const slug = occasionSlug(season);
    const occ = ensureOccasion(slug);

    if (piece.weeks?.length && slug === 'kiahk') {
      if (!occ.slots[piece.slot]?.variants) {
        occ.slots[piece.slot] = { select: 'kiahkWeek', variants: {} };
      }
      for (const w of piece.weeks) {
        occ.slots[piece.slot].variants[String(w)] = descriptorFor(piece);
      }
      continue;
    }

    if (typeof piece.sunday === 'boolean' && slug === 'great_lent') {
      if (!occ.slots[piece.slot]?.variants) {
        occ.slots[piece.slot] = { select: 'lentSurface', variants: {} };
      }
      occ.slots[piece.slot].variants[piece.sunday ? 'weekend' : 'weekday'] = descriptorFor(piece);
      continue;
    }

    if (piece.daysFromEaster && slug === 'resurrection') {
      if (!occ.slots[piece.slot]?.variants) {
        occ.slots[piece.slot] = { select: 'holyFiftyPhase', variants: {} };
      }
      const { min = 0 } = piece.daysFromEaster;
      let key = 'resurrection';
      if (min >= 40) key = 'post_ascension';
      else if (min >= 7) key = 'pre_ascension';
      occ.slots[piece.slot].variants[key] = descriptorFor(piece);
      continue;
    }

    if (typeof piece.weekday === 'number' && slug === 'jonah_fast') {
      if (!occ.slots[piece.slot]?.variants) {
        occ.slots[piece.slot] = { select: 'weekdayName', variants: {} };
      }
      const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      occ.slots[piece.slot].variants[names[piece.weekday]] = descriptorFor(piece);
      continue;
    }

    if (occ.slots[piece.slot]?.variants) continue;
    occ.slots[piece.slot] = descriptorFor(piece);
  }
}

// Additive seasonals (hitens, watos aspasmos without slot, etc.)
for (const piece of pieces) {
  if (piece.slot) continue;
  if (piece.seasons.length === 0) continue;
  if (piece.seasons.length === 1 && piece.seasons[0] === 'annual') continue;

  const after = piece.insertAfter || null;
  for (const season of piece.seasons) {
    if (season === 'annual') continue;
    const slug = occasionSlug(season);
    const desc = descriptorFor(piece);
    if (after) {
      addInsert(slug, after, desc);
    } else {
      // Default: append at end of the piece's section (after last shared in that section)
      addInsert(slug, `__section_end__:${piece.sectionId}`, desc);
    }
  }
}

// Multi-season fractions already handled in slot loop; ensure each occasion has fraction.
for (const piece of pieces) {
  if (piece.slot !== 'fraction') continue;
  if (piece.seasons.includes('annual') && piece.seasons.length === 1) continue;
  for (const season of piece.seasons) {
    if (season === 'annual') continue;
    const slug = occasionSlug(season);
    const occ = ensureOccasion(slug);
    if (!occ.slots.fraction) occ.slots.fraction = descriptorFor(piece);
  }
}

/**
 * Build a full occasion sequence from annual + slots + inserts.
 * Slot entries stay as `{ slot }` so the loader can still resolve week/lent variants
 * at runtime — matching Psalmody's occasion full manifests that embed concrete
 * paths where possible, while keeping select/variants for dynamic picks.
 */
function buildOccasionSequence(slug, parts) {
  const sequence = [];
  const sectionEndsPending = new Map();

  for (const [key, items] of parts.inserts) {
    if (key.startsWith('__section_end__:')) {
      sectionEndsPending.set(key.slice('__section_end__:'.length), items);
    }
  }

  let lastSection = null;
  /** When true, the next `when: annual` fallback is omitted (slot already filled). */
  let skipNextAnnualFallback = false;

  for (const entry of annualSequence) {
    const section = entry.section;

    if (lastSection && section !== lastSection && sectionEndsPending.has(lastSection)) {
      sequence.push(...sectionEndsPending.get(lastSection));
      sectionEndsPending.delete(lastSection);
    }
    lastSection = section;

    if (entry.slot) {
      const fill = parts.slots[entry.slot];
      if (fill) {
        sequence.push(deepClone(fill));
        skipNextAnnualFallback = true;
      } else {
        skipNextAnnualFallback = false;
      }
      continue;
    }

    if (entry.when === 'annual') {
      if (!skipNextAnnualFallback) {
        const { when: _when, ...rest } = entry;
        sequence.push(deepClone(rest));
      }
      skipNextAnnualFallback = false;
      continue;
    }

    sequence.push(deepClone(entry));

    if (entry.id && parts.inserts.has(entry.id)) {
      sequence.push(...parts.inserts.get(entry.id));
    }
  }

  if (lastSection && sectionEndsPending.has(lastSection)) {
    sequence.push(...sectionEndsPending.get(lastSection));
  }
  for (const items of sectionEndsPending.values()) {
    sequence.push(...items);
  }

  return sequence;
}

for (const [slug, parts] of [...occasionParts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const sequence = buildOccasionSequence(slug, parts);
  writeJson(path.join(MANIFESTS, 'occasions', `${slug}.json`), {
    version: 1,
    id: slug,
    sequence,
    // Keep slots for tooling / debugging; loader uses sequence first.
    slots: parts.slots,
  });
}

console.log(`Wrote ${pieces.length} pieces → ${path.relative(ROOT, OUT)}`);
console.log(`Annual sequence entries: ${annualSequence.length}`);
console.log(`Occasions: ${[...occasionParts.keys()].sort().join(', ')}`);

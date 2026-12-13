#!/usr/bin/env node
/**
 * Move inline "Priest:", "Deacon:", "Congregation:" (and P/D/C, Arabic) into
 * structured `lines[].speaker` + `lines[].text`, stripping labels from body text.
 *
 * Usage: node scripts/migrate-speaker-lines.mjs [--write]
 * Default is dry-run (report only).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SECTIONS = path.join(__dirname, '../src/data/sections');
const WRITE = process.argv.includes('--write');

const SPEAKER = {
  priest: { en: 'Priest', ar: 'الكاهن' },
  deacon: { en: 'Deacon', ar: 'الشماس' },
  congregation: { en: 'Congregation', ar: 'الشعب' },
};

const LANG_KEYS = ['en', 'cop', 'ar'];
const PH_KEYS = ['ph', 'ph_en', 'ph_ar'];

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, data) {
  fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`);
}

function defaultRoleFromBlockSpeaker(speaker) {
  const en = speaker?.en || '';
  if (!en || en.includes('/') || en.includes('&')) return null;
  const lower = en.toLowerCase();
  if (lower.includes('priest')) return 'priest';
  if (lower.includes('deacon')) return 'deacon';
  if (lower.includes('congregation')) return 'congregation';
  return null;
}

function normalizeInlineMarkers(lang, text) {
  if (!text) return text;
  if (lang === 'en') {
    return text
      .replace(/\s*\[Congregation:\s*([^\]]+)\]/gi, '\n\nCongregation: $1')
      .replace(/\s*\[C:\s*([^\]]+)\]/gi, '\n\nCongregation: $1');
  }
  if (lang === 'cop') {
    return text.replace(/\s*\[C:\s*([^\]]+)\]/gi, '\n\nC: $1');
  }
  if (lang === 'ar') {
    return text.replace(/\s*\[الشعب:\s*([^\]]+)\]/g, '\n\nالشعب: $1');
  }
  return text;
}

function segmentLine(lang, raw, carryRole) {
  const line = raw.trim();
  if (!line) return null;

  if (lang === 'en') {
    const bracket = line.match(/^\[Congregation:\s*([\s\S]*?)\]$/i);
    if (bracket) return { role: 'congregation', text: bracket[1].trim() };
    const m = line.match(/^(Priest|Deacon|Congregation)\s*:\s*([\s\S]*)$/i);
    if (m) {
      const role = m[1].toLowerCase();
      return { role: role === 'congregation' ? 'congregation' : role, text: m[2].trim() };
    }
  }

  if (lang === 'cop') {
    if (/^\(ⲁⲙⲏⲛ\)$/i.test(line)) return { role: 'congregation', text: 'Ⲁⲙⲏⲛ' };
    const m = line.match(/^(P|D|C)\s*:\s*([\s\S]*)$/i);
    if (m) {
      const map = { p: 'priest', d: 'deacon', c: 'congregation' };
      return { role: map[m[1].toLowerCase()], text: m[2].trim() };
    }
  }

  if (lang === 'ar') {
    if (/^\(آمين\)$/.test(line)) return { role: 'congregation', text: 'آمين' };
    const m = line.match(/^(الكاهن|الشماس|الشعب)\s*:\s*([\s\S]*)$/);
    if (m) {
      const map = { الكاهن: 'priest', الشماس: 'deacon', الشعب: 'congregation' };
      return { role: map[m[1]], text: m[2].trim() };
    }
  }

  if (carryRole) return { role: carryRole, text: line };
  return null;
}

function parseLangDialogue(lang, text, defaultRole) {
  if (!text || typeof text !== 'string') return [];
  text = normalizeInlineMarkers(lang, text);
  const hasExplicit =
    lang === 'en'
      ? /^(Priest|Deacon|Congregation)\s*:/im.test(text) || /\[Congregation:/i.test(text)
      : lang === 'cop'
        ? /^(P|D|C)\s*:/im.test(text) || /\(ⲁⲙⲏⲛ\)/i.test(text)
        : /^(الكاهن|الشماس|الشعب)\s*:/m.test(text) || /\(آمين\)/.test(text);

  if (!hasExplicit && !defaultRole) return [];

  const turns = [];
  let carry = defaultRole;
  if (lang === 'en' && !carry && /^(Priest|Deacon|Congregation)\s*:/im.test(text)) {
    carry = 'priest';
  }
  if (lang === 'cop' && !carry && /^(P|D|C)\s*:/im.test(text)) {
    carry = 'priest';
  }
  if (lang === 'ar' && !carry && /^(الكاهن|الشماس|الشعب)\s*:/m.test(text)) {
    carry = 'priest';
  }
  const paragraphs = text.split(/\n\n+/);

  for (const para of paragraphs) {
    const pieces = para.split(/\n/).flatMap((row) => row.split(/\s*\|\s*/));
    for (const piece of pieces) {
      const trimmed = piece.trim();
      if (!trimmed) continue;
      const parsed = segmentLine(lang, trimmed, carry);
      if (!parsed) return [];
      carry = parsed.role;
      const prev = turns[turns.length - 1];
      if (prev && prev.role === parsed.role && pieces.length === 1 && !/:\s*/.test(trimmed.slice(0, 24))) {
        prev.text += `\n\n${parsed.text}`;
      } else {
        turns.push({ role: parsed.role, text: parsed.text });
      }
    }
  }

  return turns;
}

function enHasSpeakerLabels(text) {
  return /^(Priest|Deacon|Congregation)\s*:/im.test(text || '') || /\[Congregation:/i.test(text || '');
}

function alignLangTexts(masterTurns, langTurns) {
  const buckets = { priest: [], deacon: [], congregation: [] };
  for (const t of langTurns) buckets[t.role].push(t.text);
  const used = { priest: 0, deacon: 0, congregation: 0 };
  return masterTurns.map((m) => {
    const idx = used[m.role]++;
    return buckets[m.role][idx] ?? '';
  });
}

function buildLines(textObj, defaultRole) {
  const en = textObj?.en;
  const hasColonLabels = /^(Priest|Deacon|Congregation)\s*:/im.test(en || '');
  const enLabels = enHasSpeakerLabels(en);
  const bracketOnly =
    /\[Congregation:/i.test(en || '') && defaultRole && !hasColonLabels;
  if (!en || (!enLabels && !bracketOnly)) return null;

  const enTurns = parseLangDialogue(
    'en',
    en,
    bracketOnly || (defaultRole && /\[Congregation:/i.test(en) && !hasColonLabels) ? defaultRole : null
  );
  if (enTurns.length < 1) return null;
  if (enTurns.length === 1 && !enLabels) return null;

  const copTurns = parseLangDialogue('cop', textObj.cop, defaultRole);
  const arTurns = parseLangDialogue('ar', textObj.ar, defaultRole);
  const copAligned = textObj.cop ? alignLangTexts(enTurns, copTurns) : [];
  const arAligned = textObj.ar ? alignLangTexts(enTurns, arTurns) : [];

  const lines = enTurns.map((turn, i) => ({
    speaker: { ...SPEAKER[turn.role] },
    text: {
      en: turn.text,
      ...(textObj.cop ? { cop: copAligned[i] ?? '' } : {}),
      ...(textObj.ar ? { ar: arAligned[i] ?? '' } : {}),
    },
  }));

  return { lines };
}

function shaveTextObject(textObj) {
  if (!textObj) return;
  for (const key of LANG_KEYS) {
    if (key in textObj) delete textObj[key];
  }
}

function shouldMigrateText(textObj, defaultRole) {
  if (!textObj?.en) return false;
  if (enHasSpeakerLabels(textObj.en)) return true;
  return Boolean(defaultRole && /\[Congregation:/i.test(textObj.en));
}

function migrateContainer(textObj, defaultRole, label) {
  if (!shouldMigrateText(textObj, defaultRole)) return { changed: false };

  const built = buildLines(textObj, defaultRole);
  if (!built) return { changed: false };
  if (built.error) return { changed: false, error: `${label}: ${built.error}` };

  shaveTextObject(textObj);
  return { changed: true, lines: built.lines };
}

function migrateBlock(block, fileLabel) {
  let changed = false;
  const errors = [];
  const defaultRole = defaultRoleFromBlockSpeaker(block.speaker);

  if (Array.isArray(block.pages)) {
    for (let i = 0; i < block.pages.length; i++) {
      const page = block.pages[i];
      const pageEn = page.text?.en || '';
      const pageHasColonLabels = /^(Priest|Deacon|Congregation)\s*:/im.test(pageEn);
      const pageDefault =
        defaultRole && /\[Congregation:/i.test(pageEn) && !pageHasColonLabels ? defaultRole : null;

      const result = migrateContainer(
        page.text,
        pageDefault,
        `${fileLabel} page ${i + 1}`
      );
      if (result.error) errors.push(result.error);
      if (result.changed) {
        page.lines = result.lines;
        changed = true;
      } else if (page.lines?.length && page.text) {
        const stillLabeled = LANG_KEYS.some((k) => page.text[k] && /^(Priest|Deacon|Congregation)\s*:/im.test(page.text[k]));
        if (!stillLabeled) {
          const onlyPh = Object.keys(page.text).every((k) => PH_KEYS.includes(k) || !page.text[k]);
          if (!onlyPh) {
            shaveTextObject(page.text);
            changed = true;
          }
        }
      }
    }
  }

  if (block.text && enHasSpeakerLabels(block.text.en)) {
    const result = migrateContainer(block.text, null, `${fileLabel} block.text`);
    if (result.error) errors.push(result.error);
    if (result.changed) {
      block.lines = result.lines;
      shaveTextObject(block.text);
      changed = true;
    }
  }

  return { changed, errors };
}

function walkDir(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) out.push(...walkDir(p));
    else if (name.endsWith('.json') && name !== 'section.json') out.push(p);
  }
  return out;
}

let filesTouched = 0;
const allErrors = [];

for (const file of walkDir(SECTIONS)) {
  const rel = path.relative(SECTIONS, file);
  const data = readJson(file);
  let fileChanged = false;

  if (data.blocks) {
    for (const block of data.blocks) {
      const { changed, errors } = migrateBlock(block, rel);
      if (errors.length) allErrors.push(...errors);
      if (changed) fileChanged = true;
    }
  } else if (data.title && data.blocks === undefined) {
    // subsection file — not used in sections layout
  }

  if (fileChanged) {
    filesTouched++;
    if (WRITE) writeJson(file, data);
    console.log(WRITE ? 'updated' : 'would update', rel);
  }
}

console.log(`\n${WRITE ? 'Updated' : 'Would update'} ${filesTouched} file(s).`);
if (allErrors.length) {
  console.log('Warnings:');
  for (const e of allErrors) console.log(' -', e);
}
if (!WRITE && filesTouched) {
  console.log('\nRe-run with --write to apply.');
}
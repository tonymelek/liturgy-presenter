#!/usr/bin/env node
/**
 * Copy page-level ph_en/ph_ar onto lines[].text when turn counts match.
 * Usage: node scripts/split-line-phonetics.mjs [--write]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SECTIONS = path.join(__dirname, '../src/data/sections');
const WRITE = process.argv.includes('--write');

const PH_LINE = /^\s*(?:\.?\s*)?(?:P|D|C)\s*:\s*(.*)$/i;

function parsePhoneticTurns(text) {
  if (!text?.trim()) return [];
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(PH_LINE);
      return (m ? m[1] : line).trim();
    })
    .filter(Boolean);
}

function walk(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json') && name !== 'section.json') out.push(p);
  }
  return out;
}

function splitOntoLines(lines, textObj) {
  if (!lines?.length || !textObj) return false;
  const en = parsePhoneticTurns(textObj.ph_en ?? textObj.ph);
  const ar = parsePhoneticTurns(textObj.ph_ar);
  if (en.length !== lines.length && ar.length !== lines.length) return false;
  if (en.length !== lines.length && en.length > 0) return false;
  if (ar.length !== lines.length && ar.length > 0) return false;

  for (let i = 0; i < lines.length; i++) {
    lines[i].text = lines[i].text || {};
    if (en.length === lines.length && en[i]) lines[i].text.ph_en = en[i];
    if (ar.length === lines.length && ar[i]) lines[i].text.ph_ar = ar[i];
  }

  delete textObj.ph_en;
  delete textObj.ph_ar;
  if (Object.keys(textObj).length === 0 || (Object.keys(textObj).length === 1 && textObj.ph)) {
    delete textObj.ph;
  }
  return true;
}

let touched = 0;
for (const file of walk(SECTIONS)) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let changed = false;
  if (!data.blocks) continue;

  for (const block of data.blocks) {
    if (block.lines?.length && splitOntoLines(block.lines, block.text)) changed = true;
    for (const page of block.pages ?? []) {
      if (page.lines?.length && splitOntoLines(page.lines, page.text)) changed = true;
    }
  }

  if (changed) {
    touched++;
    if (WRITE) fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
    console.log(WRITE ? 'updated' : 'would update', path.relative(SECTIONS, file));
  }
}

console.log(`\n${WRITE ? 'Updated' : 'Would update'} ${touched} file(s).`);
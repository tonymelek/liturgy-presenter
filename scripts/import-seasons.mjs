#!/usr/bin/env node
/**
 * Import seasonal liturgy variants from coptic-reader-extract into
 * src/data/sections (source of truth). Then run build-liturgy-public.mjs
 * (or `npm run import:seasons`) to regenerate public/liturgy manifests + data.
 *
 * Usage: node scripts/import-seasons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pronounce } from 'coptic-pronounce';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXTRACT = path.resolve(ROOT, '../coptic-reader-extract/output');
const WORD = path.join(EXTRACT, 'basil-Liturgy-of-the-Word-indexed');
const EXPANDED = path.join(EXTRACT, 'expanded-faithful');
const FRACTIONS = path.join(EXTRACT, 'fractions-Fractions');
const SECTIONS = path.join(ROOT, 'src/data/sections');

const SPEAKER = { en: 'Congregation', ar: 'الشعب' };
const PRIEST = { en: 'Priest', ar: 'الكاهن' };

/** Safe Coptic → phonetic; returns '' on empty / non-Coptic input. */
function phonetics(coptic) {
  // Drop overline/combining marks that break coptic-pronounce (e.g. ⲀⲠⲟ︦ⲥ︦).
  const text = String(coptic || '')
    .replace(/[\u0300-\u036F\uFE20-\uFE2F]/g, '')
    .trim();
  if (!text) return { ph_en: '', ph_ar: '', ph: '' };
  try {
    const ph_en = pronounce(text, 'en');
    const ph_ar = pronounce(text, 'ar');
    return { ph_en, ph_ar, ph: `${ph_en}\n${ph_ar}` };
  } catch {
    return { ph_en: '', ph_ar: '', ph: '' };
  }
}

function clean(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\/\s*/g, ' ')
    .trim();
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
  console.log('wrote', path.relative(ROOT, filePath));
}

function parseTextsFromXml(xml) {
  const texts = [];
  for (const match of xml.matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/g)) {
    const langs = {};
    for (const langMatch of match[1].matchAll(
      /<Language\s+id="(English|Arabic|Coptic)"\s*>([\s\S]*?)<\/Language>/g
    )) {
      const key = langMatch[1] === 'English' ? 'en' : langMatch[1] === 'Arabic' ? 'ar' : 'cop';
      langs[key] = clean(langMatch[2].replace(/<[^>]+>/g, ''));
    }
    if (langs.en || langs.ar || langs.cop) texts.push(langs);
  }
  return texts;
}

function loadInsert(logicalPath) {
  const file = path.join(EXPANDED, `${logicalPath.replace(/\//g, '__')}.xml`);
  if (!fs.existsSync(file)) {
    console.warn('missing insert', logicalPath);
    return [];
  }
  return parseTextsFromXml(fs.readFileSync(file, 'utf8'));
}

function expandXmlDocument(xml) {
  const parts = [];
  const tokenRe =
    /<(Text)\b[^>]*>[\s\S]*?<\/Text>|<InsertDocument\s+path="([^"]+)"\s*\/>/g;
  let m;
  while ((m = tokenRe.exec(xml))) {
    if (m[1] === 'Text') parts.push(...parseTextsFromXml(m[0]));
    else if (m[2]) parts.push(...loadInsert(m[2]));
  }
  return parts;
}

function splitSections(xml) {
  return [...xml.matchAll(/<Section\b[^>]*>([\s\S]*?)<\/Section>/g)].map((m) => m[1]);
}

function commentFromSection(sectionXml) {
  const comment = sectionXml.match(/<Comment\b[^>]*>([\s\S]*?)<\/Comment>/);
  if (!comment) return '';
  const en = comment[1].match(/<Language\s+id="English"\s*>([\s\S]*?)<\/Language>/);
  return en ? clean(en[1].replace(/<[^>]+>/g, '')) : '';
}

function fillPatriarchPlaceholders(text) {
  if (!text) return text;
  const dots = '(?:\\.{3}|…)';
  return text
    .replace(new RegExp(`Pope Abba \\(${dots}\\)`, 'g'), 'Papa Abba Tawadros')
    .replace(new RegExp(`Abba \\(${dots}\\) the bishop`, 'gi'), 'Abba Rewis the Bishop')
    .replace(/البابا أنبا \(\.\.\.\)/g, 'البابا أنبا تواضروس')
    .replace(/البابا أنبا \(…\)/g, 'البابا أنبا تواضروس')
    .replace(/الأنبا \(\.\.\.\)/g, 'الأنبا رويس')
    .replace(/الأنبا \(…\)/g, 'الأنبا رويس')
    .replace(/(ⲡⲁⲡⲁ ⲁⲃⲃⲁ )\(ⲛⲓⲙ\)/, '$1Ⲑⲉⲟⲇⲱⲣⲟⲥ')
    .replace(/(ⲁⲃⲃⲁ )\(ⲛⲓⲙ\)( ⲡⲓⲉ̀ⲡⲓⲥⲕⲟⲡⲟⲥ)/, '$1Ⲣⲱⲓⲥ$2')
    .replace(/\(ⲛⲓⲙ\)/g, 'Ⲑⲉⲟⲇⲱⲣⲟⲥ')
    .replace(new RegExp(`\\(${dots}\\)`, 'g'), '…');
}

function normalizeVerses(verses) {
  return verses.map((v) => ({
    en: fillPatriarchPlaceholders(v.en),
    ar: fillPatriarchPlaceholders(v.ar),
    cop: fillPatriarchPlaceholders(v.cop),
  }));
}

function buildSubsection({
  title,
  season,
  slot,
  weeks,
  sunday,
  daysFromEaster,
  weekday,
  insertAfter,
  speaker = SPEAKER,
  verses,
  rubric,
}) {
  const pages = normalizeVerses(verses).map((v) => {
    const ph = phonetics(v.cop);
    return {
      title: { ...title },
      text: {
        ...(v.en ? { en: v.en } : {}),
        ...(v.cop ? { cop: v.cop } : {}),
        ...(v.ar ? { ar: v.ar } : {}),
        ...(ph.ph_en ? { ph_en: ph.ph_en } : {}),
        ...(ph.ph_ar ? { ph_ar: ph.ph_ar } : {}),
        ...(ph.ph ? { ph: ph.ph } : {}),
      },
    };
  });

  const joined = {
    en: pages.map((p) => p.text.en).filter(Boolean).join('\n'),
    cop: pages.map((p) => p.text.cop).filter(Boolean).join('\n'),
    ar: pages.map((p) => p.text.ar).filter(Boolean).join('\n'),
  };
  const joinedPh = phonetics(joined.cop);
  Object.assign(joined, {
    ...(joinedPh.ph_en ? { ph_en: joinedPh.ph_en } : {}),
    ...(joinedPh.ph_ar ? { ph_ar: joinedPh.ph_ar } : {}),
    ...(joinedPh.ph ? { ph: joinedPh.ph } : {}),
  });

  const blocks = [];
  const rubricText = typeof rubric === 'string' ? rubric : rubric?.en;
  // Skip season/week throwaway labels — responses start on the hymn itself.
  const skipRubric =
    typeof rubricText === 'string' &&
    (/^For the /i.test(rubricText) || /week of .*Koiahk/i.test(rubricText));
  if (rubric && !skipRubric) {
    blocks.push({
      type: 'rubric',
      text: typeof rubric === 'string' ? { en: rubric } : rubric,
    });
  }
  blocks.push({
    type: 'speaker',
    speaker,
    title: { ...title, cop: '', ph: '' },
    text: joined,
    pages,
  });

  return {
    title,
    ...(season ? { season } : {}),
    ...(slot ? { slot } : {}),
    ...(weeks?.length ? { weeks } : {}),
    ...(typeof sunday === 'boolean' ? { sunday } : {}),
    ...(daysFromEaster ? { daysFromEaster } : {}),
    ...(typeof weekday === 'number' ? { weekday } : {}),
    ...(insertAfter ? { insertAfter } : {}),
    blocks,
  };
}

function pieceToVerse(filePath) {
  const piece = readJson(filePath);
  return {
    en: clean(piece.body?.en),
    ar: clean(piece.body?.ar),
    cop: clean(piece.body?.cop),
    rubric: piece.meta?.rubric?.en ? clean(piece.meta.rubric.en) : '',
  };
}

function loadFractionGroup(groupDir) {
  const dir = path.join(FRACTIONS, groupDir);
  if (!fs.existsSync(dir)) {
    console.warn('missing fraction group', groupDir);
    return [];
  }
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => pieceToVerse(path.join(dir, f)))
    .filter((v) => !/^Our Father/i.test(v.en || ''));
}

function expandGospelFile(xmlName) {
  const file = path.join(EXPANDED, xmlName);
  if (!fs.existsSync(file)) {
    console.warn('missing gospel xml', xmlName);
    return [];
  }
  const xml = fs.readFileSync(file, 'utf8');
  const section = splitSections(xml)[0] || xml;
  return { verses: expandXmlDocument(section), rubric: commentFromSection(section), section };
}

// ---------------------------------------------------------------------------
// Hitenis (seasonal additions)
// ---------------------------------------------------------------------------
function importHitenis() {
  const dir = path.join(SECTIONS, '03-hiteni-behmot');
  const items = [
    {
      file: '04-hiteni-archangel-gabriel.json',
      src: '03-hymn-of-the-intercessions/0453-archangel-gabriel.json',
      season: ['kiahk', 'annunciation'],
      insertAfter: 'hiteni-heavenly-orders',
      title: { en: 'Hiteni — Archangel Gabriel', ar: 'بشفاعات رئيس الملائكة غبريال' },
    },
    {
      file: '05-hiteni-kiahk-john-zacharias.json',
      src: '03-hymn-of-the-intercessions/0460-koiahk-season.json',
      season: 'kiahk',
      insertAfter: 'hiteni-heavenly-orders',
      title: { en: 'Hiteni — Kiahk: John son of Zacharias', ar: 'هيتين كيهك — يوحنا ابن زكريا' },
    },
    {
      file: '06-hiteni-kiahk-zacharias-elizabeth.json',
      src: '03-hymn-of-the-intercessions/0463-koiahk-season.json',
      season: 'kiahk',
      insertAfter: 'hiteni-heavenly-orders',
      title: { en: 'Hiteni — Kiahk: Zacharias & Elizabeth', ar: 'هيتين كيهك — زكريا وأليصابات' },
    },
    {
      file: '07-hiteni-kiahk-joachim-anna.json',
      src: '03-hymn-of-the-intercessions/0464-koiahk-season.json',
      season: 'kiahk',
      insertAfter: 'hiteni-heavenly-orders',
      title: { en: 'Hiteni — Kiahk: Joachim & Anna', ar: 'هيتين كيهك — يواقيم وحنة' },
    },
    {
      file: '08-hiteni-jonah.json',
      src: '03-hymn-of-the-intercessions/0459-jonah-passover.json',
      season: 'jonah_feast',
      insertAfter: 'hiteni-heavenly-orders',
      title: { en: 'Hiteni — Jonah the Prophet', ar: 'هيتين — يونان النبي' },
    },
  ];

  for (const item of items) {
    const verse = pieceToVerse(path.join(WORD, item.src));
    writeJson(
      path.join(dir, item.file),
      buildSubsection({
        title: item.title,
        season: item.season,
        insertAfter: item.insertAfter,
        verses: [verse],
        // No season rubric slides — hitens sit in sequence without throwaways.
      })
    );
  }
}

// ---------------------------------------------------------------------------
// Praxis responses (Kiahk weeks)
// ---------------------------------------------------------------------------
function importPraxis() {
  const dir = path.join(SECTIONS, '04-readings-gospel');
  const groups = [
    {
      file: '07-praxis-response-kiahk-weeks-1-3.json',
      title: { en: 'Praxis Response — Kiahk (Weeks 1 & 3)', ar: 'مرد الإبركسيس — كيهك (الأسبوع 1 و 3)' },
      season: 'kiahk',
      weeks: [1, 3],
      files: ['21-praxis-response/0732-shere.json', '21-praxis-response/0806-kesmarow-out.json'],
    },
    {
      file: '08-praxis-response-kiahk-week-2.json',
      title: { en: 'Praxis Response — Kiahk (Week 2)', ar: 'مرد الإبركسيس — كيهك (الأسبوع 2)' },
      season: 'kiahk',
      weeks: [2],
      files: ['21-praxis-response/0808-shere.json', '21-praxis-response/0882-kesmarow-out.json'],
    },
    {
      file: '09-praxis-response-kiahk-week-4.json',
      title: { en: 'Praxis Response — Kiahk (Week 4)', ar: 'مرد الإبركسيس — كيهك (الأسبوع 4)' },
      season: 'kiahk',
      weeks: [4],
      files: ['21-praxis-response/0884-shere.json', '21-praxis-response/0958-kesmarow-out.json'],
    },
  ];

  for (const group of groups) {
    const verses = group.files.map((f) => pieceToVerse(path.join(WORD, f)));
    writeJson(
      path.join(dir, group.file),
      buildSubsection({
        title: group.title,
        season: group.season,
        slot: 'praxis-response',
        weeks: group.weeks,
        verses,
        rubric: verses[0]?.rubric,
      })
    );
  }
}

// ---------------------------------------------------------------------------
// Gospel responses
// ---------------------------------------------------------------------------
function importGospelResponses() {
  const dir = path.join(SECTIONS, '04-readings-gospel');

  const kiahkWeeks = [
    { n: 1, ar: 'الأول', file: 'include__gospelResponse__FirstWeekOfKoiahk.xml' },
    { n: 2, ar: 'الثاني', file: 'include__gospelResponse__SecondWeekOfKoiahk.xml' },
    { n: 3, ar: 'الثالث', file: 'include__gospelResponse__ThirdWeekOfKoiahk.xml' },
    { n: 4, ar: 'الرابع', file: 'include__gospelResponse__FourthWeekOfKoiahk.xml' },
  ];
  for (const week of kiahkWeeks) {
    const { verses, rubric } = expandGospelFile(week.file);
    writeJson(
      path.join(dir, `${9 + week.n}-gospel-response-kiahk-week-${week.n}.json`),
      buildSubsection({
        title: {
          en: `Gospel Response — Kiahk Week ${week.n}`,
          ar: `مرد الإنجيل — كيهك الأسبوع ${week.ar}`,
        },
        season: 'kiahk',
        slot: 'gospel-response',
        weeks: [week.n],
        verses,
        rubric,
      })
    );
  }

  /** Major feast gospel responses keyed by feast.name */
  const feasts = [
    { file: '14-gospel-response-nativity.json', xml: 'include__gospelResponse__Nativity.xml', season: 'nativity', title: { en: 'Gospel Response — Nativity', ar: 'مرد الإنجيل — الميلاد' } },
    { file: '16-gospel-response-circumcision.json', xml: 'include__gospelResponse__Circumcision.xml', season: 'circumcision', title: { en: 'Gospel Response — Circumcision', ar: 'مرد الإنجيل — الختان' } },
    { file: '17-gospel-response-theophany.json', xml: 'include__gospelResponse__Theophany.xml', season: 'theophany', title: { en: 'Gospel Response — Theophany', ar: 'مرد الإنجيل — الغطاس' } },
    { file: '18-gospel-response-theophany-paramoun.json', xml: 'include__gospelResponse__TheophanyParamoun.xml', season: 'theophany_paramoun', title: { en: 'Gospel Response — Theophany Paramoun', ar: 'مرد الإنجيل — برمون الغطاس' } },
    { file: '19-gospel-response-wedding-cana.json', xml: 'include__gospelResponse__WeddingCana.xml', season: 'wedding_of_cana', title: { en: 'Gospel Response — Wedding of Cana', ar: 'مرد الإنجيل — عرس قانا' } },
    { file: '20-gospel-response-entrance-temple.json', xml: 'include__gospelResponse__EntranceOfTheLordChrist.xml', season: 'entrance_into_temple', title: { en: 'Gospel Response — Entrance into the Temple', ar: 'مرد الإنجيل — دخول المسيح الهيكل' } },
    { file: '21-gospel-response-annunciation.json', xml: 'include__gospelResponse__Annunciation.xml', season: 'annunciation', title: { en: 'Gospel Response — Annunciation', ar: 'مرد الإنجيل — البشارة' } },
    { file: '22-gospel-response-nayrouz.json', xml: 'include__gospelResponse__CopticNewYear.xml', season: 'nayrouz', title: { en: 'Gospel Response — Nayrouz', ar: 'مرد الإنجيل — النيروز' } },
    { file: '23-gospel-response-cross.json', xml: 'include__gospelResponse__FeastOfTheCross.xml', season: ['cross_1', 'cross_2'], title: { en: 'Gospel Response — Feast of the Cross', ar: 'مرد الإنجيل — عيد الصليب' } },
    { file: '24-gospel-response-hosanna.json', xml: 'include__gospelResponse__HosannaSunday.xml', season: 'hosanna', title: { en: 'Gospel Response — Hosanna Sunday', ar: 'مرد الإنجيل — أحد الشعانين' } },
    { file: '25-gospel-response-resurrection.json', xml: 'include__gospelResponse__Resurrection.xml', season: 'resurrection', daysFromEaster: { min: 0, max: 6 }, title: { en: 'Gospel Response — Resurrection', ar: 'مرد الإنجيل — القيامة' } },
    { file: '26-gospel-response-pre-ascension.json', xml: 'include__gospelResponse__PreAscensionPentecostPeriod.xml', season: 'resurrection', daysFromEaster: { min: 7, max: 39 }, title: { en: 'Gospel Response — Holy Fifty (Pre-Ascension)', ar: 'مرد الإنجيل — الخمسين (قبل الصعود)' } },
    { file: '27-gospel-response-post-ascension.json', xml: 'include__gospelResponse__PostAscensionPentecostPeriod.xml', season: 'resurrection', daysFromEaster: { min: 40, max: 49 }, title: { en: 'Gospel Response — Holy Fifty (Post-Ascension)', ar: 'مرد الإنجيل — الخمسين (بعد الصعود)' } },
    { file: '28-gospel-response-pentecost.json', xml: 'include__gospelResponse__Pentecost.xml', season: 'pentecost', title: { en: 'Gospel Response — Pentecost', ar: 'مرد الإنجيل — العنصرة' } },
    { file: '29-gospel-response-transfiguration.json', xml: 'include__gospelResponse__Transfiguration.xml', season: 'transfiguration', title: { en: 'Gospel Response — Transfiguration', ar: 'مرد الإنجيل — التجلي' } },
    { file: '30-gospel-response-st-mary.json', xml: 'include__gospelResponse__StMaryFeast.xml', season: ['st_mary_feast', 'st_mary_fast'], title: { en: 'Gospel Response — St. Mary', ar: 'مرد الإنجيل — العذراء' } },
    { file: '32-gospel-response-jonah-feast.json', xml: 'include__gospelResponse__JonahPassover.xml', season: 'jonah_feast', title: { en: 'Gospel Response — Jonah Feast', ar: 'مرد الإنجيل — فصح يونان' } },
    { file: '33-gospel-response-great-lent-weekend.json', xml: 'include__gospelResponse__GreatFastWeekend.xml', season: 'great_lent', sunday: true, title: { en: 'Gospel Response — Great Lent (Weekend)', ar: 'مرد الإنجيل — الصوم الكبير (السبت والأحد)' } },
    { file: '34-gospel-response-great-lent-weekday.json', xml: 'include__gospelResponse__GreatFastWeekdays.xml', season: 'great_lent', sunday: false, title: { en: 'Gospel Response — Great Lent (Weekdays)', ar: 'مرد الإنجيل — الصوم الكبير (أيام الأسبوع)' } },
    { file: '35-gospel-response-joyful-29th.json', xml: 'include__gospelResponse__Joyful29thOfTheMonth.xml', season: ['memory_of_3_feasts_tout', 'memory_of_3_feasts_baba', 'memory_of_3_feasts_hator', 'memory_of_3_feasts_baramouda', 'memory_of_3_feasts_bashans', 'memory_of_3_feasts_paona', 'memory_of_3_feasts_epep'], title: { en: 'Gospel Response — Joyful 29th', ar: 'مرد الإنجيل — تذكار ٢٩' } },
  ];

  const jonahDays = [
    { file: '36-gospel-response-jonah-monday.json', xml: 'include__gospelResponse__JonahFastMonday.xml', weekday: 1, title: { en: 'Gospel Response — Jonah Fast (Monday)', ar: 'مرد الإنجيل — صوم يونان (الاثنين)' } },
    { file: '37-gospel-response-jonah-tuesday.json', xml: 'include__gospelResponse__JonahFastTuesday.xml', weekday: 2, title: { en: 'Gospel Response — Jonah Fast (Tuesday)', ar: 'مرد الإنجيل — صوم يونان (الثلاثاء)' } },
    { file: '38-gospel-response-jonah-wednesday.json', xml: 'include__gospelResponse__JonahFastWednesday.xml', weekday: 3, title: { en: 'Gospel Response — Jonah Fast (Wednesday)', ar: 'مرد الإنجيل — صوم يونان (الأربعاء)' } },
  ];

  for (const item of feasts) {
    const { verses, rubric } = expandGospelFile(item.xml);
    if (!verses.length) continue;
    writeJson(
      path.join(dir, item.file),
      buildSubsection({
        title: item.title,
        season: item.season,
        slot: 'gospel-response',
        sunday: item.sunday,
        daysFromEaster: item.daysFromEaster,
        verses,
        rubric,
      })
    );
  }

  for (const item of jonahDays) {
    const { verses, rubric } = expandGospelFile(item.xml);
    if (!verses.length) continue;
    writeJson(
      path.join(dir, item.file),
      buildSubsection({
        title: item.title,
        season: 'jonah_fast',
        slot: 'gospel-response',
        weekday: item.weekday,
        verses,
        rubric,
      })
    );
  }
}

// ---------------------------------------------------------------------------
// Aspasmos (Kiahk — keep week filtering)
// ---------------------------------------------------------------------------
function importAspasmos() {
  const dir = path.join(SECTIONS, '05-creed-reconciliation');
  const weeks = [
    { n: 1, ar: 'الأول', file: 'include__adamAspasmos__FirstWeekOfKoiahk.xml' },
    { n: 2, ar: 'الثاني', file: 'include__adamAspasmos__SecondWeekOfKoiahk.xml' },
    { n: 3, ar: 'الثالث', file: 'include__adamAspasmos__ThirdWeekOfKoiahk.xml' },
    { n: 4, ar: 'الرابع', file: 'include__adamAspasmos__FourthWeekOfKoiahk.xml' },
  ];

  for (const week of weeks) {
    const xml = fs.readFileSync(path.join(EXPANDED, week.file), 'utf8');
    const section = splitSections(xml)[0] || xml;
    writeJson(
      path.join(dir, `04${week.n}-aspasmos-adam-kiahk-week-${week.n}.json`),
      buildSubsection({
        title: {
          en: `Aspasmos Adam — Kiahk Week ${week.n}`,
          ar: `الاسبسمس الآدام — كيهك الأسبوع ${week.ar}`,
        },
        season: 'kiahk',
        slot: 'aspasmos-adam',
        weeks: [week.n],
        verses: expandXmlDocument(section),
        rubric: commentFromSection(section),
      })
    );
  }

  const watosXml = fs.readFileSync(
    path.join(EXPANDED, 'include__watosAspasmos__KoiahkSeason.xml'),
    'utf8'
  );
  const watosMeta = [
    { file: '045-watos-aspasmos-kiahk-gabriel.json', title: { en: 'Watos Aspasmos — Kiahk (Gabriel)', ar: 'الاسبسمس الواطس — كيهك (غبريال)' } },
    { file: '046-watos-aspasmos-kiahk-second.json', title: { en: 'Second Watos Aspasmos — Kiahk', ar: 'الاسبسمس الواطس الثاني — كيهك' } },
    { file: '047-watos-aspasmos-kiahk-zacharias.json', title: { en: 'Third Watos Aspasmos — Kiahk (Zacharias)', ar: 'الاسبسمس الواطس الثالث — كيهك (زكريا)' } },
  ];
  splitSections(watosXml).forEach((section, i) => {
    const meta = watosMeta[i];
    if (!meta) return;
    writeJson(
      path.join(dir, meta.file),
      buildSubsection({
        title: meta.title,
        season: 'kiahk',
        verses: expandXmlDocument(section),
        rubric: commentFromSection(section),
      })
    );
  });
}

// ---------------------------------------------------------------------------
// Fractions
// ---------------------------------------------------------------------------
function importFractions() {
  const dir = path.join(SECTIONS, '08-fraction-confession');

  const groups = [
    {
      file: '015-fraction-standard-basilian.json',
      group: 'standard-basilian-fraction-o-master-lord-our-god',
      season: 'annual',
      title: { en: 'Fraction — Standard Basilian', ar: 'قسمة باسيليوس القياسية' },
      speaker: PRIEST,
    },
    {
      file: '016-fraction-advent-nativity.json',
      group: 'fraction-to-the-father-for-advent-and-the-nativi',
      season: ['kiahk', 'nativity'],
      title: { en: 'Fraction — Advent & Nativity', ar: 'قسمة صوم الميلاد وعيد الميلاد' },
      speaker: PRIEST,
    },
    {
      file: '017-fraction-theophany.json',
      group: 'fraction-to-the-father-for-the-theophany-as-you-',
      season: ['theophany', 'theophany_paramoun'],
      title: { en: 'Fraction — Theophany', ar: 'قسمة الغطاس' },
      speaker: PRIEST,
    },
    {
      file: '018-fraction-great-lent.json',
      group: 'fraction-to-the-son-for-the-holy-fast-of-the-for',
      season: ['great_lent', 'jonah_fast'],
      title: { en: 'Fraction — Great Lent / Jonah Fast', ar: 'قسمة الصوم الكبير / صوم يونان' },
      speaker: PRIEST,
    },
    {
      file: '019-fraction-hosanna.json',
      group: 'fraction-to-the-father-for-hosanna-sunday-o-lord',
      season: 'hosanna',
      title: { en: 'Fraction — Hosanna Sunday', ar: 'قسمة أحد الشعانين' },
      speaker: PRIEST,
    },
    {
      file: '020-fraction-resurrection.json',
      group: 'fraction-to-the-father-for-the-resurrection-and-',
      season: ['resurrection', 'pentecost'],
      title: { en: 'Fraction — Resurrection & Holy Fifty', ar: 'قسمة القيامة والخمسين' },
      speaker: PRIEST,
    },
    {
      file: '021-fraction-apostles.json',
      group: 'fraction-to-the-son-for-the-apostles-fast-you-ar',
      season: 'apostles',
      title: { en: "Fraction — Apostles' Feast", ar: 'قسمة عيد الرسل' },
      speaker: PRIEST,
    },
    {
      file: '022-fraction-cross.json',
      group: 'syrian-fraction-for-the-feasts-of-the-cross-and-',
      season: ['cross_1', 'cross_2'],
      title: { en: 'Fraction — Feast of the Cross', ar: 'قسمة عيد الصليب' },
      speaker: PRIEST,
    },
    {
      file: '023-fraction-st-mary.json',
      group: 'fraction-to-the-father-for-the-feasts-of-the-vir',
      season: ['st_mary_feast', 'st_mary_fast'],
      title: { en: "Fraction — Feasts of the Virgin", ar: 'قسمة أعياد العذراء' },
      speaker: PRIEST,
    },
  ];

  for (const item of groups) {
    const verses = loadFractionGroup(item.group);
    if (!verses.length) continue;
    writeJson(
      path.join(dir, item.file),
      buildSubsection({
        title: item.title,
        season: item.season,
        slot: 'fraction',
        speaker: item.speaker,
        verses,
        rubric: {
          en: 'While breaking the holy Body, the priest says the following Fraction:',
          ar: 'يقول الكاهن وهو يقسم الجسد المقدس:',
        },
      })
    );
  }

  // Remove old kiahk-only advent filename if present
  const legacy = path.join(dir, '015-fraction-advent-nativity-kiahk.json');
  if (fs.existsSync(legacy)) {
    fs.unlinkSync(legacy);
    console.log('removed', path.relative(ROOT, legacy));
  }
}

function main() {
  if (!fs.existsSync(EXTRACT)) {
    console.error('Extract output not found at', EXTRACT);
    process.exit(1);
  }
  importHitenis();
  importPraxis();
  importGospelResponses();
  importAspasmos();
  importFractions();
  console.log('Done.');
}

main();

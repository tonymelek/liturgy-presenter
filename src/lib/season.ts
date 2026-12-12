import { CopticReadings } from 'coptic-readings';

/** Active liturgy season id — matches `coptic-readings` feast.name, or `annual`. */
export type SeasonId = string;

export interface SeasonContext {
  /** Feast name from coptic-readings, or `annual`. */
  season: SeasonId;
  /** Manifest occasion slug (null when annual). */
  occasion: string | null;
  kiahkWeek?: 1 | 2 | 3 | 4;
  /** `weekend` | `weekday` for Great Lent gospel variants. */
  lentSurface: 'weekend' | 'weekday';
  /** Holy Fifty phase for resurrection occasion. */
  holyFiftyPhase: 'resurrection' | 'pre_ascension' | 'post_ascension';
  isSunday: boolean;
  weekday: number;
  weekdayName: string;
  daysFromEaster: number;
  adamOrWatos: 'adam' | 'watos';
  tune: string;
  label: { en: string; ar: string };
}

const SEASON_LABELS: Record<string, { en: string; ar: string }> = {
  annual: { en: 'Annual', ar: 'سنوي' },
  kiahk: { en: 'Kiahk', ar: 'كيهك' },
  nativity: { en: 'Nativity', ar: 'الميلاد' },
  circumcision: { en: 'Circumcision', ar: 'الختان' },
  theophany: { en: 'Theophany', ar: 'الغطاس' },
  theophany_paramoun: { en: 'Theophany Paramoun', ar: 'برمون الغطاس' },
  wedding_of_cana: { en: 'Wedding of Cana', ar: 'عرس قانا' },
  entrance_into_temple: { en: 'Entrance into the Temple', ar: 'دخول المسيح الهيكل' },
  great_lent: { en: 'Great Lent', ar: 'الصوم الكبير' },
  jonah_fast: { en: 'Jonah Fast', ar: 'صوم يونان' },
  jonah_feast: { en: 'Jonah Feast', ar: 'فصح يونان' },
  hosanna: { en: 'Hosanna Sunday', ar: 'أحد الشعانين' },
  annunciation: { en: 'Annunciation', ar: 'البشارة' },
  resurrection: { en: 'Holy Fifty / Resurrection', ar: 'الخمسين المقدسة' },
  pentecost: { en: 'Pentecost', ar: 'العنصرة' },
  apostles: { en: "Apostles' Feast", ar: 'عيد الرسل' },
  nayrouz: { en: 'Nayrouz', ar: 'النيروز' },
  cross: { en: 'Feast of the Cross', ar: 'عيد الصليب' },
  cross_1: { en: 'Feast of the Cross', ar: 'عيد الصليب' },
  cross_2: { en: 'Feast of the Cross', ar: 'عيد الصليب' },
  transfiguration: { en: 'Transfiguration', ar: 'التجلي' },
  st_mary_fast: { en: "St. Mary's Fast", ar: 'صوم العذراء' },
  st_mary_feast: { en: "St. Mary's Feast", ar: 'عيد العذراء' },
  entry_into_egypt: { en: 'Entry into Egypt', ar: 'دخول المسيح أرض مصر' },
  joyful_29th: { en: 'Joyful 29th', ar: 'تذكار ٢٩' },
};

/** Feast names from coptic-readings → occasion manifest slugs. */
export const OCCASION_SLUGS: Record<string, string> = {
  nayrouz: 'nayrouz',
  cross_1: 'cross',
  cross_2: 'cross',
  resurrection: 'resurrection',
  kiahk: 'kiahk',
  nativity: 'nativity',
  circumcision: 'circumcision',
  theophany: 'theophany',
  theophany_paramoun: 'theophany_paramoun',
  wedding_of_cana: 'wedding_of_cana',
  entrance_into_temple: 'entrance_into_temple',
  great_lent: 'great_lent',
  jonah_fast: 'jonah_fast',
  jonah_feast: 'jonah_feast',
  hosanna: 'hosanna',
  annunciation: 'annunciation',
  pentecost: 'pentecost',
  apostles: 'apostles',
  transfiguration: 'transfiguration',
  st_mary_fast: 'st_mary_fast',
  st_mary_feast: 'st_mary_feast',
  memory_of_3_feasts_tout: 'joyful_29th',
  memory_of_3_feasts_baba: 'joyful_29th',
  memory_of_3_feasts_hator: 'joyful_29th',
  memory_of_3_feasts_baramouda: 'joyful_29th',
  memory_of_3_feasts_bashans: 'joyful_29th',
  memory_of_3_feasts_paona: 'joyful_29th',
  memory_of_3_feasts_epep: 'joyful_29th',
};

function prettySeason(name: string): { en: string; ar: string } {
  if (SEASON_LABELS[name]) return SEASON_LABELS[name];
  const en = name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return { en, ar: en };
}

export function kiahkWeekFromDay(copticDay: number): 1 | 2 | 3 | 4 {
  if (copticDay <= 7) return 1;
  if (copticDay <= 14) return 2;
  if (copticDay <= 21) return 3;
  return 4;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function holyFiftyPhase(daysFromEaster: number): SeasonContext['holyFiftyPhase'] {
  if (daysFromEaster >= 40) return 'post_ascension';
  if (daysFromEaster >= 7) return 'pre_ascension';
  return 'resurrection';
}

/** Resolve today's liturgy season entirely from coptic-readings. */
export function detectSeasonContext(date: Date = new Date()): SeasonContext {
  const day = new CopticReadings(date);
  const feastName = day.feast?.name ?? null;
  const season: SeasonId = feastName || 'annual';
  const weekday = WEEKDAY_INDEX[day.weekday] ?? date.getDay();
  const occasion = feastName ? OCCASION_SLUGS[feastName] || feastName : null;

  let kiahkWeek: SeasonContext['kiahkWeek'];
  if (season === 'kiahk' || occasion === 'kiahk') {
    kiahkWeek = kiahkWeekFromDay(day.copticDay);
  }

  const labelKey = occasion || season;
  const base = prettySeason(labelKey);
  const label =
    occasion === 'kiahk' && kiahkWeek
      ? { en: `${base.en} — Week ${kiahkWeek}`, ar: `${base.ar} — الأسبوع ${kiahkWeek}` }
      : base;

  const isWeekend = day.isSunday || weekday === 6;

  return {
    season,
    occasion,
    kiahkWeek,
    lentSurface: isWeekend ? 'weekend' : 'weekday',
    holyFiftyPhase: holyFiftyPhase(day.daysFromEaster),
    isSunday: day.isSunday,
    weekday,
    weekdayName: WEEKDAY_NAMES[weekday] ?? 'sunday',
    daysFromEaster: day.daysFromEaster,
    adamOrWatos: day.adamOrWatos,
    tune: day.feast?.tune ?? 'annual',
    label,
  };
}

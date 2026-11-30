// Static imports for all sections (Vite handles JSON imports with assetsInclude)
import section01 from './01-offering-thanksgiving.json';
import section02 from './02-absolution-taishori.json';
import section03 from './03-hiteni-behmot.json';
import section04 from './04-readings-gospel.json';
import section05 from './05-creed-reconciliation.json';
import section06 from './06-anaphora.json';
import section07 from './07-litanies-commemoration.json';
import section08 from './08-fraction-confession.json';
import section09 from './09-communion-end.json';
import type { LiturgySection } from '../schema';

export const liturgySections: LiturgySection[] = [
  section01,
  section02,
  section03,
  section04,
  section05,
  section06,
  section07,
  section08,
  section09,
] as LiturgySection[];
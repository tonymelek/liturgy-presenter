/**
 * Section content now lives under public/liturgy/ and is loaded at runtime
 * by src/services/liturgyService.ts (Psalmody-style manifests + fetch).
 *
 * This module only re-exports schema helpers used by the rest of the app.
 */
export type { LiturgySection } from '../schema';

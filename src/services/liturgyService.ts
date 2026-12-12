/**
 * Psalmody-style liturgy loader:
 * date → context → annual OR full per-season occasion sequence → fetch JSON.
 */
import type { LiturgicalBlock, LiturgicalText, LiturgySection } from '@/data/schema';
import { detectSeasonContext, type SeasonContext } from '@/lib/season';

export interface SubsectionDescriptor {
  id: string;
  name: string;
  path: string;
  section: string;
}

type ManifestEntry =
  | SubsectionDescriptor
  | { slot: string; section?: string; when?: string }
  | { select: string; variants: Record<string, ManifestEntry>; when?: string; section?: string }
  | { id: string; name: string; path: string; section: string; when?: string };

interface SequenceManifest {
  version: number;
  id: string;
  sequence: ManifestEntry[];
  slots?: Record<string, ManifestEntry>;
}

interface SectionsManifest {
  version: number;
  sections: Array<{
    id: string;
    number: string;
    title: LiturgicalText;
    subtitle: LiturgicalText;
  }>;
}

interface SubsectionFile {
  title: LiturgicalText;
  blocks: LiturgicalBlock[];
}

const jsonCache = new Map<string, Promise<unknown>>();
const subsectionCache = new Map<string, SubsectionFile>();

async function fetchJson<T>(path: string): Promise<T> {
  if (!jsonCache.has(path)) {
    jsonCache.set(
      path,
      fetch(path)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Unable to load ${path} (${response.status})`);
          }
          return response.json();
        })
        .catch((error) => {
          jsonCache.delete(path);
          throw error;
        })
    );
  }
  return jsonCache.get(path) as Promise<T>;
}

function interpolate(value: unknown, context: Record<string, unknown>): unknown {
  if (typeof value === 'string') {
    return value.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      if (!(key in context)) throw new Error(`Unknown liturgy manifest placeholder: ${key}`);
      return String(context[key]);
    });
  }
  if (Array.isArray(value)) return value.map((item) => interpolate(item, context));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        interpolate(item, context),
      ])
    );
  }
  return value;
}

function conditionMatches(condition: string | undefined, context: SeasonContext): boolean {
  if (!condition) return true;
  if (condition === 'annual') return !context.occasion;
  if (condition.startsWith('weekday:')) {
    return context.weekdayName === condition.slice('weekday:'.length);
  }
  return context.occasion === condition || context.season === condition;
}

function resolveEntry(
  entry: ManifestEntry,
  slots: Record<string, ManifestEntry>,
  context: SeasonContext
): SubsectionDescriptor | SubsectionDescriptor[] | null {
  const when = 'when' in entry ? entry.when : undefined;
  if (!conditionMatches(when, context)) return null;

  if ('slot' in entry && entry.slot) {
    const slot = slots[entry.slot];
    if (!slot) return null;
    const resolved = resolveEntry(slot, slots, context);
    if (!resolved) return null;
    const section = entry.section;
    if (section && !Array.isArray(resolved) && !resolved.section) {
      return { ...resolved, section };
    }
    if (section && Array.isArray(resolved)) {
      return resolved.map((d) => ({ ...d, section: d.section || section }));
    }
    return resolved;
  }

  if ('select' in entry && entry.variants) {
    const key = String((context as unknown as Record<string, unknown>)[entry.select] ?? '');
    const selected = entry.variants[key];
    if (!selected) return null;
    return resolveEntry(selected, slots, context);
  }

  if ('id' in entry && 'path' in entry && entry.id && entry.path) {
    return interpolate(entry, context as unknown as Record<string, unknown>) as SubsectionDescriptor;
  }

  return null;
}

export interface ResolvedLiturgy {
  context: SeasonContext;
  descriptors: SubsectionDescriptor[];
  sectionsMeta: SectionsManifest['sections'];
  /** Which sequence manifest was used (`annual` or occasion slug). */
  service: string;
}

/**
 * Load annual.json, or occasions/{slug}.json when that season has a full sequence
 * (Psalmody pattern: full occasion manifests replace the annual sequence).
 */
export async function resolveLiturgyService(date: Date = new Date()): Promise<ResolvedLiturgy> {
  const context = detectSeasonContext(date);
  const sectionsMeta = await fetchJson<SectionsManifest>('/liturgy/manifests/sections.json');

  let service = 'annual';
  let manifest: SequenceManifest;
  let slots: Record<string, ManifestEntry> = {};

  if (context.occasion) {
    try {
      const occasion = await fetchJson<SequenceManifest>(
        `/liturgy/manifests/occasions/${context.occasion}.json`
      );
      if (occasion.sequence?.length) {
        service = context.occasion;
        manifest = occasion;
        slots = occasion.slots || {};
      } else {
        manifest = await fetchJson<SequenceManifest>('/liturgy/manifests/annual.json');
        slots = occasion.slots || {};
      }
    } catch {
      manifest = await fetchJson<SequenceManifest>('/liturgy/manifests/annual.json');
    }
  } else {
    manifest = await fetchJson<SequenceManifest>('/liturgy/manifests/annual.json');
  }

  const descriptors: SubsectionDescriptor[] = [];
  for (const entry of manifest.sequence) {
    const resolved = resolveEntry(entry, slots, context);
    if (!resolved) continue;
    if (Array.isArray(resolved)) descriptors.push(...resolved);
    else descriptors.push(resolved);
  }

  const seen = new Set<string>();
  const unique = descriptors.filter((d) => {
    if (!d.id || !d.path || !d.section) {
      throw new Error(`Invalid liturgy descriptor: ${JSON.stringify(d)}`);
    }
    if (seen.has(d.id)) return false;
    seen.add(d.id);
    return true;
  });

  return { context, descriptors: unique, sectionsMeta: sectionsMeta.sections, service };
}

export async function loadSubsection(descriptor: SubsectionDescriptor): Promise<{
  descriptor: SubsectionDescriptor;
  file: SubsectionFile;
}> {
  if (subsectionCache.has(descriptor.path)) {
    return { descriptor, file: subsectionCache.get(descriptor.path)! };
  }
  const file = await fetchJson<SubsectionFile>(descriptor.path);
  subsectionCache.set(descriptor.path, file);
  return { descriptor, file };
}

export async function loadLiturgySections(date: Date = new Date()): Promise<{
  context: SeasonContext;
  sections: LiturgySection[];
}> {
  const { context, descriptors, sectionsMeta } = await resolveLiturgyService(date);
  const loaded = await Promise.all(descriptors.map((d) => loadSubsection(d)));

  const bySection = new Map<string, LiturgicalBlock[]>();
  for (const meta of sectionsMeta) {
    bySection.set(meta.id, []);
  }

  for (const { descriptor, file } of loaded) {
    const list = bySection.get(descriptor.section) ?? [];
    const subsection = {
      id: descriptor.id,
      title: file.title,
    };
    for (const block of file.blocks) {
      list.push({ ...block, subsection });
    }
    bySection.set(descriptor.section, list);
  }

  const sections: LiturgySection[] = sectionsMeta.map((meta) => ({
    ...meta,
    blocks: bySection.get(meta.id) ?? [],
  }));

  return { context, sections };
}

export function clearLiturgyCaches() {
  jsonCache.clear();
  subsectionCache.clear();
}

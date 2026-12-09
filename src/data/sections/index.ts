import type { LiturgicalBlock, LiturgicalText, LiturgySection } from '../schema';

interface SectionMeta {
  id: string;
  number: string;
  title: LiturgicalText;
  subtitle: LiturgicalText;
}

interface SubsectionFile {
  title: LiturgicalText;
  blocks: LiturgicalBlock[];
}

// Each section is a directory: `section.json` holds its metadata, and the
// numbered JSON files are its subsections (a prayer/part, including all the
// slides it needed). Subsection files are imported in filename order.
const sectionFiles = import.meta.glob<SectionMeta>('./*/section.json', {
  eager: true,
  import: 'default',
});

const subsectionFiles = import.meta.glob<SubsectionFile>('./*/[0-9]*.json', {
  eager: true,
  import: 'default',
});

function directoryOf(key: string): string {
  return key.split('/')[1];
}

function slugOf(key: string): string {
  const file = key.split('/').pop() ?? '';
  return file.replace(/\.json$/, '').replace(/^\d+-/, '');
}

const subsectionsByDirectory = new Map<string, Array<{ key: string; file: SubsectionFile }>>();
for (const [key, file] of Object.entries(subsectionFiles)) {
  const directory = directoryOf(key);
  const list = subsectionsByDirectory.get(directory) ?? [];
  list.push({ key, file });
  subsectionsByDirectory.set(directory, list);
}

export const liturgySections: LiturgySection[] = Object.entries(sectionFiles)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([key, meta]) => {
    const directory = directoryOf(key);
    const files = (subsectionsByDirectory.get(directory) ?? []).sort((a, b) =>
      a.key.localeCompare(b.key)
    );

    const blocks = files.flatMap(({ key: subsectionKey, file }) => {
      const subsection = { id: slugOf(subsectionKey), title: file.title };
      return file.blocks.map((block) => ({ ...block, subsection }));
    });

    return { ...meta, blocks };
  });

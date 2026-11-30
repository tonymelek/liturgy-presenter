const fs = require('fs');
const path = require('path');

// Read the HTML file
const html = fs.readFileSync('/Users/tonymelek/Downloads/basil.html', 'utf-8');

// Extract the LITURGY_SECTIONS array from the script tag
const match = html.match(/const LITURGY_SECTIONS = (\[[\s\S]*?\]);\s*\n\s*\/\/ ====/);
if (!match) {
  console.error('Could not find LITURGY_SECTIONS in HTML');
  process.exit(1);
}

const sectionsCode = match[1];
const LITURGY_SECTIONS = eval(sectionsCode);

console.log(`Found ${LITURGY_SECTIONS.length} sections`);

// Speaker translations map
const speakerTranslations = {
  'Congregation': 'الشعب',
  'Priest': 'الكاهن',
  'Deacon': 'الشماس',
  'Priest / Congregation': 'الكاهن / الشعب',
  'Deacon / Congregation': 'الشماس / الشعب',
  'Priest & Deacon': 'الكاهن والشماس',
  'Priest / Deacon / Congregation': 'الكاهن / الشماس / الشعب',
  'Congregation (Silent / Personal)': 'الشعب (صامت / شخصي)',
  'Priest & Congregation': 'الكاهن والشعب',
  'Priest & Deacon / Congregation': 'الكاهن والشماس / الشعب',
};

// Create TypeScript interfaces file
const interfaces = `// Auto-generated from basil.html
export interface LiturgicalText {
  en?: string;
  ar?: string;
  cop?: string;
  ph?: string;
}

export interface RubricBlock {
  type: 'rubric';
  text: LiturgicalText;
}

export interface SpeakerBlock {
  type: 'speaker';
  speaker: LiturgicalText;
  title: LiturgicalText;
  text: LiturgicalText;
}

export type LiturgicalBlock = RubricBlock | SpeakerBlock;

export interface LiturgySection {
  id: string;
  number: string;
  title: LiturgicalText;
  subtitle: LiturgicalText;
  blocks: LiturgicalBlock[];
}

export interface LiturgyData {
  sections: LiturgySection[];
}
`;

fs.writeFileSync(
  path.join(__dirname, 'src/data/schema.ts'),
  interfaces
);

console.log('Created schema.ts');

// Write each section as a separate JSON file
const sectionsDir = path.join(__dirname, 'src/data/sections');
LITURGY_SECTIONS.forEach((section, index) => {
  const filename = `${String(index + 1).padStart(2, '0')}-${section.id}.json`;
  const filepath = path.join(sectionsDir, filename);
  
  const cleanSection = {
    id: section.id,
    number: section.number,
    title: {
      en: section.titleEn,
      ar: section.titleAr,
    },
    subtitle: {
      en: section.subtitle,
    },
    blocks: section.blocks.map(block => {
      if (block.type === 'rubric') {
        return {
          type: 'rubric',
          text: {
            en: block.en,
            ar: block.ar,
          }
        };
      }
      
      const speakerEn = block.speaker || '';
      const speakerAr = speakerTranslations[speakerEn] || '';
      
      return {
        type: 'speaker',
        speaker: {
          en: speakerEn,
          ar: speakerAr,
        },
        title: {
          en: block.title,
          ar: block.titleAr,
          cop: block.cop ? '' : undefined,
          ph: block.ph ? '' : undefined,
        },
        text: {
          en: block.en,
          cop: block.cop,
          ar: block.ar,
          ph: block.ph,
        }
      };
    })
  };
  
  fs.writeFileSync(filepath, JSON.stringify(cleanSection, null, 2));
  console.log(`Created ${filename}`);
});

// Create index file that imports all sections
const indexContent = `// Auto-generated barrel export
${LITURGY_SECTIONS.map((s, i) => 
  `import section${String(i+1).padStart(2,'0')} from './sections/${String(i+1).padStart(2,'0')}-${s.id}.json';`
).join('\n')}

export const liturgySections = [
${LITURGY_SECTIONS.map((s, i) => `  section${String(i+1).padStart(2,'0')}`).join(',\n')}
] as const;

export type LiturgySections = typeof liturgySections;
`;

fs.writeFileSync(path.join(sectionsDir, 'index.ts'), indexContent);
console.log('Created sections/index.ts');

console.log('Done!');
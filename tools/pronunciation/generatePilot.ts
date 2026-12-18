import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { dictionaryCatalog } from '../../src/data/dictionaryCatalog';
import {
  buildPronunciationPilotRows,
  parseCmuDict,
  selectPilotRows,
} from '../../src/services/pronunciationPilot';

const cmuPath = fileURLToPath(new URL('./data/cmudict.dict', import.meta.url));
const reportsDir = fileURLToPath(new URL('../../reports', import.meta.url));
const jsonPath = `${reportsDir}/pronunciation-pilot.json`;
const tsvPath = `${reportsDir}/pronunciation-pilot.tsv`;

const cmu = parseCmuDict(readFileSync(cmuPath, 'latin1'));
const rows = buildPronunciationPilotRows(dictionaryCatalog.all, cmu);
const pilot = selectPilotRows(rows, 100);

mkdirSync(dirname(jsonPath), { recursive: true });
writeFileSync(
  jsonPath,
  `${JSON.stringify(
    {
      source: {
        name: 'CMU Pronouncing Dictionary',
        file: 'tools/pronunciation/data/cmudict.dict',
        license: 'tools/pronunciation/data/cmudict-LICENSE',
      },
      totalLexiconWords: rows.length,
      cmuCoverage: rows.filter((row) => row.coverage === 'cmu').length,
      missingCmu: rows.filter((row) => row.coverage === 'missing').length,
      conversionErrors: rows.filter((row) => row.conversionError).length,
      rows: pilot,
    },
    null,
    2,
  )}\n`,
);

const header = 'rank\tword\tpos\tlevel\tcurrent\tconverted\tcmu\tcoverage\tvariants\tallVariants\tnotes';
const lines = pilot.map((row, index) => {
  const notes = [
    row.variants.length > 1 ? `${row.variants.length} variants` : '',
    row.conversionError ? `conversion error: ${row.conversionError}` : '',
    row.coverage === 'missing' ? 'missing cmudict' : '',
  ]
    .filter(Boolean)
    .join('; ');
  return [
    index + 1,
    row.word,
    row.pos.join(','),
    row.level,
    row.current,
    row.converted ?? '',
    row.cmu ?? '',
    row.coverage,
    row.variants.length,
    row.variants.join(' || '),
    notes,
  ].join('\t');
});
writeFileSync(tsvPath, `${[header, ...lines].join('\n')}\n`);

console.log(`Léxico: ${rows.length} palavras`);
console.log(`CMU cobertura: ${rows.filter((row) => row.coverage === 'cmu').length}`);
console.log(`CMU ausentes: ${rows.filter((row) => row.coverage === 'missing').length}`);
console.log(`Erros de conversão: ${rows.filter((row) => row.conversionError).length}`);
console.log(`Piloto: ${pilot.length} palavras`);
console.log(`JSON: ${jsonPath}`);
console.log(`TSV: ${tsvPath}`);

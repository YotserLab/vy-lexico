// ENR-R08/ENR-R09: mescla tools/synonyms/batches/out_batch_*.txt (lotes IA) nos
// arquivos raw por nível, validando formato, deduplicando e atualizando coverage.json.
// Uso: node tools/synonyms/mergeBatches.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const LEXICON_DIR = join(ROOT, 'src/data/lexicon');
const OUT_DIR = join(ROOT, 'src/data/synonyms');
const BATCH_DIR = join(ROOT, 'tools/synonyms/batches');
const COVERAGE_FILE = join(ROOT, 'tools/synonyms/coverage.json');

const FILE_LEVELS = [
  ['basic.ts', 'basic'], ['basicExpansion.ts', 'basic'], ['basicCommonVocabulary.ts', 'basic'],
  ['intermediate.ts', 'intermediate'], ['intermediateExpansion.ts', 'intermediate'],
  ['intermediateCommonVocabulary.ts', 'intermediate'],
  ['advanced.ts', 'advanced'], ['advancedExpansion.ts', 'advanced'], ['advancedCommonVocabulary.ts', 'advanced'],
];

const levelById = new Map();
const enById = new Map();
for (const [file, level] of FILE_LEVELS) {
  const raw = readFileSync(join(LEXICON_DIR, file), 'utf8').match(/`([^`]*)`/s)?.[1] ?? '';
  for (const rawLine of raw.split('\n')) {
    const parts = rawLine.split('|').map((p) => p.trim());
    if (parts.length < 3 || !parts[0]) continue;
    const en = parts[0];
    const id = ((parts[3] || en)).toLowerCase();
    if (!levelById.has(id)) { levelById.set(id, level); enById.set(id, en); }
  }
}

function stemVariant(en, syn) {
  let i = 0;
  while (i < en.length && i < syn.length && en[i] === syn[i]) i++;
  return i >= 5;
}

const byLevel = { basic: [], intermediate: [], advanced: [] };
const coveredIds = new Set();
const rejected = [];

// Alguns lotes saíram com índice da linha de entrada no lugar do id — resolve id por posição
const inputIds = new Map();
for (const file of readdirSync(BATCH_DIR).filter((f) => /^batch_\d+\.txt$/.test(f))) {
  const input = readFileSync(join(BATCH_DIR, file), 'utf8').split('\n')
    .map((l) => l.trim().split('|')[0]?.trim().toLowerCase()).filter(Boolean);
  inputIds.set(file.replace('batch_', 'out_batch_'), input);
}

for (const file of readdirSync(BATCH_DIR).filter((f) => f.startsWith('out_'))) {
  const inputs = inputIds.get(file) ?? [];
  for (const rawLine of readFileSync(join(BATCH_DIR, file), 'utf8').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split('|').map((p) => p.trim().toLowerCase()).filter(Boolean);
    if (parts.length < 2) { rejected.push(line + '  // sem sinônimo'); continue; }
    let [id, ...syns] = parts;
    if (/^\d+$/.test(id)) {
      const resolved = inputs[Number(id) - 1];
      if (!resolved) { rejected.push(line + '  // índice fora do lote'); continue; }
      id = resolved;
    }
    const en = (enById.get(id) ?? '').toLowerCase();
    const level = levelById.get(id);
    const clean = [...new Set(syns)].filter((s) =>
      /^[a-z][a-z'-]*$/.test(s) && s !== en && !stemVariant(en, s));
    if (!level) { rejected.push(line + '  // id fora do catálogo'); continue; }
    if (clean.length === 0) { rejected.push(line + '  // todos rejeitados'); continue; }
    if (coveredIds.has(id)) continue;
    coveredIds.add(id);
    byLevel[level].push(`${id}|${clean.slice(0, 3).join('|')}`);
  }
}

for (const level of Object.keys(byLevel)) {
  if (byLevel[level].length === 0) continue;
  const file = join(OUT_DIR, `${level}Synonyms.ts`);
  const src = readFileSync(file, 'utf8');
  const merged = src.replace(/\n`\;\s*$/, `\n${byLevel[level].join('\n')}\n\`;\n`);
  writeFileSync(file, merged);
  console.log(`${level}: +${byLevel[level].length} linhas IA`);
}

if (existsSync(COVERAGE_FILE)) {
  const cov = JSON.parse(readFileSync(COVERAGE_FILE, 'utf8'));
  cov.uncovered = cov.uncovered.filter((e) => !coveredIds.has(e.id));
  writeFileSync(COVERAGE_FILE, JSON.stringify(cov, null, 2));
}
console.log(`rejeitadas: ${rejected.length} linhas`);
if (rejected.length) console.log(rejected.slice(0, 15).join('\n'));

import type { DomainTag, DomainTagId } from '../../domain/types';
import { TAGS_BASIC_RAW } from './basic';
import { TAGS_INTERMEDIATE_RAW } from './intermediate';
import { TAGS_ADVANCED_RAW } from './advanced';

// TAG-R01: conjunto editorial de domínios; novos domínios entram por dados aqui
export const DOMAIN_TAGS: readonly DomainTag[] = [
  { id: 'tech', label: 'Tecnologia e TI' },
  { id: 'legal', label: 'Jurídico' },
  { id: 'business', label: 'Negócios e finanças' },
  { id: 'medical', label: 'Saúde e medicina' },
  { id: 'academic', label: 'Acadêmico' },
  { id: 'daily', label: 'Dia a dia' },
];

const VALID_TAGS = new Set<string>(DOMAIN_TAGS.map((tag) => tag.id));

export const DOMAIN_TAG_LABELS: Record<DomainTagId, string> = Object.fromEntries(
  DOMAIN_TAGS.map((tag) => [tag.id, tag.label]),
) as Record<DomainTagId, string>;

// TAG-R02: wordId|tag[,tag...] — apenas entradas com domínio; multi-tag por vírgula
export const DOMAIN_TAGS_RAW = `
${TAGS_BASIC_RAW}
${TAGS_INTERMEDIATE_RAW}
${TAGS_ADVANCED_RAW}
`;

// TAG-R02/TAG-R03: parse tolerante — ignora linhas sem wordId ou sem tag válida
export function parseDomainTags(raw: string): Map<string, readonly DomainTagId[]> {
  const map = new Map<string, readonly DomainTagId[]>();
  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const parts = line.split('|');
    if (parts.length < 2) continue;

    const wordId = parts[0].trim().toLowerCase();
    const tags = [
      ...new Set(
        parts[1]
          .split(',')
          .map((token) => token.trim())
          .filter((token): token is DomainTagId => VALID_TAGS.has(token)),
      ),
    ];

    if (!wordId || tags.length === 0) continue;
    map.set(wordId, tags);
  }
  return map;
}

// TAG-R06: normaliza valores salvos ('all', string única ou lista) para a lista
// de domínios; legado 'all' e entradas inválidas viram lista vazia (= todos)
export function normalizeDomainFocus(value: unknown): DomainTagId[] {
  if (Array.isArray(value)) {
    return [
      ...new Set(
        value.filter((token): token is DomainTagId => VALID_TAGS.has(String(token))),
      ),
    ];
  }
  if (typeof value === 'string' && VALID_TAGS.has(value)) {
    return [value as DomainTagId];
  }
  return [];
}

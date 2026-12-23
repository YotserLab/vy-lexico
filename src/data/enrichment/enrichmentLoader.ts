import { DifficultyLevel, WordEnrichment } from '../../domain/types';
import { parseRawEnrichment } from '../dictionaryCatalog';

// ENR-R07/SEO-R12: dados raw de enriquecimento ficam fora do bundle inicial e são
// carregados sob demanda por nível, com a promise cacheada por nível
const RAW_LOADERS: Record<DifficultyLevel, () => Promise<string>> = {
  basic: () =>
    import('./basicEnrichment').then((module) => module.BASIC_ENRICHMENT_RAW),
  intermediate: () =>
    import('./intermediateEnrichment').then(
      (module) => module.INTERMEDIATE_ENRICHMENT_RAW,
    ),
  advanced: () =>
    import('./advancedEnrichment').then(
      (module) => module.ADVANCED_ENRICHMENT_RAW,
    ),
};

const cache = new Map<DifficultyLevel, Promise<Map<string, WordEnrichment>>>();

export function loadEnrichmentForLevel(
  level: DifficultyLevel,
): Promise<Map<string, WordEnrichment>> {
  let pending = cache.get(level);
  if (!pending) {
    pending = RAW_LOADERS[level]().then(parseRawEnrichment);
    cache.set(level, pending);
  }
  return pending;
}

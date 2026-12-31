import { DifficultyLevel, WordSynonym } from '../../domain/types';
import { parseRawSynonyms } from '../dictionaryCatalog';

// ENR-R11: dados raw de sinônimos ficam fora do bundle inicial e são carregados
// sob demanda por nível, com a promise cacheada por nível (mesmo padrão do
// carregamento de enriquecimento em ENR-R07)
const RAW_LOADERS: Record<DifficultyLevel, () => Promise<string>> = {
  basic: () =>
    import('./basicSynonyms').then((module) => module.BASIC_SYNONYMS_RAW),
  intermediate: () =>
    import('./intermediateSynonyms').then(
      (module) => module.INTERMEDIATE_SYNONYMS_RAW,
    ),
  advanced: () =>
    import('./advancedSynonyms').then(
      (module) => module.ADVANCED_SYNONYMS_RAW,
    ),
};

const cache = new Map<DifficultyLevel, Promise<Map<string, readonly WordSynonym[]>>>();

export function loadSynonymsForLevel(
  level: DifficultyLevel,
): Promise<Map<string, readonly WordSynonym[]>> {
  let pending = cache.get(level);
  if (!pending) {
    pending = RAW_LOADERS[level]().then(parseRawSynonyms);
    cache.set(level, pending);
  }
  return pending;
}

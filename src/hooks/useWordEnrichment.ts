import { useEffect, useState } from 'react';
import { DictionaryEntry, WordEnrichment } from '../domain/types';
import { loadEnrichmentForLevel } from '../data/enrichment/enrichmentLoader';

// ENR-R07: carrega o nível da entrada sob demanda; entradas que já trazem
// enriquecimento embutido (fixtures, dados futuros) são usadas diretamente.
// O retorno é limpo na troca de entrada — nunca exibe conteúdo da palavra anterior.
export function useWordEnrichment(
  entry: Pick<DictionaryEntry, 'id' | 'level' | 'enrichment'> | null | undefined,
): WordEnrichment | undefined {
  const [loaded, setLoaded] = useState<{
    key: string;
    value: WordEnrichment | undefined;
  }>({ key: '', value: undefined });

  const inline = entry?.enrichment;
  const id = entry?.id;
  const level = entry?.level;

  useEffect(() => {
    if (!id || !level || inline) return;
    let cancelled = false;
    void loadEnrichmentForLevel(level).then((byId) => {
      if (!cancelled) {
        setLoaded({ key: id, value: byId.get(id) });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id, level, inline]);

  if (!entry) return undefined;
  if (inline) return inline;
  return loaded.key === entry.id ? loaded.value : undefined;
}

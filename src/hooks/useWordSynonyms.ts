import { useEffect, useState } from 'react';
import { DictionaryEntry, WordSynonym } from '../domain/types';
import { loadSynonymsForLevel } from '../data/synonyms/synonymsLoader';

// ENR-R11: carrega os sinônimos do nível da entrada sob demanda; entradas que já
// trazem sinônimos embutidos (fixtures, dados futuros) são usadas diretamente.
// O retorno é limpo na troca de entrada — nunca exibe conteúdo da palavra anterior.
export function useWordSynonyms(
  entry: Pick<DictionaryEntry, 'id' | 'level' | 'synonyms'> | null | undefined,
): readonly WordSynonym[] | undefined {
  const [loaded, setLoaded] = useState<{
    key: string;
    value: readonly WordSynonym[] | undefined;
  }>({ key: '', value: undefined });

  const inline = entry?.synonyms;
  const id = entry?.id;
  const level = entry?.level;

  useEffect(() => {
    if (!id || !level || inline) return;
    let cancelled = false;
    void loadSynonymsForLevel(level).then((byId) => {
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

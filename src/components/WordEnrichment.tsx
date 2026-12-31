import { useState } from 'react';
import { Languages, Loader2, Volume2 } from 'lucide-react';
import type { WordEnrichment as WordEnrichmentData, WordSynonym } from '../domain/types';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';
import { speechService } from '../services/speechService';

interface WordEnrichmentProps {
  readonly enrichment: WordEnrichmentData;
  readonly synonyms?: readonly WordSynonym[];
}

function maskText(text: string): string {
  return text
    .split(/(\s+)/)
    .map((part) =>
      /^\s+$/.test(part)
        ? part
        : '•'.repeat(Math.min(10, Math.max(3, part.length))),
    )
    .join('');
}

function SpeakButton({ text, label }: { readonly text: string; readonly label: string }) {
  const { speak, isLoading } = useSpeechPlayback();
  const loading = isLoading('speak');
  if (!speechService.isSupported) return null;
  return (
    <button
      type="button"
      onClick={() => speak('speak', text)}
      aria-label={label}
      aria-busy={loading}
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

// ENR-R10: linha de sinônimos antes da definição, mascarada até toque explícito;
// ao revelar, cada sinônimo mostra o EN com a tradução PT mascarada ao lado,
// revelável por toque individual. O caller deve montar com key=wordId para zerar
// o reveal na troca de palavra.
export function SynonymsLine({ synonyms }: { readonly synonyms: readonly WordSynonym[] }) {
  const [revealed, setRevealed] = useState(false);
  const [revealedPt, setRevealedPt] = useState<ReadonlySet<number>>(new Set());
  const maskedText = synonyms.map((syn) => syn.en).join(', ');
  return (
    <div>
      {revealed ? (
        <p className="text-sm leading-relaxed text-slate-800 [overflow-wrap:anywhere]">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[#0F4C81]">
            Sinônimos
          </span>
          {synonyms.map((syn, index) => (
            <span key={syn.en}>
              {index > 0 && ', '}
              {syn.en}
              {syn.pt &&
                (revealedPt.has(index) ? (
                  <span className="text-slate-500"> ({syn.pt})</span>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedPt((prev) => new Set(prev).add(index))
                    }
                    aria-label={`Revelar tradução de ${syn.en}`}
                    title="Toque para ver a tradução"
                    className="cursor-pointer text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                  >
                    {' '}
                    <span aria-hidden="true" className="select-none tracking-[0.14em] text-slate-400">
                      ({maskText(syn.pt)})
                    </span>
                  </button>
                ))}
            </span>
          ))}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          aria-label="Revelar sinônimos"
          title="Toque para revelar os sinônimos"
          className="cursor-pointer text-left text-sm leading-relaxed text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
        >
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[#0F4C81]">
            Sinônimos
          </span>
          <span aria-hidden="true" className="select-none tracking-[0.14em] text-slate-400">
            {maskText(maskedText)}
          </span>
        </button>
      )}
    </div>
  );
}

// ENR-R11: quando a entrada só tem sinônimos (sem enriquecimento), a linha
// aparece sozinha na mesma moldura da seção de enriquecimento
export function WordSynonyms({ synonyms }: { readonly synonyms: readonly WordSynonym[] }) {
  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-left">
      <SynonymsLine synonyms={synonyms} />
    </section>
  );
}

// ENR-R02/ENR-R03: definição em inglês antes das 3 frases, cada texto com botão TTS
// ENR-R05: definição começa mascarada e só é revelada por toque/clique explícito
// ENR-R06: tradução PT de cada frase mascarada até toque + link Google Translate
export function WordEnrichment({ enrichment, synonyms }: WordEnrichmentProps) {
  const [definitionRevealed, setDefinitionRevealed] = useState(false);
  const [revealedTranslations, setRevealedTranslations] = useState<ReadonlySet<number>>(
    new Set(),
  );
  const [maskedWordId, setMaskedWordId] = useState(enrichment.wordId);

  if (maskedWordId !== enrichment.wordId) {
    setMaskedWordId(enrichment.wordId);
    setDefinitionRevealed(false);
    setRevealedTranslations(new Set());
  }

  const toggleTranslation = (index: number) =>
    setRevealedTranslations((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-left">
      {synonyms && synonyms.length > 0 && (
        <SynonymsLine key={enrichment.wordId} synonyms={synonyms} />
      )}
      <div
        className={`flex items-start justify-between gap-3 ${
          synonyms && synonyms.length > 0
            ? 'mt-3 border-t border-slate-200/80 pt-3'
            : ''
        }`}
      >
        {definitionRevealed ? (
          <p className="text-sm leading-relaxed text-slate-800 [overflow-wrap:anywhere]">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[#0F4C81]">
              Definição
            </span>
            {enrichment.definition}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => setDefinitionRevealed(true)}
            aria-label="Revelar definição em inglês"
            title="Toque para revelar a definição"
            className="cursor-pointer text-left text-sm leading-relaxed text-slate-800 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
          >
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[#0F4C81]">
              Definição
            </span>
            <span aria-hidden="true" className="select-none tracking-[0.14em] text-slate-400">
              {maskText(enrichment.definition)}
            </span>
          </button>
        )}
        {definitionRevealed && (
          <SpeakButton
            text={enrichment.definition}
            label={`Ouvir definição: ${enrichment.definition}`}
          />
        )}
      </div>
      <ul className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-3">
        {enrichment.examples.map((example, index) => {
          const translation = enrichment.examplesPt?.[index];
          return (
            <li key={index} className="flex items-start justify-between gap-3">
              <span className="text-sm leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
                {example}
                {translation &&
                  (revealedTranslations.has(index) ? (
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {translation}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleTranslation(index)}
                      aria-label={`Revelar tradução da frase ${index + 1}`}
                      title="Toque para ver a tradução"
                      className="mt-0.5 block cursor-pointer text-left text-xs text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                    >
                      <span aria-hidden="true" className="select-none tracking-[0.14em] text-slate-400">
                        {maskText(translation)}
                      </span>
                    </button>
                  ))}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <SpeakButton
                  text={example}
                  label={`Ouvir frase ${index + 1}: ${example}`}
                />
                <a
                  href={`https://translate.google.com/?sl=en&tl=pt&text=${encodeURIComponent(example)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Traduzir frase ${index + 1} no Google Translate`}
                  title="Traduzir no Google Translate"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                >
                  <Languages className="h-4 w-4" />
                </a>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

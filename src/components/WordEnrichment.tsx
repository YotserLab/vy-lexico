import { Volume2 } from 'lucide-react';
import type { WordEnrichment as WordEnrichmentData } from '../domain/types';
import { speechService } from '../services/speechService';

interface WordEnrichmentProps {
  readonly enrichment: WordEnrichmentData;
}

function SpeakButton({ text, label }: { readonly text: string; readonly label: string }) {
  if (!speechService.isSupported) return null;
  return (
    <button
      type="button"
      onClick={() => speechService.speakEnglish(text)}
      aria-label={label}
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
    >
      <Volume2 className="h-4 w-4" />
    </button>
  );
}

// ENR-R02/ENR-R03: definição em inglês antes das 3 frases, cada texto com botão TTS
export function WordEnrichment({ enrichment }: WordEnrichmentProps) {
  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-left">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed text-slate-800 [overflow-wrap:anywhere]">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[#0F4C81]">
            Definição
          </span>
          {enrichment.definition}
        </p>
        <SpeakButton
          text={enrichment.definition}
          label={`Ouvir definição: ${enrichment.definition}`}
        />
      </div>
      <ul className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-3">
        {enrichment.examples.map((example, index) => (
          <li key={index} className="flex items-start justify-between gap-3">
            <span className="text-sm leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
              {example}
            </span>
            <SpeakButton text={example} label={`Ouvir frase ${index + 1}: ${example}`} />
          </li>
        ))}
      </ul>
    </section>
  );
}

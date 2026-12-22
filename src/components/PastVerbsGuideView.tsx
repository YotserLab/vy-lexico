import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  ClipboardCopy,
  Clock3,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageSquareText,
  Search,
  Volume2,
} from 'lucide-react';
import {
  AI_PROMPTS,
  ED_SOUND_RULES,
  FEATURED_EXAMPLES,
  IRREGULAR_VERBS,
  PRESENT_PERFECT_SIGNALS,
  REGULAR_VERB_GROUPS,
  SIMPLE_PAST_SIGNALS,
} from '../data/pastVerbsGuide';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function copyTextFallback(text: string): void {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  textarea.remove();
}

const QUICK_SECTIONS = [
  { href: '#como-usar', label: 'Como usar' },
  { href: '#pronuncia', label: 'Pronúncia' },
  { href: '#irregulares', label: 'Irregulares' },
  { href: '#regulares', label: 'Regulares' },
  { href: '#prompts', label: 'Prompts IA' },
  { href: '#rotina', label: 'Rotina' },
] as const;

export const PastVerbsGuideView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const { speak: speakWithLoading, isLoading: isSpeechLoading } = useSpeechPlayback();

  const totalRegularVerbs = useMemo(
    () => REGULAR_VERB_GROUPS.reduce((sum, group) => sum + group.verbs.length, 0),
    [],
  );

  const normalizedQuery = normalizeSearchText(searchQuery);

  const filteredIrregulars = useMemo(() => {
    if (!normalizedQuery) return IRREGULAR_VERBS;
    return IRREGULAR_VERBS.filter((verb) =>
      normalizeSearchText(
        `${verb.base} ${verb.past} ${verb.participle} ${verb.translation}`,
      ).includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const filteredRegularGroups = useMemo(() => {
    if (!normalizedQuery) return REGULAR_VERB_GROUPS;
    return REGULAR_VERB_GROUPS.map((group) => ({
      ...group,
      verbs: group.verbs.filter((verb) =>
        normalizeSearchText(`${verb.base} ${verb.past} ${verb.translation}`).includes(
          normalizedQuery,
        ),
      ),
    })).filter((group) => group.verbs.length > 0);
  }, [normalizedQuery]);

  const visibleRegularCount = filteredRegularGroups.reduce(
    (sum, group) => sum + group.verbs.length,
    0,
  );

  const copyPrompt = async (id: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        copyTextFallback(text);
      }
      setCopiedPromptId(id);
      window.setTimeout(() => setCopiedPromptId(null), 1600);
    } catch {
      copyTextFallback(text);
      setCopiedPromptId(id);
      window.setTimeout(() => setCopiedPromptId(null), 1600);
    }
  };

  return (
    <div className="bg-[#F8FAFC]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.25fr_0.75fr] lg:p-10">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0F4C81]">
                <BookOpenCheck className="h-4 w-4" />
                Guia completo de referência e prática
              </div>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                Verbos úteis no passado + prompts para IA
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg">
                Uma página para consultar formas, entender quando usar cada tempo verbal,
                treinar a pronúncia do <strong>-ed</strong> e copiar prompts prontos para
                praticar com IA — agora com exemplos de trabalho, tecnologia e entrevistas.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {QUICK_SECTIONS.map((section) => (
                  <a
                    key={section.href}
                    href={section.href}
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81]"
                  >
                    {section.label}
                  </a>
                ))}
              </div>
            </div>
            <div className="grid content-center gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="text-3xl font-semibold text-[#0F4C81]">{IRREGULAR_VERBS.length}</div>
                <div className="text-sm text-slate-600">verbos irregulares com tradução e padrão</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="text-3xl font-semibold text-[#0F4C81]">{totalRegularVerbs}</div>
                <div className="text-sm text-slate-600">verbos regulares por contexto de uso</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="text-3xl font-semibold text-[#0F4C81]">{AI_PROMPTS.length}</div>
                <div className="text-sm text-slate-600">prompts prontos para copiar e praticar</div>
              </div>
            </div>
          </div>
        </section>

        <section id="como-usar" className="mt-8 scroll-mt-24">
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-[#0F4C81]" />
            <h2 className="font-display text-2xl font-semibold text-slate-950">Como usar o passado corretamente</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-slate-950">1. Simple Past — ação concluída</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Use quando o tempo está fechado ou definido: <em>I fixed the bug yesterday.</em>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SIMPLE_PAST_SIGNALS.map((signal) => (
                  <span key={signal} className="rounded-full bg-blue-50 px-2 py-1 text-xs text-[#0F4C81]">{signal}</span>
                ))}
              </div>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-slate-950">2. Present Perfect — experiência ou conexão com agora</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Use sem tempo específico ou quando o resultado importa agora: <em>I have written documentation before.</em>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {PRESENT_PERFECT_SIGNALS.map((signal) => (
                  <span key={signal} className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700">{signal}</span>
                ))}
              </div>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-slate-950">3. Particípio — perfect e voz passiva</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                O particípio aparece depois de <strong>have/has/had</strong> e na voz passiva:
                <em> The bug was fixed.</em> / <em>I have built tools.</em>
              </p>
              <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                Depois de <strong>did</strong>, volte para a forma base: <strong>did you go</strong>, não <s>did you went</s>.
              </div>
            </article>
          </div>
        </section>

        <section id="pronuncia" className="mt-10 scroll-mt-24">
          <div className="mb-4 flex items-center gap-2">
            <Volume2 className="h-5 w-5 text-[#0F4C81]" />
            <h2 className="font-display text-2xl font-semibold text-slate-950">Os 3 sons do -ed</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {ED_SOUND_RULES.map((rule) => (
              <article key={rule.sound} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-xl font-semibold text-slate-950">{rule.sound}</h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{rule.title}</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600">{rule.rule}</p>
                <div className="mt-4 grid gap-2">
                  {rule.examples.map((example) => (
                    <button
                      key={example.word}
                      type="button"
                      onClick={() => speakWithLoading(`ed-${rule.sound}-${example.word}`, example.word, 0.9)}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left transition-colors hover:border-[#0F4C81] hover:bg-blue-50"
                      aria-label={`Ouvir ${example.word}`}
                      aria-busy={isSpeechLoading(`ed-${rule.sound}-${example.word}`)}
                    >
                      <span>
                        <span className="block font-medium text-slate-900">{example.word}</span>
                        <span className="text-xs text-slate-500">{example.hint}</span>
                      </span>
                      {isSpeechLoading(`ed-${rule.sound}-${example.word}`) ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#0F4C81]" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-[#0F4C81]" aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="sticky top-16 z-10 mt-10 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur-sm">
          <label className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
            <Search className="h-5 w-5 shrink-0 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar verbo em inglês ou tradução…"
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
          </label>
          <p className="mt-2 px-1 text-xs text-slate-500">
            Mostrando {filteredIrregulars.length} irregulares e {visibleRegularCount} regulares
          </p>
        </section>

        <section id="irregulares" className="mt-6 scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ListChecks className="h-5 w-5 text-[#0F4C81]" />
                <h2 className="font-display text-2xl font-semibold text-slate-950">Verbos irregulares essenciais</h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Padrões: <strong>1 forma</strong> (tudo igual), <strong>2 formas</strong> (passado = particípio ou base = particípio), <strong>3 formas</strong> (todas diferentes).
              </p>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="max-h-[620px] overflow-auto">
              <table className="responsive-table min-w-full divide-y divide-slate-200 text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Base</th>
                    <th className="px-4 py-3 font-semibold">Passado</th>
                    <th className="px-4 py-3 font-semibold">Particípio</th>
                    <th className="px-4 py-3 font-semibold">Tradução</th>
                    <th className="px-4 py-3 font-semibold">Padrão</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIrregulars.map((verb) => (
                    <tr key={verb.base} className="hover:bg-slate-50">
                      <td data-label="Base" className="px-4 py-3 font-semibold text-slate-950">{verb.base}</td>
                      <td data-label="Passado" className="px-4 py-3 text-[#0F4C81]">{verb.past}</td>
                      <td data-label="Particípio" className="px-4 py-3 text-slate-700">{verb.participle}</td>
                      <td data-label="Tradução" className="px-4 py-3 text-slate-600">
                        {verb.translation}
                        {verb.note && <span className="block text-xs text-amber-700">{verb.note}</span>}
                      </td>
                      <td data-label="Padrão" className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">{verb.pattern}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-4 flex items-center gap-2">
            <MessageSquareText className="h-5 w-5 text-[#0F4C81]" />
            <h2 className="font-display text-2xl font-semibold text-slate-950">Exemplos em frases reais</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {FEATURED_EXAMPLES.map((example) => (
              <article key={example.verb} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-950">{example.forms}</h3>
                    <p className="mt-2 text-sm font-medium leading-6 text-slate-900">{example.english}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{example.portuguese}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakWithLoading(`example-${example.verb}`, example.english, 0.9)}
                    aria-label={`Ouvir exemplo com ${example.verb}`}
                    aria-busy={isSpeechLoading(`example-${example.verb}`)}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81]"
                  >
                    {isSpeechLoading(`example-${example.verb}`) ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <p className="mt-3 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-[#0F4C81]">{example.note}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="regulares" className="mt-10 scroll-mt-24">
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-[#0F4C81]" />
              <h2 className="font-display text-2xl font-semibold text-slate-950">Verbos regulares por contexto</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Todos formam passado e particípio com <strong>-ed</strong>; a diferença importante é a pronúncia final.
            </p>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {filteredRegularGroups.map((group) => (
              <article key={group.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 bg-slate-50 p-4">
                  <h3 className="font-semibold text-slate-950">{group.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{group.description}</p>
                </div>
                <div className="max-h-[520px] overflow-auto p-3">
                  <div className="grid gap-2">
                    {group.verbs.map((verb) => (
                      <div key={`${group.id}-${verb.base}`} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-xl border border-slate-100 px-3 py-2">
                        <div>
                          <div className="text-sm font-medium text-slate-950">
                            {verb.base} <span className="text-slate-400">→</span> <span className="text-[#0F4C81]">{verb.past}</span>
                          </div>
                          <div className="text-xs text-slate-500">{verb.translation}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakWithLoading(`regular-${group.id}-${verb.base}`, verb.past, 0.9)}
                          aria-label={`Ouvir ${verb.past}`}
                          aria-busy={isSpeechLoading(`regular-${group.id}-${verb.base}`)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-blue-50 hover:text-[#0F4C81]"
                        >
                          {isSpeechLoading(`regular-${group.id}-${verb.base}`) ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-display text-xl font-semibold text-amber-950">Erros comuns para evitar</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl bg-white/70 p-4 text-sm leading-6 text-amber-950">
              <strong>did + forma base:</strong> diga <em>Did you go?</em>, não <s>Did you went?</s>
            </div>
            <div className="rounded-xl bg-white/70 p-4 text-sm leading-6 text-amber-950">
              <strong>read no passado:</strong> escreve igual, mas soa /rɛd/ — <em>I read the docs yesterday.</em>
            </div>
            <div className="rounded-xl bg-white/70 p-4 text-sm leading-6 text-amber-950">
              <strong>-ed sem vogal extra:</strong> <em>worked</em> não é “uôr-quêd”; use /t/ seco.
            </div>
            <div className="rounded-xl bg-white/70 p-4 text-sm leading-6 text-amber-950">
              <strong>tempo definido:</strong> com yesterday/last week, prefira Simple Past, não Present Perfect.
            </div>
          </div>
        </section>

        <section id="prompts" className="mt-10 scroll-mt-24">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardCopy className="h-5 w-5 text-[#0F4C81]" />
            <h2 className="font-display text-2xl font-semibold text-slate-950">Prompts prontos para IA</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {AI_PROMPTS.map((prompt) => (
              <article key={prompt.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-950">{prompt.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{prompt.goal}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyPrompt(prompt.id, prompt.text)}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#0F4C81] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B3B66]"
                    aria-label={`Copiar prompt ${prompt.title}`}
                  >
                    {copiedPromptId === prompt.id ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
                    {copiedPromptId === prompt.id ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <pre className="mt-4 flex-1 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-700">{prompt.text}</pre>
              </article>
            ))}
          </div>
        </section>

        <section id="rotina" className="mt-10 scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2">
            <Clock3 className="h-5 w-5 text-[#0F4C81]" />
            <h2 className="font-display text-2xl font-semibold text-slate-950">Rotina de 15 minutos para fixar</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-sm font-semibold text-[#0F4C81]">1–4 min</div>
              <p className="mt-1 text-sm leading-6 text-slate-600">Escolha 5 irregulares e leia base → passado → particípio em voz alta.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-sm font-semibold text-[#0F4C81]">5–8 min</div>
              <p className="mt-1 text-sm leading-6 text-slate-600">Ouça e repita 2 exemplos de cada som do -ed: /t/, /d/ e /ɪd/.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-sm font-semibold text-[#0F4C81]">9–12 min</div>
              <p className="mt-1 text-sm leading-6 text-slate-600">Use um prompt de quiz ou conversação e responda sem olhar a tabela.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-sm font-semibold text-[#0F4C81]">13–15 min</div>
              <p className="mt-1 text-sm leading-6 text-slate-600">Escreva 3 frases verdadeiras sobre seu dia ou trabalho e revise os verbos.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

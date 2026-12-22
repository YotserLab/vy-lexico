import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Check,
  ClipboardCopy,
  Eye,
  Loader2,
  MessageSquareText,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  countThemeItems,
  getStudyTheme,
  getThemeItemImagePath,
  getThemeMainImagePath,
  getThemeSpriteImagePath,
  STUDY_THEMES,
  StudyTheme,
  ThemeItem,
} from '../data/studyThemes';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';
import { speechService } from '../services/speechService';

interface ThemesViewProps {
  readonly activeThemeId: string | null;
  readonly onOpenTheme: (themeId: string | null) => void;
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

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  copyTextFallback(text);
}

function CopyButton({
  id,
  text,
  label,
  copiedId,
  onCopy,
}: {
  readonly id: string;
  readonly text: string;
  readonly label: string;
  readonly copiedId: string | null;
  readonly onCopy: (id: string, text: string) => void;
}) {
  const copied = copiedId === id;
  return (
    <button
      type="button"
      onClick={() => onCopy(id, text)}
      className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
    >
      {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <ClipboardCopy className="h-4 w-4" />}
      {copied ? 'Copiado' : label}
    </button>
  );
}

// THM-R05: o spinner permanece até speechService resolver no início da reprodução.
function ThemeSpeakButton({ text, label }: { readonly text: string; readonly label: string }) {
  const { speak, isLoading } = useSpeechPlayback();
  const loading = isLoading('speak');
  if (!speechService.isSupported) return null;

  return (
    <button
      type="button"
      onClick={() => speak('speak', text, 0.92)}
      aria-label={label}
      aria-busy={loading}
      title={label}
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

// THM-R04/THM-R09/THM-R10: visual individual real, com emoji acessível como fallback.
function ThemeItemCard({ themeId, item }: { readonly themeId: string; readonly item: ThemeItem }) {
  const [revealed, setRevealed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="flex h-32 items-center justify-center border-b border-slate-100 bg-white">
        {imageFailed ? (
          <span role="img" aria-label={`Visual de ${item.en}`} className="text-6xl">
            {item.emoji}
          </span>
        ) : (
          <img
            src={getThemeItemImagePath(themeId, item.en)}
            alt={`Ilustração de ${item.en}`}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-contain p-3"
          />
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="font-display text-lg font-semibold text-slate-950 [overflow-wrap:anywhere]">
              {item.en}
            </h4>
            {item.note && <p className="mt-1 text-xs text-slate-500">{item.note}</p>}
          </div>
          <ThemeSpeakButton text={item.en} label={`Ouvir ${item.en}`} />
        </div>
        {revealed ? (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
            {item.pt}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            aria-label={`Revelar tradução de ${item.en}`}
            className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Mostrar tradução
          </button>
        )}
      </div>
    </article>
  );
}

function ThemeHub({ onOpenTheme }: { readonly onOpenTheme: (themeId: string) => void }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:p-10">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0F4C81]">
              <BookOpenCheck className="h-4 w-4" />
              Estudo por temas
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
              Vocabulário visual por situações da vida real
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg">
              Escolha um tema, ouça cada termo, revele traduções sob demanda e pratique
              com frases de exemplo em contexto.
            </p>
          </div>
          <div className="grid content-center gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-3xl font-semibold text-[#0F4C81]">{STUDY_THEMES.length}</div>
              <div className="text-sm text-slate-600">temas com subpáginas próprias</div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-3xl font-semibold text-[#0F4C81]">
                {STUDY_THEMES.reduce((sum, theme) => sum + countThemeItems(theme), 0)}
              </div>
              <div className="text-sm text-slate-600">termos EN-PT com visual e áudio</div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-3xl font-semibold text-[#0F4C81]">
                {STUDY_THEMES.reduce((sum, theme) => sum + theme.examples.length, 0)}
              </div>
              <div className="text-sm text-slate-600">frases de exemplo com áudio</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STUDY_THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            onClick={() => onOpenTheme(theme.id)}
            className="group cursor-pointer overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
          >
            <div className="relative h-36 overflow-hidden bg-white">
              <img
                src={getThemeMainImagePath(theme.id)}
                alt={`Ilustração do tema ${theme.title}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center transition-transform group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white/75 via-white/10 to-transparent" />
              <span
                role="img"
                aria-label={`Visual do tema ${theme.title}`}
                className={`absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.gradientClass} text-2xl text-white shadow-lg`}
              >
                {theme.emoji}
              </span>
            </div>
            <div className="p-5">
              <h2 className="font-display text-xl font-semibold text-slate-950">{theme.title}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{theme.subtitle}</p>
              <div className="mt-4 flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{countThemeItems(theme)} termos</span>
                <span className="text-[#0F4C81]">Abrir tema →</span>
              </div>
            </div>
          </button>
        ))}
      </section>
    </div>
  );
}

function ThemeDetail({
  theme,
  onBack,
}: {
  readonly theme: StudyTheme;
  readonly onBack: () => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    void copyText(text)
      .catch(() => copyTextFallback(text))
      .then(() => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId(null), 1600);
      });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
      >
        <ArrowLeft className="h-4 w-4" />
        Todos os temas
      </button>

      <section className={`overflow-hidden rounded-3xl bg-gradient-to-br ${theme.gradientClass} text-white shadow-sm`}>
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:p-10">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-4 w-4" />
              Subpágina temática
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl">{theme.title}</h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-white/85 sm:text-lg">{theme.subtitle}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-full bg-white/15 px-3 py-1.5">{countThemeItems(theme)} termos</span>
              <span className="rounded-full bg-white/15 px-3 py-1.5">{theme.sections.length} seções</span>
              <span className="rounded-full bg-white/15 px-3 py-1.5">{theme.examples.length} exemplos</span>
            </div>
          </div>
          <div className="flex items-center justify-center lg:pr-8">
            <span
              role="img"
              aria-label={`Visual grande do tema ${theme.title}`}
              className="flex h-28 w-28 items-center justify-center rounded-3xl bg-white/15 text-7xl drop-shadow-lg"
            >
              {theme.emoji}
            </span>
          </div>
        </div>
        <div className="mx-6 mb-6 overflow-hidden rounded-2xl bg-white p-2 shadow-lg sm:mx-8 sm:mb-8 lg:mx-10 lg:mb-10">
          <img
            src={getThemeMainImagePath(theme.id)}
            alt={`Ilustração principal do tema ${theme.title}`}
            decoding="async"
            className="w-full object-contain"
          />
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-950">Guia visual completo</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Deslize horizontalmente para ver o sprite inteiro gerado para este tema.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {countThemeItems(theme)} ilustrações
          </span>
        </div>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-100 bg-white">
          <img
            src={getThemeSpriteImagePath(theme.id)}
            alt={`Sprite completo do tema ${theme.title}`}
            loading="lazy"
            decoding="async"
            className="h-44 w-auto max-w-none object-contain sm:h-52"
          />
        </div>
      </section>

      {/* THM-R07: prompts de geração de imagem ficam fora da UI, documentados em tools/themes/PROMPTS_SPRITES_TEMAS.md. */}
      {theme.sections.map((themeSection) => (
        <section key={themeSection.id} className="mt-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-950">{themeSection.title}</h2>
              <p className="mt-1 text-sm text-slate-600">Toque em “Mostrar tradução” apenas quando quiser conferir.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              {themeSection.items.length} termos
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {themeSection.items.map((entry) => (
              <ThemeItemCard key={`${themeSection.id}-${entry.en}`} themeId={theme.id} item={entry} />
            ))}
          </div>
        </section>
      ))}

      {/* THM-R06: exemplos EN-PT com áudio e prompt de prática copiável */}
      <section className="mt-10 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-[#0F4C81]" />
          <h2 className="font-display text-2xl font-semibold text-slate-950">Frases de exemplo</h2>
        </div>
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {theme.examples.map((entry, index) => (
            <article key={entry.en} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold leading-6 text-slate-900">{entry.en}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{entry.pt}</p>
                </div>
                <ThemeSpeakButton text={entry.en} label={`Ouvir exemplo ${index + 1} de ${theme.title}`} />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-[#0F4C81]/20 bg-blue-50/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-950">Prompt de prática com IA</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">{theme.practicePrompt}</p>
          </div>
          <CopyButton
            id={`${theme.id}-practice`}
            text={theme.practicePrompt}
            label="Copiar prompt de prática"
            copiedId={copiedId}
            onCopy={handleCopy}
          />
        </div>
      </section>
    </div>
  );
}

export const ThemesView: React.FC<ThemesViewProps> = ({ activeThemeId, onOpenTheme }) => {
  if (!activeThemeId) {
    return <ThemeHub onOpenTheme={onOpenTheme} />;
  }

  const theme = getStudyTheme(activeThemeId);
  if (!theme) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8">
          <h1 className="font-display text-3xl font-semibold text-slate-950">Tema não encontrado</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            A subpágina <strong>/temas/{activeThemeId}</strong> não existe nesta versão.
          </p>
          <button
            type="button"
            onClick={() => onOpenTheme(null)}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0B3B66]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao hub de temas
          </button>
        </div>
      </div>
    );
  }

  return <ThemeDetail theme={theme} onBack={() => onOpenTheme(null)} />;
};

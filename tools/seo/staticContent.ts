import { STUDY_THEMES } from '../../src/data/studyThemes';
import type { DictionaryEntry } from '../../src/domain/types';
import {
  entriesForLetter,
  lettersForLevel,
} from '../../src/data/dictionaryIndex';
import {
  ED_SOUND_RULES,
  FEATURED_EXAMPLES,
  IRREGULAR_VERBS,
  PRESENT_PERFECT_SIGNALS,
  REGULAR_VERB_GROUPS,
  SIMPLE_PAST_SIGNALS,
} from '../../src/data/pastVerbsGuide';
import type { SeoRoute } from '../../src/data/seoRoutes';
import {
  DICTIONARY_LEVEL_SLUGS,
  levelSlugFor,
  NON_ALPHA_LETTER,
} from '../../src/data/seoRoutes';

/**
 * Conteúdo editorial estático das rotas públicas — SEO-R01/R02/R10.
 *
 * Gera o markup de fallback injetado nos HTMLs pré-renderizados: legível sem
 * JavaScript e com links reais (<a href>) para que crawler e visitante naveguem
 * mesmo quando a versão interativa mascara revelações por toque.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STYLE = {
  page: 'max-width:64rem;margin:0 auto;padding:2.5rem 1rem;font-family:system-ui,-apple-system,sans-serif;color:#0F172A',
  kicker:
    'font-size:.75rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#0F4C81',
  h1: 'font-size:2rem;line-height:1.2;margin:.75rem 0 0;color:#020617',
  lead: 'margin-top:1rem;line-height:1.7;color:#475569;font-size:1rem',
  h2: 'font-size:1.125rem;font-weight:600;color:#1E293B;margin:2rem 0 .75rem',
  cardGrid:
    'display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:1rem;margin-top:2rem',
  card: 'display:block;border:1px solid #E2E8F0;border-radius:1rem;padding:1.25rem;background:#fff;text-decoration:none;color:inherit',
  cardTitle: 'display:block;font-size:.9rem;font-weight:600;color:#0F172A',
  cardDesc: 'display:block;margin-top:.35rem;font-size:.78rem;line-height:1.5;color:#64748B',
  list: 'list-style:none;margin:.75rem 0 0;padding:0;border:1px solid #E2E8F0;border-radius:.75rem;background:#fff',
  row: 'display:flex;justify-content:space-between;gap:.75rem;padding:.55rem .9rem;border-top:1px solid #F1F5F9;text-decoration:none;color:inherit',
  rowFirst: 'display:flex;justify-content:space-between;gap:.75rem;padding:.55rem .9rem;text-decoration:none;color:inherit',
  en: 'font-size:.875rem;font-weight:500;color:#0F172A',
  pt: 'font-size:.75rem;color:#64748B;text-align:right',
  chips: 'display:flex;flex-wrap:wrap;gap:.4rem;margin-top:1.25rem',
  chip: 'display:inline-flex;align-items:center;justify-content:center;min-width:2rem;height:2rem;padding:0 .5rem;border:1px solid #E2E8F0;border-radius:.5rem;font-size:.75rem;font-weight:600;color:#475569;text-decoration:none',
  table:
    'width:100%;border-collapse:collapse;margin-top:.75rem;background:#fff;border:1px solid #E2E8F0;border-radius:.75rem',
  th: 'text-align:left;font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:#64748B;padding:.6rem .9rem;border-bottom:1px solid #E2E8F0',
  td: 'font-size:.85rem;color:#334155;padding:.55rem .9rem;border-top:1px solid #F1F5F9',
  note: 'margin-top:1.5rem;font-size:.8rem;color:#64748B',
} as const;

function navHeader(): string {
  return `<nav style="display:flex;flex-wrap:wrap;gap:1rem;font-size:.8rem;margin-bottom:2rem">
<a href="/" style="color:#0F4C81;text-decoration:none;font-weight:600">VY Lexico</a>
<a href="/estudar" style="color:#475569;text-decoration:none">Estudar</a>
<a href="/dicionario" style="color:#475569;text-decoration:none">Dicionário</a>
<a href="/temas" style="color:#475569;text-decoration:none">Temas</a>
<a href="/verbos-passado" style="color:#475569;text-decoration:none">Verbos no passado</a>
</nav>`;
}

function entryList(
  entries: readonly { en: string; pt: string }[],
): string {
  return `<ul style="${STYLE.list}">${entries
    .map(
      (entry, index) => `<li><a style="${
        index === 0 ? STYLE.rowFirst : STYLE.row
      }" href="/dicionario?busca=${encodeURIComponent(
        entry.en,
      )}"><span style="${STYLE.en}">${escapeHtml(entry.en)}</span><span style="${
        STYLE.pt
      }">${escapeHtml(entry.pt)}</span></a></li>`,
    )
    .join('')}</ul>`;
}

function letterChips(letters: readonly string[], active?: string): string {
  return `<nav aria-label="Índice por letra" style="${STYLE.chips}">${letters
    .map(
      (letter) =>
        `<a style="${STYLE.chip}${
          letter === active
            ? ';background:#0F4C81;color:#fff;border-color:#0F4C81'
            : ''
        }" href="/dicionario/indice/${letter}">${
          letter === NON_ALPHA_LETTER ? '0–9' : letter.toUpperCase()
        }</a>`,
    )
    .join('')}</nav>`;
}

function levelChips(activeSlug?: string): string {
  return `<nav aria-label="Níveis" style="${STYLE.chips}">${DICTIONARY_LEVEL_SLUGS.map(
    ({ slug, label }) =>
      `<a style="${STYLE.chip}${
        slug === activeSlug
          ? ';background:#0F4C81;color:#fff;border-color:#0F4C81'
          : ''
      }" href="/dicionario/${slug}">${label}</a>`,
  ).join('')}<a style="${STYLE.chip}" href="/dicionario">Busca completa</a></nav>`;
}

function homeContent(totalWords: number): string {
  return `${navHeader()}
<p style="${STYLE.kicker}">Dicionário e memória EN–PT</p>
<h1 style="${STYLE.h1}">Inglês que fica na memória</h1>
<p style="${STYLE.lead}">O VY Lexico combina um dicionário inglês-português com ${totalWords.toLocaleString(
    'pt-BR',
  )} palavras em 3 níveis e um estudo diário de poucos minutos com repetição espaçada — novas palavras na primeira semana, revisão mensal para fixar. Funciona offline no navegador.</p>
<div style="${STYLE.cardGrid}">
  <a style="${STYLE.card}" href="/estudar"><span style="${STYLE.cardTitle}">Estudar agora</span><span style="${STYLE.cardDesc}">Sessão diária com repetição espaçada semanal e revisão mensal.</span></a>
  <a style="${STYLE.card}" href="/dicionario"><span style="${STYLE.cardTitle}">Dicionário EN–PT</span><span style="${STYLE.cardDesc}">${totalWords.toLocaleString(
    'pt-BR',
  )} palavras em 3 níveis, com pronúncia e exemplos.</span></a>
  <a style="${STYLE.card}" href="/temas"><span style="${STYLE.cardTitle}">Temas de vocabulário</span><span style="${STYLE.cardDesc}">Listas temáticas para situações do dia a dia.</span></a>
  <a style="${STYLE.card}" href="/verbos-passado"><span style="${STYLE.cardTitle}">Verbos no passado</span><span style="${STYLE.cardDesc}">Guia de regulares e irregulares com exemplos EN–PT.</span></a>
</div>`;
}

function themesHubContent(): string {
  return `${navHeader()}
<h1 style="${STYLE.h1}">Temas de vocabulário</h1>
<p style="${STYLE.lead}">Listas temáticas de inglês-português para situações do dia a dia: cada tema agrupa palavras, expressões e exemplos prontos para memorizar.</p>
<div style="${STYLE.cardGrid}">${STUDY_THEMES.map(
    (theme) =>
      `<a style="${STYLE.card}" href="/temas/${theme.id}"><span style="${
        STYLE.cardTitle
      }">${theme.emoji} ${escapeHtml(theme.title)}</span><span style="${
        STYLE.cardDesc
      }">${escapeHtml(theme.subtitle)}</span></a>`,
  ).join('')}</div>`;
}

function themeContent(themeId: string): string {
  const theme = STUDY_THEMES.find((item) => item.id === themeId);
  if (!theme) {
    return `${navHeader()}<h1 style="${STYLE.h1}">Tema não encontrado</h1><p style="${STYLE.lead}">Esta subpágina de tema não existe. <a href="/temas" style="color:#0F4C81">Ver todos os temas</a>.</p>`;
  }
  const sections = theme.sections
    .map(
      (section) => `<h2 style="${STYLE.h2}">${escapeHtml(section.title)}</h2>
${entryList(section.items.map((item) => ({ en: item.en, pt: item.pt })))}`,
    )
    .join('');
  return `${navHeader()}
<p style="${STYLE.kicker}"><a href="/temas" style="color:#0F4C81;text-decoration:none">Temas</a></p>
<h1 style="${STYLE.h1}">${theme.emoji} ${escapeHtml(theme.title)}</h1>
<p style="${STYLE.lead}">${escapeHtml(theme.subtitle)}</p>
${sections}`;
}

function dictionaryHubContent(letters: readonly string[]): string {
  return `${navHeader()}
<h1 style="${STYLE.h1}">Dicionário EN–PT</h1>
<p style="${STYLE.lead}">Palavras em inglês-português por nível de dificuldade. Navegue pelo índice alfabético, abra uma página de nível ou use a busca completa em <a href="/dicionario" style="color:#0F4C81">/dicionario</a>.</p>
${levelChips()}
${letterChips(letters)}`;
}

function pastVerbsContent(): string {
  const irregularRows = IRREGULAR_VERBS.map(
    (verb) =>
      `<tr><td style="${STYLE.td}">${escapeHtml(verb.base)}</td><td style="${
        STYLE.td
      }">${escapeHtml(verb.past)}</td><td style="${STYLE.td}">${escapeHtml(
        verb.participle,
      )}</td><td style="${STYLE.td}">${escapeHtml(verb.translation)}</td></tr>`,
  ).join('');
  const regular = REGULAR_VERB_GROUPS.map(
    (group) =>
      `<h2 style="${STYLE.h2}">${escapeHtml(group.title)}</h2><p style="${STYLE.note};margin-top:0">${escapeHtml(
        group.description,
      )}</p>${entryList(
        group.verbs.map((verb) => ({
          en: `${verb.base} → ${verb.past}`,
          pt: verb.translation,
        })),
      )}`,
  ).join('');
  const examples = FEATURED_EXAMPLES.map(
    (example) =>
      `<li style="padding:.4rem 0;border-top:1px solid #F1F5F9"><strong>${escapeHtml(
        example.english,
      )}</strong><br><span style="color:#64748B;font-size:.85rem">${escapeHtml(
        example.portuguese,
      )}</span></li>`,
  ).join('');
  const sounds = ED_SOUND_RULES.map(
    (rule) =>
      `<h2 style="${STYLE.h2}">${escapeHtml(rule.title)}</h2><p style="${
        STYLE.note
      };margin-top:0">${escapeHtml(rule.rule)}</p><p style="${
        STYLE.note
      };margin-top:.5rem">${rule.examples
        .map(
          (ex) =>
            `<strong>${escapeHtml(ex.word)}</strong> — ${escapeHtml(ex.hint)}`,
        )
        .join(' · ')}</p>`,
  ).join('');
  return `${navHeader()}
<h1 style="${STYLE.h1}">Verbos no passado em inglês</h1>
<p style="${STYLE.lead}">Guia completo do passado em inglês: verbos regulares com <em>-ed</em>, os irregulares mais usados, marcadores de tempo e a pronúncia de <em>-ed</em>.</p>
<h2 style="${STYLE.h2}">Verbos irregulares mais usados</h2>
<table style="${STYLE.table}"><thead><tr><th style="${STYLE.th}">Base</th><th style="${STYLE.th}">Passado</th><th style="${STYLE.th}">Particípio</th><th style="${STYLE.th}">Tradução</th></tr></thead><tbody>${irregularRows}</tbody></table>
<h2 style="${STYLE.h2}">Verbos regulares (-ed)</h2>
${regular}
<h2 style="${STYLE.h2}">Exemplos em destaque</h2>
<ul style="list-style:none;padding:0;margin:.75rem 0 0">${examples}</ul>
<h2 style="${STYLE.h2}">Pronúncia de -ed</h2>
${sounds}
<h2 style="${STYLE.h2}">Marcadores de tempo</h2>
<p style="${STYLE.note};margin-top:0"><strong>Simple past:</strong> ${SIMPLE_PAST_SIGNALS.map(
    escapeHtml,
  ).join(', ')}.<br><strong>Present perfect:</strong> ${PRESENT_PERFECT_SIGNALS.map(
    escapeHtml,
  ).join(', ')}.</p>`;
}

// SEO-R03: página de nível lista as entradas agrupadas por letra com link para o índice
function dictionaryLevelBody(
  slug: string,
  entries: readonly DictionaryEntry[],
): string {
  const info = levelSlugFor(slug);
  if (!info) return '';
  const groups = lettersForLevel(
    entries.filter((entry) => entry.level === info.level),
  );
  return groups
    .map(
      (group) => `<h2 style="${STYLE.h2}">${
        group.letter === NON_ALPHA_LETTER ? '0–9' : group.letter.toUpperCase()
      } <a href="/dicionario/indice/${group.letter}" style="font-size:.72rem;font-weight:500;color:#0F4C81;text-decoration:none">ver índice da letra</a></h2>${entryList(
        group.entries.map((entry) => ({ en: entry.en, pt: entry.pt })),
      )}`,
    )
    .join('');
}

// SEO-R04: página de índice por letra lista as entradas agrupadas por nível
function dictionaryLetterBody(
  letter: string,
  entries: readonly DictionaryEntry[],
): string {
  const groups = entriesForLetter(entries, letter);
  if (groups.length === 0) {
    return `<p style="${STYLE.note}">Nenhuma entrada nesta letra. <a href="/dicionario" style="color:#0F4C81">Voltar ao dicionário</a>.</p>`;
  }
  return groups
    .map(
      (group) =>
        `<h2 style="${STYLE.h2}">${escapeHtml(group.levelLabel)} — ${
          group.entries.length
        } palavras</h2>${entryList(
          group.entries.map((entry) => ({ en: entry.en, pt: entry.pt })),
        )}`,
    )
    .join('');
}

export interface StaticContentContext {
  readonly totalWords: number;
  readonly indexLetters: readonly string[];
  readonly dictionaryEntries?: readonly DictionaryEntry[];
}

function legalContent(title: string, sections: readonly [string, string][]): string {
  return `${navHeader()}<h1 style="${STYLE.h1}">${escapeHtml(title)}</h1>${sections
    .map(
      ([h2, body]) =>
        `<details style="border-bottom:1px solid #F1F5F9;padding:1rem 0"><summary style="cursor:pointer;font-size:1.125rem;font-weight:600;color:#1E293B">${escapeHtml(h2)}</summary><p style="${STYLE.lead}">${escapeHtml(body)}</p></details>`,
    )
    .join('')}`;
}

// SEO-R01/SEO-R10: corpo legível sem JS por tipo de rota pública
export function fallbackContentFor(
  route: SeoRoute,
  context: StaticContentContext,
): string {
  switch (route.kind) {
    case 'home':
      return homeContent(context.totalWords);
    case 'themes':
      return themesHubContent();
    case 'theme': {
      const themeId = route.path.split('/').pop() ?? '';
      return themeContent(themeId);
    }
    case 'past-verbs':
      return pastVerbsContent();
    case 'privacy':
      return legalContent('Política de Privacidade', [
        ['O que o app guarda', 'Seu progresso de estudo fica salvo apenas no seu dispositivo, em banco local (SQLite WebAssembly + IndexedDB). Nada disso é enviado a servidores nossos.'],
        ['Login com Google (opcional)', 'O login serve para liberar a voz neural de pronúncia. Recebemos e-mail e nome apenas para criar um cookie de sessão válido por até 30 dias.'],
        ['Sincronização com Google Drive (opcional)', 'Se ativada, o app grava uma cópia do progresso num arquivo oculto na pasta de dados de aplicativo do seu próprio Google Drive (escopo drive.appdata), sem acesso aos seus arquivos.'],
        ['Pronúncia (TTS)', 'O texto das palavras é enviado à API de voz da Microsoft Edge por uma função do site; os áudios ficam em cache no seu dispositivo.'],
        ['O que o app não faz', 'Sem analytics, rastreadores, cookies de terceiros ou publicidade. Nenhum dado é vendido ou compartilhado.'],
        ['Retenção e exclusão', 'Apague o progresso em Ajustes → Apagar todo o progresso ou limpando os dados do site. O arquivo do Drive pode ser removido na sua conta Google.'],
        ['Contato', 'veritasyotser@gmail.com'],
      ]);
    case 'terms':
      return legalContent('Termos de Uso', [
        ['O serviço', 'App gratuito de estudo de vocabulário inglês-português, oferecido como está, sem garantias.'],
        ['Uso permitido', 'Uso pessoal e não comercial. O login Google é opcional e libera recursos específicos.'],
        ['Conteúdo', 'Dicionário, temas e exemplos são curadoria editorial própria para fins educacionais, podendo conter imprecisões.'],
        ['Serviços de terceiros', 'O app depende de Google (login/Drive) e Microsoft (voz neural), regidos pelos próprios termos.'],
        ['Mudanças e contato', 'Os termos podem ser atualizados; a versão vigente fica nesta página. Contato: veritasyotser@gmail.com.'],
      ]);
    case 'dictionary':
      return dictionaryHubContent(context.indexLetters);
    case 'dictionary-level': {
      const slug = route.path.split('/').pop() ?? '';
      return `${navHeader()}<h1 style="${STYLE.h1}">${escapeHtml(
        route.title.replace(/ — VY Lexico$/, ''),
      )}</h1>${levelChips(slug)}${dictionaryLevelBody(
        slug,
        context.dictionaryEntries ?? [],
      )}`;
    }
    case 'dictionary-letter': {
      const letter = route.path.split('/').pop() ?? '';
      return `${navHeader()}<h1 style="${STYLE.h1}">${escapeHtml(
        route.title.replace(/ — VY Lexico$/, ''),
      )}</h1>${levelChips()}${letterChips(
        context.indexLetters,
        letter,
      )}${dictionaryLetterBody(letter, context.dictionaryEntries ?? [])}`;
    }
  }
}

// SEO-R10: wrapper injetado no shell — o React remove #seo-fallback ao montar
export function wrapFallback(innerHtml: string): string {
  return `<div id="seo-fallback" style="${STYLE.page}">${innerHtml}</div>`;
}

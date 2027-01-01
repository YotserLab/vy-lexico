import assert from 'node:assert/strict';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, test, vi } from 'vitest';
import { createElement } from 'react';
import { speechService } from '../services/speechService';
import { groupThemesByGroup, ThemeItemCard, ThemesView } from './ThemesView';
import { TopBar } from './TopBar';
import { STUDY_THEMES, StudyTheme } from '../data/studyThemes';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderThemes(activeThemeId: string | null, onOpenTheme = vi.fn()) {
  const view = render(
    createElement(ThemesView, { activeThemeId, onOpenTheme }),
  );
  return { view, onOpenTheme };
}

test('THM-R01/THM-R08: hub lista temas essenciais e card abre subpágina', () => {
  const { view, onOpenTheme } = renderThemes(null);
  const text = view.container.textContent ?? '';
  for (const title of [
    'Corpo humano externo',
    'Corpo humano interno',
    'Cores',
    'Casa',
    'Animais mais comuns',
    'Transportes',
    'Profissões',
    'Frutas',
    'Verduras e legumes',
    'Comidas',
    'Bebidas',
  ]) {
    assert.ok(text.includes(title), `card ausente: ${title}`);
  }

  const colorsTitle = view.getByText('Cores');
  const colorsCard = colorsTitle.closest('button');
  assert.ok(colorsCard, 'card de cores é clicável');
  fireEvent.click(colorsCard);
  assert.equal(onOpenTheme.mock.calls[0]?.[0], 'cores');
});

test('THM-R02: slug inexistente mostra estado de não encontrado com retorno ao hub', () => {
  const { view, onOpenTheme } = renderThemes('inexistente');
  assert.ok((view.container.textContent ?? '').includes('Tema não encontrado'));
  fireEvent.click(view.getByRole('button', { name: /Voltar ao hub de temas/ }));
  assert.equal(onOpenTheme.mock.calls[0]?.[0], null);
});

test('THM-R03/THM-R04: itens ficam agrupados e tradução só aparece após toque individual', () => {
  const { view } = renderThemes('frutas');
  assert.ok(view.getByText('Comuns'), 'seção comuns renderiza');
  assert.ok(view.getByText('Cítricas e tropicais'), 'seção cítricas renderiza');

  const appleCard = view.getByText('apple').closest('article');
  const orangeCard = view.getByText('orange').closest('article');
  assert.ok(appleCard, 'card apple encontrado');
  assert.ok(orangeCard, 'card orange encontrado');
  assert.equal(within(appleCard).queryByText('maçã'), null, 'tradução de apple começa oculta');
  assert.equal(within(orangeCard).queryByText('laranja'), null, 'tradução de orange começa oculta');

  fireEvent.click(within(appleCard).getByLabelText('Revelar tradução de apple'));
  assert.ok(within(appleCard).getByText('maçã'), 'tradução de apple revelada');
  assert.equal(within(orangeCard).queryByText('laranja'), null, 'tradução de outro item continua oculta');
});

test('THM-R05: botão de áudio mostra spinner até a reprodução começar', async () => {
  Object.defineProperty(window, 'speechSynthesis', {
    value: {},
    configurable: true,
  });
  let resolveSpeak: () => void = () => {};
  const speakPromise = new Promise<void>((resolve) => {
    resolveSpeak = resolve;
  });
  vi.spyOn(speechService, 'speakEnglish').mockImplementation(() => speakPromise);
  const { view } = renderThemes('frutas');

  const button = view.getByLabelText('Ouvir apple');
  fireEvent.click(button);
  assert.equal(button.getAttribute('aria-busy'), 'true');
  assert.ok(button.querySelector('svg.animate-spin'), 'spinner visível durante o fetch/cache');

  await act(async () => {
    resolveSpeak();
    await speakPromise;
  });
  assert.equal(button.getAttribute('aria-busy'), 'false');
  assert.equal(button.querySelector('svg.animate-spin'), null, 'spinner some quando o áudio começa');
});

test('THM-R06/THM-R07: exemplos aparecem e prompts de imagem ficam fora da subpágina', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  const { view } = renderThemes('frutas');

  assert.ok(view.getByText('I eat an apple every morning.'), 'exemplo em inglês visível');
  assert.equal(
    view.queryByText('Eu como uma maçã toda manhã.'),
    null,
    'tradução do exemplo começa oculta',
  );
  fireEvent.click(
    view.getByLabelText('Revelar tradução do exemplo 1 de Frutas'),
  );
  assert.ok(
    view.getByText('Eu como uma maçã toda manhã.'),
    'tradução do exemplo revelada após toque',
  );
  assert.ok(view.getByLabelText('Ouvir exemplo 1 de Frutas'), 'exemplo tem botão de áudio');

  assert.equal(view.queryByText('Prompts para gerar imagens'), null, 'bloco de prompts de imagem removido');
  assert.equal(view.queryByRole('button', { name: /Copiar prompt do sprite/ }), null, 'prompt de sprite não é mais copiável pela interface');

  fireEvent.click(view.getByRole('button', { name: /Copiar prompt de prática/ }));
  await act(async () => {});
  assert.ok(writeText.mock.calls[0]?.[0].includes('Act as a market vendor'), 'prompt de prática copiado');
});


test('THM-R09: subpágina usa ilustração principal, sprite completo e recorte individual do item', () => {
  const { view } = renderThemes('frutas');

  const mainImage = view.getByAltText('Ilustração principal do tema Frutas');
  assert.equal(mainImage.getAttribute('src'), '/img/themes/frutas/main.webp');

  const spriteImage = view.getByAltText('Sprite completo do tema Frutas');
  assert.equal(spriteImage.getAttribute('src'), '/img/themes/frutas/sprite.webp');

  const appleImage = view.getByAltText('Ilustração de apple');
  assert.equal(appleImage.getAttribute('src'), '/img/themes/frutas/items/apple.webp');

  const passionFruitImage = view.getByAltText('Ilustração de passion fruit');
  assert.equal(passionFruitImage.getAttribute('src'), '/img/themes/frutas/items/passion-fruit.webp');
});

test('THM-R10: falha no recorte individual usa fallback emoji sem quebrar revelação da tradução', () => {
  const { view } = renderThemes('frutas');
  const appleCard = view.getByText('apple').closest('article');
  assert.ok(appleCard, 'card apple encontrado');

  fireEvent.error(within(appleCard).getByAltText('Ilustração de apple'));

  assert.equal(within(appleCard).queryByAltText('Ilustração de apple'), null, 'imagem quebrada sai de cena');
  assert.ok(within(appleCard).getByLabelText('Visual de apple'), 'fallback emoji acessível aparece');

  fireEvent.click(within(appleCard).getByLabelText('Revelar tradução de apple'));
  assert.ok(within(appleCard).getByText('maçã'), 'tradução continua funcionando após fallback');
});

// THM-R15: o hub exibe os grupos editoriais como seções descritivas com seus temas.
test('THM-R12/THM-R15/TCG-R01: hub agrupa os 41 temas por THEME_GROUPS com seções descritivas', () => {
  const { view } = renderThemes(null);

  const visualSection = view.getByLabelText('Vocabulário visual');
  assert.ok(visualSection, 'seção do grupo visual renderiza');
  assert.ok(within(visualSection).getByText('Frutas'), 'tema visual dentro da seção do grupo');
  assert.ok(within(visualSection).getByText('Bebidas'), 'outro tema visual dentro da seção');

  const routinesSection = view.getByLabelText('Rotinas e ações');
  assert.ok(within(routinesSection).getByText('Rotina diária'), 'rotina-diaria aparece no grupo de rotinas');
  assert.ok(within(routinesSection).getByText('Academia e esportes'), 'academia-esportes aparece no grupo de rotinas');
  assert.ok(view.getByLabelText('Mobilidade e passeios'), 'grupo mobilidade renderiza');
  assert.ok(view.getByLabelText('Consumo e serviços'), 'grupo consumo renderiza');
  assert.ok(view.getByLabelText('Saúde e emergências'), 'grupo saúde renderiza');
  assert.ok(view.getByLabelText('Relações e vida prática'), 'grupo relações renderiza');

  // Seam do helper: a ordem editorial e a cobertura completa do catálogo expandido.
  const grouped = groupThemesByGroup(STUDY_THEMES);
  assert.deepEqual(
    grouped.map((entry) => entry.group.id),
    ['visual', 'rotinas', 'mobilidade', 'consumo', 'saude', 'relacoes'],
  );
  assert.deepEqual(
    grouped.map((entry) => entry.themes.length),
    [12, 8, 5, 4, 3, 9],
    '12 temas visuais + 29 temas editoriais distribuídos por grupo',
  );
  assert.equal(
    grouped.flatMap((entry) => entry.themes).length,
    STUDY_THEMES.length,
    'todos os temas aparecem uma vez no hub agrupado',
  );
});

function buildEmojiFirstTheme(): StudyTheme {
  return {
    id: 'rotina-diaria',
    title: 'Rotina diária',
    subtitle: 'Ações do dia a dia',
    emoji: '🌅',
    gradientClass: 'from-amber-500 to-orange-600',
    group: 'rotinas',
    assetStatus: 'emoji-first',
    sections: [
      {
        id: 'manha',
        title: 'Manhã',
        items: [
          { en: 'take a shower', pt: 'tomar banho', emoji: '🚿', kind: 'action' },
          { en: 'good morning', pt: 'bom dia', emoji: '☀️', kind: 'expression' },
          { en: 'toothbrush', pt: 'escova de dentes', emoji: '🪥' },
        ],
      },
    ],
    examples: [],
    practicePrompt: 'Practice routine phrases.',
  };
}

// THM-R10/THM-R12: uma subpágina editorial real emoji-first não requisita assets generated.
test('THM-R10/THM-R12: subpágina rotina-diaria usa somente emojis, sem main, sprite ou recortes', () => {
  const { view } = renderThemes('rotina-diaria');

  assert.ok(view.getByText('Rotina diária'), 'tema editorial abre por slug real');
  assert.equal(view.queryByAltText('Ilustração principal do tema Rotina diária'), null, 'sem main.webp');
  assert.equal(view.queryByAltText('Sprite completo do tema Rotina diária'), null, 'sem sprite.webp');
  assert.equal(view.queryByAltText('Ilustração de take a shower'), null, 'sem recorte individual');
  assert.ok(view.getByLabelText('Visual de take a shower'), 'emoji acessível do item renderiza');
  assert.ok(view.getAllByText('ação').length > 0, 'badge de ação renderiza nos itens editoriais');
});

// THM-R10: tema emoji-first usa emoji como visual principal sem requisitar recortes.
test('THM-R10: item de tema emoji-first renderiza emoji acessível sem img nem requisição de recorte', () => {
  const theme = buildEmojiFirstTheme();
  const item = theme.sections[0]!.items[0]!;
  const view = render(createElement(ThemeItemCard, { theme, item }));

  const visual = view.getByLabelText('Visual de take a shower');
  assert.equal(visual.getAttribute('role'), 'img', 'emoji tem role img');
  assert.equal(visual.textContent, '🚿', 'emoji é o visual principal');
  assert.equal(view.queryByAltText('Ilustração de take a shower'), null, 'nenhum img de recorte renderiza');
  assert.equal(
    view.container.querySelector('img'),
    null,
    'nenhuma tag img no card emoji-first (sem requisição a /img/themes/...)',
  );

  // Revelação da tradução continua funcionando no fluxo emoji-first.
  fireEvent.click(view.getByLabelText('Revelar tradução de take a shower'));
  assert.ok(view.getByText('tomar banho'), 'tradução revelada no tema emoji-first');
});

// THM-R13: kind editorial aparece em pt-BR; legado sem kind usa objeto por default.
test('THM-R13: badge editorial de kind diferencia ação, expressão e objeto (default legado)', () => {
  const theme = buildEmojiFirstTheme();
  const [action, expression, legacy] = theme.sections[0]!.items;

  const actionView = render(createElement(ThemeItemCard, { theme, item: action! }));
  assert.ok(actionView.getByText('ação'), 'item action exibe badge ação');
  actionView.unmount();

  const expressionView = render(createElement(ThemeItemCard, { theme, item: expression! }));
  assert.ok(expressionView.getByText('expressão'), 'item expression exibe badge expressão');
  expressionView.unmount();

  const legacyView = render(createElement(ThemeItemCard, { theme, item: legacy! }));
  assert.ok(legacyView.getByText('objeto'), 'item sem kind exibe badge objeto por default');
  legacyView.unmount();
});

test('THM-R13: itens legados do catálogo visual exibem badge objeto por default', () => {
  const { view } = renderThemes('frutas');
  const appleCard = view.getByText('apple').closest('article');
  assert.ok(appleCard, 'card apple encontrado');
  assert.ok(within(appleCard).getByText('objeto'), 'apple sem kind explícito é objeto');
});

test('THM-R09: cards do hub usam a ilustração principal otimizada de cada tema', () => {
  const { view } = renderThemes(null);
  const fruitsImage = view.getByAltText('Ilustração do tema Frutas');
  assert.equal(fruitsImage.getAttribute('src'), '/img/themes/frutas/main.webp');
  const houseImage = view.getByAltText('Ilustração do tema Casa');
  assert.equal(houseImage.getAttribute('src'), '/img/themes/casa/main.webp');
});

test('THM-R08: menu desktop e hambúrguer mobile incluem Temas', () => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  const onNavigate = vi.fn();
  const view = render(
    createElement(TopBar, {
      activeView: 'themes',
      pendingCount: 0,
      onNavigate,
      onNavigateTheme: vi.fn(),
    }),
  );

  assert.ok(view.getAllByText('Temas').length >= 1, 'item desktop presente');
  fireEvent.click(view.getByLabelText('Abrir menu de navegação'));
  const mobileMenu = view.getByLabelText('Menu de navegação mobile');
  assert.ok(within(mobileMenu).getByLabelText('Expandir lista de temas'), 'item mobile expansível presente');
});

test('THM-R11: dropdown desktop lista temas e navega direto para uma subpágina', () => {
  const onNavigateTheme = vi.fn();
  const view = render(
    createElement(TopBar, {
      activeView: 'study',
      pendingCount: 0,
      onNavigate: vi.fn(),
      onNavigateTheme,
    }),
  );

  fireEvent.click(view.getByRole('button', { name: /^Temas$/ }));
  const menu = view.getByRole('menu', { name: 'Temas de vocabulário' });
  assert.ok(within(menu).getByText('Todos os temas'), 'hub aparece no dropdown');
  assert.ok(within(menu).getByText('Corpo humano externo'), 'primeiro tema aparece');
  assert.ok(within(menu).getByText('Bebidas'), 'último tema aparece');

  fireEvent.click(within(menu).getByText('Frutas'));
  assert.deepEqual(onNavigateTheme.mock.calls, [['frutas']]);
  assert.equal(view.queryByRole('menu', { name: 'Temas de vocabulário' }), null, 'dropdown fecha após navegar');
});

test('THM-R11: menu mobile expande a lista de temas dentro do hambúrguer', () => {
  const onNavigateTheme = vi.fn();
  const view = render(
    createElement(TopBar, {
      activeView: 'study',
      pendingCount: 0,
      onNavigate: vi.fn(),
      onNavigateTheme,
    }),
  );

  fireEvent.click(view.getByLabelText('Abrir menu de navegação'));
  const mobileMenu = view.getByLabelText('Menu de navegação mobile');
  assert.equal(within(mobileMenu).queryByText('Frutas'), null, 'lista começa recolhida');

  fireEvent.click(within(mobileMenu).getByLabelText('Expandir lista de temas'));
  assert.ok(within(mobileMenu).getByText('Todos os temas'), 'hub aparece na expansão');
  assert.ok(within(mobileMenu).getByText('Cores'), 'tema aparece na expansão');

  fireEvent.click(within(mobileMenu).getByText('Cores'));
  assert.deepEqual(onNavigateTheme.mock.calls, [['cores']]);
  assert.equal(view.queryByLabelText('Menu de navegação mobile'), null, 'menu mobile fecha após navegar');
});

test('THM-R06: tradução PT da frase de exemplo oculta até toque explícito', () => {
  const { view } = renderThemes('frutas');
  const exampleCard = view
    .getByText('I eat an apple every morning.')
    .closest('article');
  const otherCard = view
    .getByText('This mango is very sweet.')
    .closest('article');
  assert.ok(exampleCard && otherCard, 'cards de exemplo encontrados');
  assert.equal(
    within(exampleCard).queryByText('Eu como uma maçã toda manhã.'),
    null,
    'tradução do exemplo começa oculta',
  );

  fireEvent.click(
    within(exampleCard).getByLabelText('Revelar tradução do exemplo 1 de Frutas'),
  );
  assert.ok(
    within(exampleCard).getByText('Eu como uma maçã toda manhã.'),
    'tradução revelada após toque',
  );
  assert.equal(
    within(otherCard).queryByText('Esta manga está muito doce.'),
    null,
    'tradução de outro exemplo continua oculta',
  );
});

test('TCG-R03: fim da subpágina mostra ganchos Tema anterior/Próximo tema e navega', () => {
  const ordered = groupThemesByGroup(STUDY_THEMES).flatMap((g) => g.themes);
  const mid = ordered[Math.floor(ordered.length / 2)];
  const idx = ordered.findIndex((t) => t.id === mid.id);
  const { view, onOpenTheme } = renderThemes(mid.id);

  const prevBtn = view.getByRole('button', { name: /Tema anterior/ });
  const nextBtn = view.getByRole('button', { name: /Próximo tema/ });
  assert.ok(
    prevBtn.textContent?.includes(ordered[idx - 1].title),
    'gancho anterior exibe título do tema anterior',
  );
  assert.ok(
    nextBtn.textContent?.includes(ordered[idx + 1].title),
    'gancho próximo exibe título do tema seguinte',
  );

  fireEvent.click(nextBtn);
  assert.equal(onOpenTheme.mock.calls.at(-1)?.[0], ordered[idx + 1].id);
  fireEvent.click(prevBtn);
  assert.equal(onOpenTheme.mock.calls.at(-1)?.[0], ordered[idx - 1].id);
  cleanup();

  const first = renderThemes(ordered[0].id);
  assert.equal(first.view.queryByRole('button', { name: /Tema anterior/ }), null);
  assert.ok(first.view.getByRole('button', { name: /Próximo tema/ }));
  cleanup();

  const last = renderThemes(ordered[ordered.length - 1].id);
  assert.equal(last.view.queryByRole('button', { name: /Próximo tema/ }), null);
  assert.ok(last.view.getByRole('button', { name: /Tema anterior/ }));
});

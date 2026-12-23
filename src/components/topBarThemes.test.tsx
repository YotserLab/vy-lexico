import assert from 'node:assert/strict';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, test, vi } from 'vitest';
import { createElement } from 'react';
import type { ComponentProps } from 'react';
import { STUDY_THEMES, THEME_GROUPS } from '../data/studyThemes';
import type { StudyTheme } from '../data/studyThemes';
import { groupThemesByGroup, TopBar } from './TopBar';

Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderTopBar(overrides: Partial<ComponentProps<typeof TopBar>> = {}) {
  const props: ComponentProps<typeof TopBar> = {
    activeView: 'study',
    pendingCount: 0,
    onNavigate: vi.fn(),
    onNavigateTheme: vi.fn(),
    ...overrides,
  };
  const view = render(createElement(TopBar, props));
  return { view, props };
}

test('THM-R11/THM-R15: dropdown desktop agrupa links sob os cabeçalhos de grupo na ordem de THEME_GROUPS', () => {
  const { view } = renderTopBar({ activeView: 'themes' });

  fireEvent.click(view.getByRole('button', { name: /^Temas$/ }));
  const menu = view.getByRole('menu', { name: 'Temas de vocabulário' });

  // THM-R11: hub continua no topo do dropdown.
  assert.ok(within(menu).getByText('Todos os temas'), 'hub aparece no dropdown');

  // THM-R15: grupo visual renderiza com o título declarado em THEME_GROUPS.
  assert.ok(within(menu).getByText('Vocabulário visual'), 'cabeçalho do grupo visual presente');

  // THM-R15: o catálogo expandido renderiza todos os seis cabeçalhos editoriais.
  for (const group of THEME_GROUPS) {
    assert.ok(within(menu).getByText(group.title), `cabeçalho ausente: ${group.title}`);
  }
  assert.ok(within(menu).getByText('Rotina diária'), 'tema de rotinas presente');
  assert.ok(within(menu).getByText('Tecnologia e comunicação'), 'tema de relações presente');

  // THM-R11: todos os temas continuam acessíveis como links diretos.
  for (const theme of STUDY_THEMES) {
    assert.ok(within(menu).getByText(theme.title), `link ausente no dropdown: ${theme.title}`);
  }

  // THM-R15: o cabeçalho do grupo precede os links do grupo no documento.
  const heading = within(menu).getByText('Vocabulário visual');
  const firstTheme = within(menu).getByText(STUDY_THEMES[0].title);
  assert.ok(
    heading.compareDocumentPosition(firstTheme) & Node.DOCUMENT_POSITION_FOLLOWING,
    'cabeçalho do grupo aparece antes dos links',
  );
});

test('THM-R11/THM-R15: lista mobile expandida usa os mesmos grupos com rótulos visíveis', () => {
  const onNavigateTheme = vi.fn();
  const { view } = renderTopBar({ activeView: 'themes', onNavigateTheme });

  fireEvent.click(view.getByLabelText('Abrir menu de navegação'));
  fireEvent.click(view.getByLabelText('Expandir lista de temas'));

  const list = view.container.querySelector('#mobile-themes-list');
  assert.ok(list, 'lista mobile de temas expandida');

  assert.ok(within(list as HTMLElement).getByText('Todos os temas'), 'hub presente no mobile');
  assert.ok(
    within(list as HTMLElement).getByText('Vocabulário visual'),
    'rótulo do grupo visual presente no mobile',
  );
  for (const group of THEME_GROUPS) {
    assert.ok(
      within(list as HTMLElement).getByText(group.title),
      `grupo ausente no mobile: ${group.title}`,
    );
  }
  assert.ok(within(list as HTMLElement).getByText('Transporte e trânsito'), 'tema de mobilidade no mobile');
  assert.ok(within(list as HTMLElement).getByText('Emergências'), 'tema de saúde no mobile');
  for (const theme of STUDY_THEMES) {
    assert.ok(
      within(list as HTMLElement).getByText(theme.title),
      `tema ausente no mobile: ${theme.title}`,
    );
  }

  // THM-R11: navegação por um tema fecha o menu.
  fireEvent.click(within(list as HTMLElement).getByText('Frutas'));
  assert.deepEqual(onNavigateTheme.mock.calls, [['frutas']]);
  assert.equal(view.container.querySelector('#mobile-themes-list'), null, 'menu fecha após navegar');
});

test('THM-R11: dropdown desktop mantém atributos aria e fecha com Escape', () => {
  const { view } = renderTopBar();

  const toggle = view.getByRole('button', { name: /^Temas$/ });
  assert.equal(toggle.getAttribute('aria-haspopup'), 'menu');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.getAttribute('aria-controls'), 'desktop-themes-menu');

  fireEvent.click(toggle);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.ok(view.getByRole('menu', { name: 'Temas de vocabulário' }), 'menu abre');

  fireEvent.keyDown(document, { key: 'Escape' });
  assert.equal(view.queryByRole('menu', { name: 'Temas de vocabulário' }), null, 'Escape fecha o dropdown');
});

test('THM-R15: groupThemesByGroup segue a ordem de THEME_GROUPS e omite grupos vazios', () => {
  const base = STUDY_THEMES[0];
  const makeTheme = (id: string, group: StudyTheme['group']): StudyTheme => ({ ...base, id, group });

  const sections = groupThemesByGroup([
    makeTheme('t-relacoes', 'relacoes'),
    makeTheme('t-visual-a', 'visual'),
    makeTheme('t-rotinas', 'rotinas'),
    makeTheme('t-visual-b', 'visual'),
  ]);

  // Ordem segue THEME_GROUPS (visual antes de rotinas antes de relacoes), não a ordem de entrada.
  assert.deepEqual(
    sections.map((section) => section.groupId),
    ['visual', 'rotinas', 'relacoes'],
  );
  assert.deepEqual(
    sections.map((section) => section.groupTitle),
    ['Vocabulário visual', 'Rotinas e ações', 'Relações e vida prática'],
  );
  assert.deepEqual(
    sections[0].themes.map((theme) => theme.id),
    ['t-visual-a', 't-visual-b'],
    'temas preservam a ordem original dentro do grupo',
  );
  assert.ok(
    sections.every((section) => section.themes.length > 0),
    'nenhum grupo vazio é retornado',
  );
});

test('THM-R15: groupThemesByGroup cobre todos os temas reais em grupos válidos', () => {
  const sections = groupThemesByGroup(STUDY_THEMES);
  const groupedIds = sections.flatMap((section) => section.themes.map((theme) => theme.id));
  assert.deepEqual(
    [...groupedIds].sort(),
    STUDY_THEMES.map((theme) => theme.id).sort(),
    'todos os temas aparecem exatamente uma vez',
  );
  for (const section of sections) {
    assert.ok(
      THEME_GROUPS.some((group) => group.id === section.groupId),
      `grupo desconhecido: ${section.groupId}`,
    );
  }
});

import assert from 'node:assert/strict';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, test, vi } from 'vitest';
import { PastVerbsGuideView } from './PastVerbsGuideView';
import { TopBar } from './TopBar';

const noop = () => {};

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

afterEach(cleanup);

test('guia de verbos no passado mostra referência completa e prompts de IA', () => {
  const { container, getByPlaceholderText } = render(createElement(PastVerbsGuideView));
  const text = container.textContent ?? '';

  assert.ok(text.includes('Verbos úteis no passado + prompts para IA'));
  assert.ok(text.includes('Como usar o passado corretamente'));
  assert.ok(text.includes('Os 3 sons do -ed'));
  assert.ok(text.includes('Verbos irregulares essenciais'));
  assert.ok(text.includes('Trabalho e tecnologia'));
  assert.ok(text.includes('Entrevista com PAR'));
  assert.ok(text.includes('Rotina de 15 minutos'));
  assert.ok(text.includes('build'));
  assert.ok(text.includes('withdraw'));
  assert.ok(text.includes('refactor'));
  assert.ok(getByPlaceholderText('Buscar verbo em inglês ou tradução…'));
});

test('busca do guia filtra verbos irregulares e regulares', () => {
  const { getByPlaceholderText, getByText } = render(createElement(PastVerbsGuideView));
  const search = getByPlaceholderText('Buscar verbo em inglês ou tradução…');

  fireEvent.change(search, { target: { value: 'xyzzy-sem-resultado' } });

  assert.ok(getByText('Mostrando 0 irregulares e 0 regulares'));
});

test('menu hambúrguer mobile inclui e navega para o guia de verbos', () => {
  const onNavigate = vi.fn();
  const { getByLabelText, getByRole } = render(
    createElement(TopBar, {
      activeView: 'study',
      pendingCount: 0,
      onNavigate,
      onNavigateTheme: vi.fn(),
    }),
  );

  fireEvent.click(getByLabelText('Abrir menu de navegação'));
  const mobileMenu = getByRole('navigation', { name: 'Menu de navegação mobile' });
  const item = within(mobileMenu).getByText('Verbos');
  fireEvent.click(item);

  assert.deepEqual(onNavigate.mock.calls, [['past-verbs']]);
});

test('menu hambúrguer fecha depois de abrir', () => {
  const { getByLabelText, queryByRole } = render(
    createElement(TopBar, {
      activeView: 'study',
      pendingCount: 0,
      onNavigate: noop,
      onNavigateTheme: noop,
    }),
  );

  fireEvent.click(getByLabelText('Abrir menu de navegação'));
  assert.ok(queryByRole('navigation', { name: 'Menu de navegação mobile' }));

  fireEvent.click(getByLabelText('Fechar menu de navegação'));
  assert.equal(queryByRole('navigation', { name: 'Menu de navegação mobile' }), null);
});

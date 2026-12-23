import assert from 'node:assert/strict';
import { act, renderHook } from '@testing-library/react';
import { afterEach, test } from 'vitest';
import { useAppRouter } from './useAppRouter';

function go(path: string) {
  window.history.pushState({}, '', path);
}

afterEach(() => go('/'));

test('inicializa a view a partir do slug da URL', () => {
  go('/dicionario');
  const { result } = renderHook(() => useAppRouter());
  assert.equal(result.current.activeView, 'dictionary');
});

test('navigateToView atualiza view e slug sem recarregar', () => {
  go('/');
  const { result } = renderHook(() => useAppRouter());
  act(() => result.current.navigateToView('settings'));
  assert.equal(result.current.activeView, 'settings');
  assert.equal(window.location.pathname, '/ajustes');
});

test('rota do guia de verbos no passado usa slug próprio', () => {
  go('/verbos-passado');
  const { result } = renderHook(() => useAppRouter());
  assert.equal(result.current.activeView, 'past-verbs');

  act(() => result.current.navigateToView('past-verbs'));
  assert.equal(window.location.pathname, '/verbos-passado');
});

test('THM-R02/THM-R08: rotas de temas preservam id e navegam sem recarregar', () => {
  go('/temas/cores');
  const { result } = renderHook(() => useAppRouter());
  assert.equal(result.current.activeView, 'themes');
  assert.equal(result.current.activeThemeId, 'cores');

  act(() => result.current.navigateToTheme('frutas'));
  assert.equal(result.current.activeThemeId, 'frutas');
  assert.equal(window.location.pathname, '/temas/frutas');

  act(() => result.current.navigateToTheme(null));
  assert.equal(result.current.activeThemeId, null);
  assert.equal(window.location.pathname, '/temas');
});

test('THM-R02: slug inexistente ainda abre a view de temas para estado não encontrado', () => {
  go('/temas/inexistente');
  const { result } = renderHook(() => useAppRouter());
  assert.equal(result.current.activeView, 'themes');
  assert.equal(result.current.activeThemeId, 'inexistente');
});

test('THM-R02/THM-R12: URL direta de tema editorial de rotinas é preservada sem recarregar', () => {
  go('/temas/rotina-diaria');
  const { result } = renderHook(() => useAppRouter());
  assert.equal(result.current.activeView, 'themes');
  assert.equal(result.current.activeThemeId, 'rotina-diaria');

  act(() => result.current.navigateToTheme('higiene-pessoal'));
  assert.equal(result.current.activeThemeId, 'higiene-pessoal');
  assert.equal(window.location.pathname, '/temas/higiene-pessoal');
});

test('evento popstate sincroniza a view', () => {
  go('/estudar');
  const { result } = renderHook(() => useAppRouter());
  act(() => result.current.navigateToView('retention'));
  assert.equal(window.location.pathname, '/progresso');

  act(() => {
    window.history.pushState({}, '', '/estudar');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  assert.equal(result.current.activeView, 'study');
});

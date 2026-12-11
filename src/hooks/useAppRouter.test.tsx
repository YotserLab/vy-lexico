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

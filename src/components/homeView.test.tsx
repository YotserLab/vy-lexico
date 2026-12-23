import assert from 'node:assert/strict';
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, test } from 'vitest';
import { HomeView } from './HomeView';
import type { AppView } from '../services/appRoutes';

afterEach(cleanup);

// SEO-R02: landing mostra a proposta do app e liga estudar, dicionário, temas e verbos
test('SEO-R02: home apresenta a proposta e os links das quatro áreas', () => {
  const visited: AppView[] = [];
  const view = render(
    createElement(HomeView, {
      totalWords: 8312,
      onNavigate: (next) => visited.push(next),
    }),
  );

  assert.ok(view.getByText(/Inglês que fica na memória/i));
  assert.ok(view.getAllByText(/8\.312 palavras/).length >= 1);

  const targets: Array<[RegExp, AppView]> = [
    [/Começar a estudar/i, 'study'],
    [/Explorar o dicionário/i, 'dictionary'],
    [/Temas de vocabulário/i, 'themes'],
    [/Verbos no passado/i, 'past-verbs'],
  ];
  for (const [label, expected] of targets) {
    view.getByText(label).closest('button')!.click();
    assert.equal(visited.at(-1), expected);
  }
});

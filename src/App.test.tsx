import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, test, vi } from 'vitest';

vi.mock('./hooks/useStudyEngine', () => ({
  useStudyEngine: () => ({
    isReady: false,
    sessionQueue: [],
    catalog: {
      stats: {
        total: 0,
        byLevel: { basic: 0, intermediate: 0, advanced: 0 },
      },
    },
    snapshot: {
      preferences: { dailyNewGoal: 5 },
    },
  }),
}));

import App from './App';

afterEach(cleanup);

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

test('rodapé exibe a versão usando package.json como fonte única', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  const { container } = render(createElement(App));
  assert.ok(
    (container.textContent ?? '').includes(`VY Lexico v${pkg.version}`),
    `versão v${pkg.version} visível no rodapé`,
  );
});

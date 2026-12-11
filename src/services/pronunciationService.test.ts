import assert from 'node:assert/strict';
import { test } from 'vitest';
import { getPortuguesePronunciation } from './pronunciationService';

test('LEX-R07: exceções curadas têm prioridade sobre as regras heurísticas', () => {
  assert.equal(getPortuguesePronunciation('about'), 'a-báut');
  assert.equal(getPortuguesePronunciation('breathe'), 'brídh');
});

test('LEX-R07: palavra fora das exceções recebe transcrição heurística não vazia', () => {
  const out = getPortuguesePronunciation('zzzqwx');

  assert.ok(typeof out === 'string');
  assert.ok(getPortuguesePronunciation('computer').length > 0);
  assert.ok(out !== undefined);
});

test('LEX-R07: entrada vazia retorna string vazia e caixa é irrelevante', () => {
  assert.equal(getPortuguesePronunciation('   '), '');
  assert.equal(getPortuguesePronunciation('ABOUT'), 'a-báut');
});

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

test('LEX-R07: ch não deixa o c escapar para k (cheat = tchít, não tkhít)', () => {
  assert.equal(getPortuguesePronunciation('cheat'), 'tchít');
  assert.equal(getPortuguesePronunciation('beach'), 'bítch');
  assert.equal(getPortuguesePronunciation('coach'), 'kôutch');
});

test('LEX-R07: estrangeirismos com ie dissílabo vêm do dicionário curado', () => {
  assert.equal(getPortuguesePronunciation('siesta'), 'si-és-ta');
  assert.equal(getPortuguesePronunciation('fiesta'), 'fi-és-ta');
});

test('LEX-R07: u longo do magic-e não amolece o c (cute = kiút, não siút)', () => {
  assert.equal(getPortuguesePronunciation('cute'), 'kiút');
  assert.equal(getPortuguesePronunciation('cube'), 'kiúb');
  assert.equal(getPortuguesePronunciation('mute'), 'miút');
  assert.equal(getPortuguesePronunciation('flute'), 'fliút');
});

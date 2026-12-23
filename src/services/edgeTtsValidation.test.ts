import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  formatSsmlRate,
  isAllowedEdgeVoice,
  normalizeRatePercent,
  validateTtsRequest,
} from '../../shared/edgeTtsCore';

test('AUD-R03: apenas as 6 vozes do catálogo são aceitas', () => {
  for (const voice of [
    'en-US-AvaMultilingualNeural',
    'en-US-AndrewMultilingualNeural',
    'en-US-JennyNeural',
    'en-US-GuyNeural',
    'en-GB-SoniaNeural',
    'en-GB-RyanNeural',
  ]) {
    assert.equal(isAllowedEdgeVoice(voice), true, voice);
  }
  assert.equal(isAllowedEdgeVoice('en-US-EvilNeural'), false);
  assert.equal(isAllowedEdgeVoice('pt-BR-FranciscaNeural'), false);
  assert.equal(isAllowedEdgeVoice(42), false);
});

test('AUD-R04: rate é clampado entre -30% e +30% com padrão -5%', () => {
  assert.equal(normalizeRatePercent(undefined), -5);
  assert.equal(normalizeRatePercent('abc'), -5);
  assert.equal(normalizeRatePercent(0.95), -5, 'multiplicador 0.95 vira -5%');
  assert.equal(normalizeRatePercent(1.1), 10);
  assert.equal(normalizeRatePercent(0.5), -30, 'multiplicador 0.5 viraria -50%, clampado em -30');
  assert.equal(normalizeRatePercent(200), 30, 'clamp em +30');
  assert.equal(formatSsmlRate(-5), '-5%');
  assert.equal(formatSsmlRate(10), '+10%');
});

test('AUD-R06: validateTtsRequest rejeita texto vazio, longo demais e voz inválida', () => {
  assert.throws(() => validateTtsRequest({ text: '' }), /vazio/i);
  assert.throws(() => validateTtsRequest({ text: '   ' }), /vazio/i);
  assert.doesNotThrow(() => validateTtsRequest({ text: 'x'.repeat(240) }));
  assert.throws(() => validateTtsRequest({ text: 'x'.repeat(241) }), /240/);
  assert.throws(
    () => validateTtsRequest({ text: 'hello', voice: 'en-US-EvilNeural' }),
    /lista permitida/i,
  );
  assert.throws(() => validateTtsRequest({ text: 42 as never }), /obrigatório/i);
});

test('AUD-R06: validateTtsRequest aceita entrada válida e monta cacheKey voz::rate::texto', () => {
  const out = validateTtsRequest({ text: '  Hello   World ', voice: 'en-GB-RyanNeural', rate: 1 });
  assert.equal(out.text, 'Hello World');
  assert.equal(out.voice, 'en-GB-RyanNeural');
  assert.equal(out.rateLabel, '+0%');
  assert.equal(out.cacheKey, 'en-GB-RyanNeural::+0%::hello world');
});

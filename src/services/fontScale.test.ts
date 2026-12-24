import assert from 'node:assert/strict';
import { test } from 'vitest';
import { FONT_SCALE_PERCENT } from '../domain/types';
import { DEFAULT_PREFERENCES } from '../repositories/studyProgressRepository';
import { applyFontScale } from './fontScale';

// STD-R15 / STD-UC06: fontScale aplica percentuais ao font-size raiz
test('STD-R15 aplica presets 100/115/130% no font-size do elemento raiz', () => {
  applyFontScale('default');
  assert.equal(document.documentElement.style.fontSize, '100%');
  applyFontScale('large');
  assert.equal(document.documentElement.style.fontSize, '115%');
  applyFontScale('xlarge');
  assert.equal(document.documentElement.style.fontSize, '130%');
});

// STD-R15 / PER-R11: preferência padrão é 'default' (100%)
test('STD-R15 fontScale padrão é default e presets cobrem todo o tipo', () => {
  assert.equal(DEFAULT_PREFERENCES.fontScale, 'default');
  assert.deepEqual(Object.keys(FONT_SCALE_PERCENT).sort(), [
    'default',
    'large',
    'xlarge',
  ]);
});

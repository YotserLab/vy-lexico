import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { countThemeItems } from '../studyThemes';
import { VISUAL_THEMES } from './visualThemes';

const roupasCalcados = VISUAL_THEMES.find((theme) => theme.id === 'roupas-calcados');

describe('visual themes catalog', () => {
  // TCG-R01: 'roupas-calcados' é o 12º tema do grupo visual, após os 11 com sprites gerados.
  test('TCG-R01: roupas-calcados existe como 12º tema visual', () => {
    assert.ok(roupasCalcados, 'tema roupas-calcados ausente em VISUAL_THEMES');
    assert.equal(VISUAL_THEMES.length, 12, 'grupo visual deve ter 12 temas');
    assert.equal(VISUAL_THEMES[11].id, 'roupas-calcados', 'roupas-calcados deve ser o 12º tema');
  });

  // TCG-R01/THM-R10: mesmo grupo visual, mas emoji-first enquanto não há sprites gerados.
  test('TCG-R01/THM-R10: roupas-calcados usa group visual e assetStatus emoji-first', () => {
    assert.ok(roupasCalcados, 'tema roupas-calcados ausente');
    assert.equal(roupasCalcados.group, 'visual');
    assert.equal(roupasCalcados.assetStatus, 'emoji-first');
    assert.ok(roupasCalcados.title.trim(), 'sem título');
    assert.ok(roupasCalcados.subtitle.trim(), 'sem subtítulo');
    assert.ok(roupasCalcados.emoji.trim(), 'sem emoji');
    assert.match(roupasCalcados.gradientClass, /^from-.+ to-.+$/, 'sem gradiente adequado');
  });

  test('TCG-R01/THM-R10: os 11 temas anteriores continuam generated', () => {
    for (const theme of VISUAL_THEMES.slice(0, 11)) {
      assert.equal(theme.assetStatus, 'generated', `${theme.id} deveria manter assets gerados`);
      assert.equal(theme.group, 'visual', `${theme.id} fora do grupo visual`);
    }
  });

  test('TCG-R01: ids de tema e seção são únicos', () => {
    const themeIds = VISUAL_THEMES.map((theme) => theme.id);
    assert.equal(new Set(themeIds).size, themeIds.length, 'ids de temas únicos');

    const sectionIds = roupasCalcados!.sections.map((themeSection) => themeSection.id);
    assert.equal(new Set(sectionIds).size, sectionIds.length, 'roupas-calcados com seções duplicadas');
  });

  // TCG-R01/THM-R03: seções significativas e densidade mínima de itens EN-PT com emoji.
  test('TCG-R01/THM-R03: roupas-calcados tem 3+ seções e pelo menos 12 itens EN-PT', () => {
    assert.ok(roupasCalcados, 'tema roupas-calcados ausente');
    assert.ok(roupasCalcados.sections.length >= 3, 'menos de 3 seções');
    assert.ok(countThemeItems(roupasCalcados) >= 12, 'menos de 12 itens');

    for (const themeSection of roupasCalcados.sections) {
      assert.ok(themeSection.title.trim(), `${themeSection.id} sem título`);
      assert.ok(themeSection.items.length > 0, `${themeSection.id} vazia`);
      for (const entry of themeSection.items) {
        assert.ok(entry.en.trim(), 'item sem inglês');
        assert.ok(entry.pt.trim(), `${entry.en} sem português`);
        assert.ok(entry.emoji.trim(), `${entry.en} sem emoji`);
      }
    }
  });

  test('TCG-R01/THM-R06: roupas-calcados tem 3+ exemplos EN-PT e prompt de prática', () => {
    assert.ok(roupasCalcados, 'tema roupas-calcados ausente');
    assert.ok(roupasCalcados.examples.length >= 3, 'menos de 3 exemplos');
    for (const entry of roupasCalcados.examples) {
      assert.ok(entry.en.trim(), 'exemplo sem inglês');
      assert.ok(entry.pt.trim(), `${entry.en} exemplo sem tradução`);
    }
    assert.ok(roupasCalcados.practicePrompt.trim().length > 20, 'sem prompt de prática');
  });

  // TCG-R01/THM-R14: mini-diálogo situacional com 4-8 falas e dois interlocutores.
  test('TCG-R01/THM-R14: roupas-calcados tem diálogo com 4-8 falas e 2+ interlocutores', () => {
    assert.ok(roupasCalcados, 'tema roupas-calcados ausente');
    assert.ok(roupasCalcados.dialogues?.length, 'sem diálogos');
    for (const themeDialogue of roupasCalcados.dialogues ?? []) {
      assert.ok(themeDialogue.id.trim(), 'diálogo sem id');
      assert.ok(themeDialogue.title.trim(), `${themeDialogue.id} sem título`);
      assert.ok(themeDialogue.lines.length >= 4, `${themeDialogue.id} com menos de 4 falas`);
      assert.ok(themeDialogue.lines.length <= 8, `${themeDialogue.id} com mais de 8 falas`);

      const speakers = new Set(themeDialogue.lines.map((line) => line.speaker));
      assert.ok(speakers.size >= 2, `${themeDialogue.id} sem dois interlocutores`);

      for (const line of themeDialogue.lines) {
        assert.ok(line.speaker.trim(), 'fala sem interlocutor');
        assert.ok(line.en.trim(), 'fala sem inglês');
        assert.ok(line.pt.trim(), 'fala sem tradução');
      }
    }
  });
});

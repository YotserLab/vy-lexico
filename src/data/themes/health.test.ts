import assert from 'node:assert/strict';
import { test } from 'vitest';
import { HEALTH_THEMES } from './health';

const EXPECTED_IDS = ['emergencias', 'hospital-saude', 'farmacia-remedios'];
const VALID_KINDS = new Set(['object', 'action', 'expression']);

function flattenItems(theme: (typeof HEALTH_THEMES)[number]) {
  return theme.sections.flatMap((themeSection) => themeSection.items);
}

test('THM-R12d: saúde inclui exatamente emergencias, hospital-saude e farmacia-remedios', () => {
  const ids = HEALTH_THEMES.map((theme) => theme.id);
  assert.deepEqual([...ids].sort(), [...EXPECTED_IDS].sort());
  assert.equal(HEALTH_THEMES.length, 3);
});

test('THM-R12d: ids são únicos e temas pertencem ao grupo saude com assetStatus emoji-first', () => {
  const ids = HEALTH_THEMES.map((theme) => theme.id);
  assert.equal(new Set(ids).size, ids.length, 'ids de temas únicos');
  for (const theme of HEALTH_THEMES) {
    assert.equal(theme.group, 'saude', `${theme.id} fora do grupo saude`);
    assert.equal(theme.assetStatus, 'emoji-first', `${theme.id} sem assetStatus emoji-first`);
    assert.ok(theme.title.trim(), `${theme.id} sem título`);
    assert.ok(theme.subtitle.trim(), `${theme.id} sem subtítulo`);
    assert.ok(theme.emoji.trim(), `${theme.id} sem emoji`);
    assert.ok(theme.gradientClass.trim(), `${theme.id} sem gradientClass`);
  }
});

test('THM-R03/THM-R12d: cada tema tem 3-5 seções e pelo menos 12 itens EN-PT', () => {
  for (const theme of HEALTH_THEMES) {
    assert.ok(theme.sections.length >= 3, `${theme.id} com menos de 3 seções`);
    assert.ok(theme.sections.length <= 5, `${theme.id} com mais de 5 seções`);
    assert.ok(flattenItems(theme).length >= 12, `${theme.id} tem menos de 12 itens`);
    for (const themeSection of theme.sections) {
      for (const entry of themeSection.items) {
        assert.ok(entry.en.trim(), `${theme.id} item sem inglês`);
        assert.ok(entry.pt.trim(), `${theme.id}/${entry.en} sem tradução PT`);
        assert.ok(entry.emoji.trim(), `${theme.id}/${entry.en} sem emoji`);
      }
    }
  }
});

test('THM-R13: todo item define kind explícito válido, com maioria action/expression', () => {
  for (const theme of HEALTH_THEMES) {
    const items = flattenItems(theme);
    let actionOrExpression = 0;
    for (const entry of items) {
      assert.ok(entry.kind, `${theme.id}/${entry.en} sem kind explícito`);
      assert.ok(VALID_KINDS.has(entry.kind), `${theme.id}/${entry.en} kind inválido: ${entry.kind}`);
      if (entry.kind === 'action' || entry.kind === 'expression') {
        actionOrExpression += 1;
      }
    }
    assert.ok(
      actionOrExpression > items.length / 2,
      `${theme.id} deveria usar majoritariamente action/expression (THM-R13)`,
    );
  }
});

test('THM-R12d: cada tema tem pelo menos 3 exemplos naturais EN-PT', () => {
  for (const theme of HEALTH_THEMES) {
    assert.ok(theme.examples.length >= 3, `${theme.id} com menos de 3 exemplos`);
    for (const entry of theme.examples) {
      assert.ok(entry.en.trim(), `${theme.id} exemplo sem inglês`);
      assert.ok(entry.pt.trim(), `${theme.id} exemplo sem tradução PT`);
    }
  }
});

test('THM-R14: cada tema tem mini-diálogo de 4 a 8 falas com pelo menos dois interlocutores', () => {
  for (const theme of HEALTH_THEMES) {
    assert.ok(theme.dialogues && theme.dialogues.length >= 1, `${theme.id} sem diálogo`);
    for (const dlg of theme.dialogues) {
      assert.ok(dlg.lines.length >= 4, `${theme.id}/${dlg.id} com menos de 4 falas`);
      assert.ok(dlg.lines.length <= 8, `${theme.id}/${dlg.id} com mais de 8 falas`);
      const speakers = new Set(dlg.lines.map((line) => line.speaker));
      assert.ok(speakers.size >= 2, `${theme.id}/${dlg.id} precisa de pelo menos dois interlocutores`);
      for (const line of dlg.lines) {
        assert.ok(line.en.trim(), `${theme.id}/${dlg.id} fala sem inglês`);
        assert.ok(line.pt.trim(), `${theme.id}/${dlg.id} fala sem tradução PT`);
      }
    }
  }
});

test('THM-R12d: practicePrompt útil em inglês presente em todos os temas', () => {
  for (const theme of HEALTH_THEMES) {
    assert.ok(theme.practicePrompt.trim().length >= 40, `${theme.id} practicePrompt muito curto`);
    assert.match(theme.practicePrompt, /Act as/, `${theme.id} practicePrompt fora do padrão em inglês`);
  }
});

import assert from 'node:assert/strict';
import { test } from 'vitest';
import { MOBILITY_THEMES } from './mobility';
import type { ThemeItemKind } from '../studyThemes';

const VALID_KINDS: readonly ThemeItemKind[] = ['object', 'action', 'expression'];

test('THM-R12b: lote de mobilidade contém exatamente os 5 ids esperados', () => {
  const ids = MOBILITY_THEMES.map((theme) => theme.id);
  assert.deepEqual(ids.sort(), [
    'aeroporto-aviao',
    'informacoes-direcoes',
    'passeios-parque',
    'transporte-transito',
    'viagem-hospedagem',
  ]);
});

test('THM-R12b: ids são únicos', () => {
  const ids = MOBILITY_THEMES.map((theme) => theme.id);
  assert.equal(new Set(ids).size, ids.length, 'ids duplicados no lote de mobilidade');
});

test('THM-R12b: todos os temas têm group mobilidade e assetStatus emoji-first', () => {
  for (const theme of MOBILITY_THEMES) {
    assert.equal(theme.group, 'mobilidade', `${theme.id} com group errado`);
    assert.equal(theme.assetStatus, 'emoji-first', `${theme.id} com assetStatus errado`);
  }
});

test('THM-R03/THM-R12b: cada tema tem 3 a 5 seções e pelo menos 12 itens EN-PT', () => {
  for (const theme of MOBILITY_THEMES) {
    assert.ok(
      theme.sections.length >= 3 && theme.sections.length <= 5,
      `${theme.id} deve ter de 3 a 5 seções, tem ${theme.sections.length}`,
    );
    const totalItems = theme.sections.reduce((sum, s) => sum + s.items.length, 0);
    assert.ok(totalItems >= 12, `${theme.id} tem menos de 12 itens`);
    for (const themeSection of theme.sections) {
      assert.ok(themeSection.id.trim(), `${theme.id} seção sem id`);
      assert.ok(themeSection.title.trim(), `${theme.id}/${themeSection.id} seção sem título`);
      assert.ok(themeSection.items.length > 0, `${theme.id}/${themeSection.id} seção vazia`);
    }
  }
});

test('THM-R03: campos editoriais não vazios (title, subtitle, emoji, gradientClass)', () => {
  for (const theme of MOBILITY_THEMES) {
    assert.ok(theme.title.trim(), `${theme.id} sem título`);
    assert.ok(theme.subtitle.trim(), `${theme.id} sem subtítulo`);
    assert.ok(theme.emoji.trim(), `${theme.id} sem emoji`);
    assert.ok(theme.gradientClass.trim(), `${theme.id} sem gradientClass`);
    for (const themeSection of theme.sections) {
      for (const entry of themeSection.items) {
        assert.ok(entry.en.trim(), `${theme.id} item sem inglês`);
        assert.ok(entry.pt.trim(), `${theme.id}/${entry.en} sem tradução`);
        assert.ok(entry.emoji.trim(), `${theme.id}/${entry.en} sem emoji`);
      }
    }
  }
});

test('THM-R13: todo item define kind explícito válido e predominam actions/expressions', () => {
  for (const theme of MOBILITY_THEMES) {
    let actionsOrExpressions = 0;
    let total = 0;
    for (const themeSection of theme.sections) {
      for (const entry of themeSection.items) {
        total += 1;
        assert.ok(entry.kind, `${theme.id}/${entry.en} sem kind explícito`);
        assert.ok(
          VALID_KINDS.includes(entry.kind as ThemeItemKind),
          `${theme.id}/${entry.en} kind inválido: ${entry.kind}`,
        );
        if (entry.kind === 'action' || entry.kind === 'expression') {
          actionsOrExpressions += 1;
        }
      }
    }
    assert.ok(
      actionsOrExpressions / total > 0.5,
      `${theme.id} deve priorizar ações e expressões (${actionsOrExpressions}/${total})`,
    );
  }
});

test('THM-R03: cada tema tem pelo menos 3 exemplos naturais EN-PT', () => {
  for (const theme of MOBILITY_THEMES) {
    assert.ok(theme.examples.length >= 3, `${theme.id} tem menos de 3 exemplos`);
    for (const ex of theme.examples) {
      assert.ok(ex.en.trim(), `${theme.id} exemplo sem inglês`);
      assert.ok(ex.pt.trim(), `${theme.id} exemplo sem português`);
    }
  }
});

test('THM-R06: cada tema tem practicePrompt útil em inglês', () => {
  for (const theme of MOBILITY_THEMES) {
    assert.ok(theme.practicePrompt.trim(), `${theme.id} sem practicePrompt`);
    assert.ok(
      /^[\x00-\x7F]*$/.test(theme.practicePrompt),
      `${theme.id} practicePrompt deve estar em inglês`,
    );
  }
});

test('THM-R14: cada tema tem ao menos 1 mini-diálogo de 4 a 8 falas com dois ou mais interlocutores', () => {
  for (const theme of MOBILITY_THEMES) {
    assert.ok(theme.dialogues && theme.dialogues.length >= 1, `${theme.id} sem diálogo`);
    for (const dialogue of theme.dialogues ?? []) {
      assert.ok(dialogue.id.trim(), `${theme.id} diálogo sem id`);
      assert.ok(dialogue.title.trim(), `${theme.id}/${dialogue.id} diálogo sem título`);
      assert.ok(
        dialogue.lines.length >= 4 && dialogue.lines.length <= 8,
        `${theme.id}/${dialogue.id} deve ter de 4 a 8 falas, tem ${dialogue.lines.length}`,
      );
      const speakers = new Set(dialogue.lines.map((line) => line.speaker));
      assert.ok(speakers.size >= 2, `${theme.id}/${dialogue.id} precisa de ao menos dois interlocutores`);
      for (const line of dialogue.lines) {
        assert.ok(line.speaker.trim(), `${theme.id}/${dialogue.id} fala sem interlocutor`);
        assert.ok(line.en.trim(), `${theme.id}/${dialogue.id} fala sem inglês`);
        assert.ok(line.pt.trim(), `${theme.id}/${dialogue.id} fala sem português`);
      }
    }
  }
});

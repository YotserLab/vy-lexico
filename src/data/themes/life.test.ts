import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import type { ThemeItemKind } from '../studyThemes';
import { LIFE_THEMES } from './life';

const EXPECTED_IDS = [
  'familia-visitas',
  'igreja-fe',
  'solidariedade-voluntariado',
  'tecnologia-comunicacao',
  'clima-tempo',
  'falsos-cognatos',
  'numeros-datas-horas',
  'sentimentos-emocoes',
  'small-talk-telefonema',
] as const;

const VALID_KINDS: readonly ThemeItemKind[] = ['object', 'action', 'expression'];

const allItems = (themeIndex: number) =>
  LIFE_THEMES[themeIndex].sections.flatMap((themeSection) => themeSection.items);

describe('life themes editorial batch', () => {
  // THM-R12e: o grupo Relações e vida prática contém exatamente os nove ids editoriais do lote.
  test('THM-R12e: contém exatamente os nove temas de relações e vida prática', () => {
    assert.deepEqual(
      LIFE_THEMES.map((theme) => theme.id),
      EXPECTED_IDS,
      'ids e ordem editorial do lote',
    );
  });

  // THM-R12e/THM-R15: todos usam o grupo relacoes; THM-R10 permite emoji-first sem recortes.
  test('THM-R12e: todos usam group relacoes e assetStatus emoji-first', () => {
    for (const theme of LIFE_THEMES) {
      assert.equal(theme.group, 'relacoes', `${theme.id} fora do grupo relacoes`);
      assert.equal(theme.assetStatus, 'emoji-first', `${theme.id} deveria ser emoji-first`);
      assert.ok(theme.title.trim(), `${theme.id} sem título`);
      assert.ok(theme.subtitle.trim(), `${theme.id} sem subtítulo`);
      assert.ok(theme.emoji.trim(), `${theme.id} sem emoji`);
      assert.match(theme.gradientClass, /^from-.+ to-.+$/, `${theme.id} sem gradiente adequado`);
    }
  });

  test('THM-R12e: ids de tema e seção são únicos dentro do lote', () => {
    const themeIds = LIFE_THEMES.map((theme) => theme.id);
    assert.equal(new Set(themeIds).size, themeIds.length, 'ids de temas únicos');

    for (const theme of LIFE_THEMES) {
      const sectionIds = theme.sections.map((themeSection) => themeSection.id);
      assert.equal(new Set(sectionIds).size, sectionIds.length, `${theme.id} com seções duplicadas`);
    }
  });

  // THM-R13 junto à densidade de THM-R03: cada tema tem 3-5 seções significativas e pelo menos 12 itens.
  test('THM-R13: cada tema tem 3-5 seções e pelo menos 12 itens EN-PT', () => {
    for (const theme of LIFE_THEMES) {
      assert.ok(theme.sections.length >= 3, `${theme.id} tem menos de 3 seções`);
      assert.ok(theme.sections.length <= 5, `${theme.id} tem mais de 5 seções`);
      assert.ok(allItems(LIFE_THEMES.indexOf(theme)).length >= 12, `${theme.id} tem menos de 12 itens`);

      for (const themeSection of theme.sections) {
        assert.ok(themeSection.title.trim(), `${theme.id}/${themeSection.id} sem título`);
        assert.ok(themeSection.items.length > 0, `${theme.id}/${themeSection.id} vazia`);
      }
    }
  });

  // THM-R13: kind é obrigatório e explícito neste lote; ações/expressões são predominantes.
  test('THM-R13: todo item define kind válido e o lote prioriza ações e expressões', () => {
    for (const theme of LIFE_THEMES) {
      const entries = theme.sections.flatMap((themeSection) => themeSection.items);
      assert.ok(entries.length >= 12, `${theme.id} sem densidade mínima`);

      for (const entry of entries) {
        assert.notEqual(entry.kind, undefined, `${theme.id}/${entry.en} sem kind explícito`);
        assert.ok(VALID_KINDS.includes(entry.kind as ThemeItemKind), `${theme.id}/${entry.en} kind inválido`);
        assert.ok(entry.en.trim(), `${theme.id} item sem inglês`);
        assert.ok(entry.pt.trim(), `${theme.id}/${entry.en} sem português`);
        assert.ok(entry.emoji.trim(), `${theme.id}/${entry.en} sem emoji`);
      }

      const practicalEntries = entries.filter((entry) => entry.kind === 'action' || entry.kind === 'expression');
      assert.ok(practicalEntries.length / entries.length > 0.5, `${theme.id} não prioriza ações/expressões`);
    }
  });

  test('THM-R06/THM-R12e: cada tema tem pelo menos três exemplos naturais EN-PT', () => {
    for (const theme of LIFE_THEMES) {
      assert.ok(theme.examples.length >= 3, `${theme.id} tem menos de 3 exemplos`);
      for (const entry of theme.examples) {
        assert.ok(entry.en.trim(), `${theme.id} exemplo sem inglês`);
        assert.ok(entry.pt.trim(), `${theme.id}/${entry.en} exemplo sem tradução`);
      }
    }
  });

  test('THM-R06/THM-R12e: cada tema tem practicePrompt útil em inglês', () => {
    for (const theme of LIFE_THEMES) {
      assert.ok(theme.practicePrompt.trim().length > 80, `${theme.id} practicePrompt curto demais`);
      assert.match(theme.practicePrompt, /\b(Act as|Correct|correct|English)\b/, `${theme.id} practicePrompt sem instrução em inglês`);
    }
  });

  // THM-R14: cada tema tem mini-diálogo situacional de 4-8 falas e ao menos dois interlocutores.
  test('THM-R14: cada tema tem mini-diálogo com forma editorial válida', () => {
    for (const theme of LIFE_THEMES) {
      assert.ok(theme.dialogues?.length, `${theme.id} sem diálogos`);
      for (const themeDialogue of theme.dialogues ?? []) {
        assert.ok(themeDialogue.id.trim(), `${theme.id} diálogo sem id`);
        assert.ok(themeDialogue.title.trim(), `${theme.id}/${themeDialogue.id} sem título`);
        assert.ok(themeDialogue.lines.length >= 4, `${theme.id}/${themeDialogue.id} com menos de 4 falas`);
        assert.ok(themeDialogue.lines.length <= 8, `${theme.id}/${themeDialogue.id} com mais de 8 falas`);

        const speakers = new Set(themeDialogue.lines.map((line) => line.speaker));
        assert.ok(speakers.size >= 2, `${theme.id}/${themeDialogue.id} sem dois interlocutores`);

        for (const line of themeDialogue.lines) {
          assert.ok(line.speaker.trim(), `${theme.id}/${themeDialogue.id} fala sem interlocutor`);
          assert.ok(line.en.trim(), `${theme.id}/${themeDialogue.id} fala sem inglês`);
          assert.ok(line.pt.trim(), `${theme.id}/${themeDialogue.id} fala sem tradução`);
        }
      }
    }
  });

  // TCG-R02: em falsos cognatos, todo item precisa de note dizendo o que parece em PT vs. o que é.
  test('TCG-R02: todo item de falsos-cognatos tem note não vazio', () => {
    const falseFriends = LIFE_THEMES.find((theme) => theme.id === 'falsos-cognatos');
    assert.ok(falseFriends, 'tema falsos-cognatos ausente');

    for (const themeSection of falseFriends.sections) {
      for (const entry of themeSection.items) {
        assert.ok(entry.note?.trim(), `falsos-cognatos/${entry.en} sem note (TCG-R02)`);
      }
    }
  });
});

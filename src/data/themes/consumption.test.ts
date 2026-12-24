import { describe, expect, it } from 'vitest';
import { CONSUMPTION_THEMES } from './consumption';

const VALID_KINDS = new Set(['object', 'action', 'expression']);

describe('consumption themes', () => {
  // THM-R12c: o lote consumo publica exatamente os quatro temas editoriais previstos.
  it('contains exactly the four expected theme ids (THM-R12c)', () => {
    expect(CONSUMPTION_THEMES.map((theme) => theme.id)).toEqual([
      'restaurante-refeicoes',
      'compras-servicos',
      'dinheiro-banco-documentos',
      'cidade-servicos',
    ]);
  });

  it('has unique theme ids (THM-R12c)', () => {
    const ids = CONSUMPTION_THEMES.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // THM-R12c: todos os temas do lote pertencem ao grupo consumo e usam assets emoji-first.
  it('uses group consumo and assetStatus emoji-first for every theme (THM-R12c)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      expect(theme.group).toBe('consumo');
      expect(theme.assetStatus).toBe('emoji-first');
    }
  });

  it('provides title, subtitle, emoji and gradientClass for every theme (THM-R12c)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      expect(theme.title.length).toBeGreaterThan(0);
      expect(theme.subtitle.length).toBeGreaterThan(0);
      expect(theme.emoji.length).toBeGreaterThan(0);
      expect(theme.gradientClass).toMatch(/^from-\S+ to-\S+$/);
    }
  });

  // THM-R13: cada tema tem 3-5 seções significativas e pelo menos 12 itens EN-PT.
  it('has at least 12 items per theme in 3 to 5 sections (THM-R13)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      expect(theme.sections.length).toBeGreaterThanOrEqual(3);
      expect(theme.sections.length).toBeLessThanOrEqual(5);
      const totalItems = theme.sections.reduce((sum, section) => sum + section.items.length, 0);
      expect(totalItems).toBeGreaterThanOrEqual(12);
    }
  });

  // THM-R13: todo item declara kind explícito e válido; a maioria é action/expression.
  it('sets an explicit valid kind on every item, mostly action/expression (THM-R13)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      const items = theme.sections.flatMap((section) => section.items);
      for (const item of items) {
        expect(item.kind, `${theme.id}: "${item.en}" missing kind`).toBeDefined();
        expect(VALID_KINDS.has(item.kind as string), `${theme.id}: "${item.en}" invalid kind`).toBe(true);
        expect(item.en.length).toBeGreaterThan(0);
        expect(item.pt.length).toBeGreaterThan(0);
      }
      const nonObjectCount = items.filter((item) => item.kind !== 'object').length;
      expect(nonObjectCount, `${theme.id} should be mostly action/expression`).toBeGreaterThan(items.length / 2);
    }
  });

  // THM-R06: cada tema traz pelo menos 3 exemplos naturais EN-PT.
  it('provides at least 3 natural examples per theme (THM-R06)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      expect(theme.examples.length).toBeGreaterThanOrEqual(3);
      for (const example of theme.examples) {
        expect(example.en.length).toBeGreaterThan(0);
        expect(example.pt.length).toBeGreaterThan(0);
      }
    }
  });

  // THM-R14: cada tema tem ao menos um mini-diálogo com 4-8 linhas e dois ou mais falantes.
  it('provides at least one dialogue with 4-8 lines and multiple speakers per theme (THM-R14)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      expect(theme.dialogues, `${theme.id} missing dialogues`).toBeDefined();
      expect(theme.dialogues!.length).toBeGreaterThanOrEqual(1);
      for (const dialogue of theme.dialogues!) {
        expect(dialogue.lines.length, `${theme.id}/${dialogue.id} line count`).toBeGreaterThanOrEqual(4);
        expect(dialogue.lines.length, `${theme.id}/${dialogue.id} line count`).toBeLessThanOrEqual(8);
        const speakers = new Set(dialogue.lines.map((line) => line.speaker));
        expect(speakers.size, `${theme.id}/${dialogue.id} needs at least two speakers`).toBeGreaterThanOrEqual(2);
        for (const line of dialogue.lines) {
          expect(line.en.length).toBeGreaterThan(0);
          expect(line.pt.length).toBeGreaterThan(0);
        }
      }
    }
  });

  // THM-R06: practicePrompt útil, em inglês, orientando a prática.
  it('provides a useful English practicePrompt per theme (THM-R06)', () => {
    for (const theme of CONSUMPTION_THEMES) {
      expect(theme.practicePrompt.length).toBeGreaterThan(50);
      expect(theme.practicePrompt).toMatch(/[Cc]orrect/);
    }
  });
});

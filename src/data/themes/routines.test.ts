import { describe, it, expect } from 'vitest';
import { ROUTINE_THEMES } from './routines';
import { themeAssetSlug } from '../studyThemes';

// THM-R12a: lote editorial de rotinas com ids exatos e metadados de grupo/asset.
// THM-R13: kind explícito e válido em todos os itens.
// THM-R14: requisitos editoriais mínimos — 12+ itens, 3+ exemplos, diálogo, practicePrompt.

const EXPECTED_IDS = [
  'rotina-diaria',
  'higiene-pessoal',
  'tarefas-domesticas',
  'trabalho',
  'escola-estudo',
  'lazer-brincadeiras',
  'academia-esportes',
  'trabalho-moderno',
] as const;

const VALID_KINDS = new Set(['action', 'expression', 'object']);

describe('ROUTINE_THEMES — THM-R12a (estrutura do lote)', () => {
  it('contém exatamente os 8 ids editoriais previstos', () => {
    expect(ROUTINE_THEMES.map((theme) => theme.id)).toEqual([...EXPECTED_IDS]);
  });

  it('todos os temas têm group rotinas e assetStatus emoji-first', () => {
    for (const theme of ROUTINE_THEMES) {
      expect(theme.group).toBe('rotinas');
      expect(theme.assetStatus).toBe('emoji-first');
    }
  });

  it('ids e slugs de asset são únicos', () => {
    const ids = ROUTINE_THEMES.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
    const slugs = ROUTINE_THEMES.map((theme) => themeAssetSlug(theme.id));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('cada tema tem metadados não vazios (título, subtítulo, emoji, gradiente)', () => {
    for (const theme of ROUTINE_THEMES) {
      expect(theme.title.trim().length).toBeGreaterThan(0);
      expect(theme.subtitle.trim().length).toBeGreaterThan(0);
      expect(theme.emoji.trim().length).toBeGreaterThan(0);
      expect(theme.gradientClass.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('ROUTINE_THEMES — THM-R13 (itens e kind editorial)', () => {
  it('cada tema tem pelo menos 12 itens EN-PT', () => {
    for (const theme of ROUTINE_THEMES) {
      const total = theme.sections.reduce((acc, themeSection) => acc + themeSection.items.length, 0);
      expect(total, theme.id).toBeGreaterThanOrEqual(12);
    }
  });

  it('cada tema organiza itens em 3 a 5 seções significativas', () => {
    for (const theme of ROUTINE_THEMES) {
      expect(theme.sections.length, theme.id).toBeGreaterThanOrEqual(3);
      expect(theme.sections.length, theme.id).toBeLessThanOrEqual(5);
      for (const themeSection of theme.sections) {
        expect(themeSection.items.length).toBeGreaterThan(0);
        expect(themeSection.title.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('todo item tem EN/PT/emoji não vazios e kind explícito válido', () => {
    for (const theme of ROUTINE_THEMES) {
      for (const themeSection of theme.sections) {
        for (const item of themeSection.items) {
          expect(item.en.trim().length, `${theme.id}: ${item.en}`).toBeGreaterThan(0);
          expect(item.pt.trim().length, `${theme.id}: ${item.en}`).toBeGreaterThan(0);
          expect(item.emoji.trim().length, `${theme.id}: ${item.en}`).toBeGreaterThan(0);
          expect(item.kind, `${theme.id}: ${item.en} sem kind explícito`).toBeDefined();
          expect(VALID_KINDS.has(item.kind as string), `${theme.id}: ${item.en}`).toBe(true);
        }
      }
    }
  });
});

describe('ROUTINE_THEMES — THM-R14 (exemplos, diálogos e practice prompt)', () => {
  it('cada tema tem pelo menos 3 exemplos EN-PT não vazios', () => {
    for (const theme of ROUTINE_THEMES) {
      expect(theme.examples.length, theme.id).toBeGreaterThanOrEqual(3);
      for (const example of theme.examples) {
        expect(example.en.trim().length).toBeGreaterThan(0);
        expect(example.pt.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('cada tema tem practicePrompt em inglês não vazio', () => {
    for (const theme of ROUTINE_THEMES) {
      expect(theme.practicePrompt.trim().length, theme.id).toBeGreaterThan(20);
    }
  });

  it('cada tema tem ao menos 1 diálogo com 4-8 linhas e 2+ falantes', () => {
    for (const theme of ROUTINE_THEMES) {
      expect(theme.dialogues, theme.id).toBeDefined();
      expect(theme.dialogues!.length, theme.id).toBeGreaterThanOrEqual(1);
      for (const dialogue of theme.dialogues!) {
        expect(dialogue.lines.length, `${theme.id}/${dialogue.id}`).toBeGreaterThanOrEqual(4);
        expect(dialogue.lines.length, `${theme.id}/${dialogue.id}`).toBeLessThanOrEqual(8);
        const speakers = new Set(dialogue.lines.map((line) => line.speaker));
        expect(speakers.size, `${theme.id}/${dialogue.id}`).toBeGreaterThanOrEqual(2);
        for (const line of dialogue.lines) {
          expect(line.en.trim().length).toBeGreaterThan(0);
          expect(line.pt.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});

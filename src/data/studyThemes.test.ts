import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import {
  countThemeItems,
  getStudyTheme,
  getThemeItemImagePath,
  getThemeMainImagePath,
  getThemeSpriteImagePath,
  STUDY_THEMES,
  themeAssetSlug,
} from './studyThemes';

test('THM-R01: central temática inclui os temas essenciais pedidos', () => {
  const ids = new Set(STUDY_THEMES.map((theme) => theme.id));
  for (const id of [
    'corpo-externo',
    'corpo-interno',
    'cores',
    'casa',
    'animais',
    'transportes',
    'profissoes',
    'frutas',
    'verduras-legumes',
    'comidas',
    'bebidas',
  ]) {
    assert.ok(ids.has(id), `tema ausente: ${id}`);
  }
  assert.ok(STUDY_THEMES.length >= 10, 'central tem pelo menos 10 temas');
});

test('THM-R03: todo tema tem seções e pelo menos 12 itens EN-PT', () => {
  for (const theme of STUDY_THEMES) {
    assert.ok(theme.sections.length > 0, `${theme.id} sem seções`);
    assert.ok(countThemeItems(theme) >= 12, `${theme.id} tem menos de 12 itens`);
    for (const themeSection of theme.sections) {
      for (const entry of themeSection.items) {
        assert.ok(entry.en.trim(), `${theme.id} item sem inglês`);
        assert.ok(entry.pt.trim(), `${theme.id}/${entry.en} sem tradução`);
        assert.ok(entry.emoji.trim(), `${theme.id}/${entry.en} sem visual`);
      }
    }
  }
});

test('THM-R02: ids são únicos e temas podem ser encontrados por slug', () => {
  const ids = STUDY_THEMES.map((theme) => theme.id);
  assert.equal(new Set(ids).size, ids.length, 'ids de temas únicos');
  const colors = getStudyTheme('cores');
  assert.ok(colors, 'tema cores encontrado por id');
});

test('THM-R07: prompts de geração de imagem ficam documentados fora da interface do app', () => {
  const promptsPath = join(process.cwd(), 'tools', 'themes', 'PROMPTS_SPRITES_TEMAS.md');
  assert.ok(existsSync(promptsPath), 'documento operacional de prompts ausente');
  const document = readFileSync(promptsPath, 'utf8');
  assert.ok(document.includes('Sprite de vocabulário'), 'documento sem prompts de sprite');
  assert.ok(document.includes('Imagem principal'), 'documento sem prompts de imagem principal');
  assert.ok(document.includes('red, blue, green'), 'documento não lista termos de cores');
});

test('THM-R06: todo tema tem exemplos EN-PT e prompt de prática', () => {
  for (const theme of STUDY_THEMES) {
    assert.ok(theme.examples.length >= 3, `${theme.id} tem menos de 3 exemplos`);
    assert.ok(theme.practicePrompt.trim().length > 20, `${theme.id} sem prompt de prática`);
    for (const entry of theme.examples) {
      assert.ok(entry.en.trim(), `${theme.id} exemplo sem inglês`);
      assert.ok(entry.pt.trim(), `${theme.id}/${entry.en} exemplo sem tradução`);
    }
  }
});



test('THM-R09: helper gera slugs e caminhos estáveis dos assets temáticos', () => {
  assert.equal(themeAssetSlug('ice cream'), 'ice-cream');
  assert.equal(themeAssetSlug('belly button'), 'belly-button');
  assert.equal(getThemeItemImagePath('frutas', 'passion fruit'), '/img/themes/frutas/items/passion-fruit.webp');
  assert.equal(getThemeMainImagePath('cores'), '/img/themes/cores/main.webp');
  assert.equal(getThemeSpriteImagePath('casa'), '/img/themes/casa/sprite.webp');
});

test('THM-R09: todo tema tem main, sprite e um recorte webp por item na ordem editorial', () => {
  let totalItems = 0;
  for (const theme of STUDY_THEMES) {
    const themeDir = join(process.cwd(), 'public', 'img', 'themes', theme.id);
    assert.ok(existsSync(join(themeDir, 'main.jpg')), `${theme.id} sem main.jpg`);
    assert.ok(existsSync(join(themeDir, 'sprite.jpg')), `${theme.id} sem sprite.jpg`);
    assert.ok(existsSync(join(themeDir, 'manifest.json')), `${theme.id} sem manifest.json`);

    const expectedItems = theme.sections.flatMap((themeSection) => themeSection.items);
    const manifest = JSON.parse(readFileSync(join(themeDir, 'manifest.json'), 'utf8')) as {
      itemCount: number;
      items: Array<{ item: string; file: string }>;
    };
    assert.equal(manifest.itemCount, expectedItems.length, `${theme.id} contagem do manifesto`);
    assert.deepEqual(
      manifest.items.map((entry) => entry.item),
      expectedItems.map((entry) => entry.en),
      `${theme.id} ordem dos recortes`,
    );

    for (const entry of expectedItems) {
      const imagePath = join(themeDir, 'items', `${themeAssetSlug(entry.en)}.webp`);
      assert.ok(existsSync(imagePath), `${theme.id}/${entry.en} sem recorte ${imagePath}`);
    }
    totalItems += expectedItems.length;
  }
  assert.equal(totalItems, 269, 'cobertura completa dos 269 termos temáticos');
});

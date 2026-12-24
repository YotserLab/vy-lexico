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
  getThemeItemKind,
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

const EXPECTED_GROUP_IDS = {
  visual: [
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
    'roupas-calcados',
  ],
  rotinas: [
    'rotina-diaria',
    'higiene-pessoal',
    'tarefas-domesticas',
    'trabalho',
    'escola-estudo',
    'lazer-brincadeiras',
    'academia-esportes',
    'trabalho-moderno',
  ],
  mobilidade: [
    'transporte-transito',
    'passeios-parque',
    'viagem-hospedagem',
    'informacoes-direcoes',
    'aeroporto-aviao',
  ],
  consumo: [
    'restaurante-refeicoes',
    'compras-servicos',
    'dinheiro-banco-documentos',
    'cidade-servicos',
  ],
  saude: ['emergencias', 'hospital-saude', 'farmacia-remedios'],
  relacoes: [
    'familia-visitas',
    'igreja-fe',
    'solidariedade-voluntariado',
    'tecnologia-comunicacao',
    'clima-tempo',
    'falsos-cognatos',
    'numeros-datas-horas',
    'sentimentos-emocoes',
    'small-talk-telefonema',
  ],
} as const;

test('THM-R12/THM-R15/TCG-R01: catálogo completo registra os 41 temas nos seis grupos editoriais', () => {
  assert.equal(STUDY_THEMES.length, 41, 'catálogo deve ter 12 visuais + 29 editoriais');
  for (const [group, expectedIds] of Object.entries(EXPECTED_GROUP_IDS)) {
    const actualIds = STUDY_THEMES.filter((theme) => theme.group === group).map((theme) => theme.id);
    assert.deepEqual(actualIds, expectedIds, `grupo ${group} fora da ordem ou incompleto`);
  }
  const routine = getStudyTheme('rotina-diaria');
  assert.ok(routine, 'URL direta /temas/rotina-diaria depende do registro por slug');
  assert.equal(routine.group, 'rotinas');
});

test('THM-R12/THM-R13/THM-R14/TCG-R01: os 29 temas editoriais são emoji-first, têm kind e mini-diálogos', () => {
  const editorialThemes = STUDY_THEMES.filter((theme) => theme.group !== 'visual');
  assert.equal(editorialThemes.length, 29, 'expansão editorial deve ter 29 temas');
  for (const theme of editorialThemes) {
    assert.equal(theme.assetStatus, 'emoji-first', `${theme.id} deveria ser emoji-first`);
    assert.ok(theme.dialogues && theme.dialogues.length >= 1, `${theme.id} sem mini-diálogo`);
    for (const dialogue of theme.dialogues ?? []) {
      assert.ok(dialogue.lines.length >= 4, `${theme.id}/${dialogue.id} com menos de 4 falas`);
      assert.ok(dialogue.lines.length <= 8, `${theme.id}/${dialogue.id} com mais de 8 falas`);
      assert.ok(new Set(dialogue.lines.map((line) => line.speaker)).size >= 2, `${theme.id}/${dialogue.id} sem 2 falantes`);
    }
    for (const entry of theme.sections.flatMap((themeSection) => themeSection.items)) {
      assert.ok(entry.kind, `${theme.id}/${entry.en} sem kind explícito`);
    }
  }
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

test('THM-R09: temas generated têm main, sprite e um recorte webp por item na ordem editorial', () => {
  let totalItems = 0;
  for (const theme of STUDY_THEMES.filter((entry) => entry.assetStatus === 'generated')) {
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


test('THM-R13/TCG-R01: temas visuais usam grupo visual, assets gerados ou emoji-first e kind object por default', () => {
  for (const theme of STUDY_THEMES.filter((entry) => entry.group === 'visual')) {
    assert.ok(
      theme.assetStatus === 'generated' || theme.assetStatus === 'emoji-first',
      `${theme.id} assetStatus inválido para tema visual`,
    );
    for (const entry of theme.sections.flatMap((themeSection) => themeSection.items)) {
      assert.equal(getThemeItemKind(entry), 'object', `${theme.id}/${entry.en} deveria usar kind object por default`);
    }
  }
});

test('THM-R09: slug de asset normaliza frases, apostrofos e pontuação', () => {
  assert.equal(themeAssetSlug("I'm lost"), 'im-lost');
  assert.equal(themeAssetSlug('It’s raining!'), 'its-raining');
  assert.equal(themeAssetSlug('a table for two'), 'a-table-for-two');
});

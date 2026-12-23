import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'vitest';
import {
  buildRobotsTxt,
  buildSitemapXml,
  encodePng,
  renderSocialImagePixels,
  writeSeoArtifacts,
} from './seoArtifacts';
import type { SeoRoute } from '../../src/data/seoRoutes';

const ROUTES: SeoRoute[] = [
  { path: '/', kind: 'home', title: 'Home', description: 'd' },
  { path: '/dicionario', kind: 'dictionary', title: 'D', description: 'd' },
  { path: '/dicionario/indice/a', kind: 'dictionary-letter', title: 'A', description: 'd' },
  { path: '/temas', kind: 'themes', title: 'T', description: 'd' },
  { path: '/temas/cores', kind: 'theme', title: 'C', description: 'd' },
  { path: '/verbos-passado', kind: 'past-verbs', title: 'V', description: 'd' },
];

const tmpDirs: string[] = [];
afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

test('SEO-R07: robots permite público, bloqueia só /api/ e cita sitemap absoluto', () => {
  const robots = buildRobotsTxt('https://ex.com');
  assert.ok(robots.includes('Allow: /'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://ex.com/sitemap.xml'));
  assert.ok(!robots.includes('/estudar'), 'áreas internas seguem rastreáveis');
});

test('SEO-R08/SEO-R09: sitemap lista só rotas públicas com loc absoluto e lastmod', () => {
  const xml = buildSitemapXml(
    [...ROUTES, { path: '/estudar', kind: 'home', title: 'x', description: 'x' }],
    'https://ex.com',
    '2026-12-23',
  );
  for (const expected of [
    'https://ex.com/',
    'https://ex.com/dicionario',
    'https://ex.com/dicionario/indice/a',
    'https://ex.com/temas',
    'https://ex.com/temas/cores',
    'https://ex.com/verbos-passado',
  ]) {
    assert.ok(xml.includes(`<loc>${expected}</loc>`), expected);
  }
  assert.ok(!xml.includes('/estudar'));
  assert.ok((xml.match(/<lastmod>2026-12-23<\/lastmod>/g) ?? []).length >= 6);
});

test('SEO-R08: writeSeoArtifacts grava robots.txt e sitemap.xml no dist', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-art-'));
  tmpDirs.push(dir);
  writeSeoArtifacts(dir, ROUTES, {
    siteUrl: 'https://ex.com',
    lastmod: '2026-12-23',
  });
  assert.ok(fs.existsSync(path.join(dir, 'robots.txt')));
  assert.ok(fs.existsSync(path.join(dir, 'sitemap.xml')));
});

test('SEO-R06: imagem social padrão é PNG 1200x630 válido', () => {
  const png = Buffer.from(encodePng(1200, 630, renderSocialImagePixels()));
  assert.equal(png[0], 0x89);
  assert.equal(png[1], 0x50); // 'P'
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  assert.equal(width, 1200);
  assert.equal(height, 630);
});

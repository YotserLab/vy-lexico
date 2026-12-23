import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { SeoRoute } from '../../src/data/seoRoutes';
import { INTERNAL_PATHS, resolveSiteUrl } from '../../src/data/seoRoutes';
import { escapeHtml } from './staticContent';

/**
 * Artefatos de SEO gerados no build — SEO-R07/SEO-R08/SEO-R09/SEO-R11.
 *
 * robots.txt libera as rotas públicas e bloqueia só /api/ (as áreas internas
 * seguem rastreáveis para o noindex ser lido); sitemap.xml lista apenas rotas
 * públicas existentes com lastmod da data do build; og-default.png é a imagem
 * social padrão 1200x630 usada por todas as rotas.
 */

// SEO-R07: bloqueio apenas de /api/ + linha Sitemap absoluta
export function buildRobotsTxt(siteUrl: string): string {
  const base = resolveSiteUrl({ SITE_URL: siteUrl });
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

// SEO-R08/SEO-R09: sitemap lista só rotas públicas existentes; internas e desconhecidas ficam fora
export function buildSitemapXml(
  routes: readonly SeoRoute[],
  siteUrl: string,
  lastmod: string,
): string {
  const base = resolveSiteUrl({ SITE_URL: siteUrl });
  const urls = routes
    .filter(
      (route) =>
        !(INTERNAL_PATHS as readonly string[]).includes(route.path),
    )
    .map(
      (route) =>
        `  <url>\n    <loc>${escapeHtml(`${base}${route.path}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function writeSeoArtifacts(
  distDir: string,
  routes: readonly SeoRoute[],
  options: { siteUrl?: string; lastmod?: string } = {},
): { readonly robotsPath: string; readonly sitemapPath: string } {
  const base = resolveSiteUrl({
    SITE_URL: options.siteUrl ?? process.env.SITE_URL,
  });
  const lastmod = options.lastmod ?? new Date().toISOString().slice(0, 10);

  const robotsPath = path.join(distDir, 'robots.txt');
  const sitemapPath = path.join(distDir, 'sitemap.xml');
  fs.writeFileSync(robotsPath, buildRobotsTxt(base));
  fs.writeFileSync(sitemapPath, buildSitemapXml(routes, base, lastmod));
  return { robotsPath, sitemapPath };
}

/* ---------- og-default.png: PNG 1200x630 gerado sem dependências ---------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(new TextEncoder().encode(type), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

export function encodePng(
  width: number,
  height: number,
  rgba: Uint8Array,
): Uint8Array {
  const scanlines = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 4);
    scanlines[rowStart] = 0;
    scanlines.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowStart + 1);
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const idat = zlib.deflateSync(scanlines, { level: 9 });
  const total = signature.length + pngChunk('IHDR', ihdr).length + pngChunk('IDAT', idat).length + pngChunk('IEND', new Uint8Array(0)).length;
  const png = new Uint8Array(total);
  let offset = 0;
  for (const part of [
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', new Uint8Array(0)),
  ]) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

type Rgb = readonly [number, number, number];

function paint(
  rgba: Uint8Array,
  width: number,
  height: number,
  draw: (x: number, y: number) => Rgb | undefined,
): void {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = draw(x, y);
      if (!color) continue;
      const index = (y * width + x) * 4;
      rgba[index] = color[0];
      rgba[index + 1] = color[1];
      rgba[index + 2] = color[2];
      rgba[index + 3] = 255;
    }
  }
}

function inRoundedRect(
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
): boolean {
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return false;
  const cx = Math.min(Math.max(x, x0 + radius), x1 - radius - 1);
  const cy = Math.min(Math.max(y, y0 + radius), y1 - radius - 1);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

// SEO-R06: cartão social padrão 1200x630 — blocos geométricos da identidade do app
export function renderSocialImagePixels(
  width = 1200,
  height = 630,
): Uint8Array {
  const navy: Rgb = [15, 76, 129];
  const navyDark: Rgb = [11, 59, 102];
  const card: Rgb = [248, 250, 252];
  const ink: Rgb = [15, 23, 42];
  const slate: Rgb = [100, 116, 139];
  const accent: Rgb = [56, 132, 208];

  const rgba = new Uint8Array(width * height * 4);
  paint(rgba, width, height, (_x, y) => (y > height - 160 ? navyDark : navy));
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 90, 105, 780, 525, 28) ? card : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 140, 160, 260, 280, 18) ? navy : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 170, 190, 230, 250, 8) ? card : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 300, 175, 720, 235, 12) ? ink : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 300, 265, 640, 305, 10) ? slate : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 300, 325, 580, 365, 10) ? slate : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 140, 420, 360, 475, 14) ? accent : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 380, 420, 560, 475, 14) ? [203, 225, 245] : undefined,
  );
  paint(rgba, width, height, (x, y) =>
    inRoundedRect(x, y, 860, 180, 1090, 470, 26) ? navyDark : undefined,
  );
  paint(rgba, width, height, (x, y) => {
    const rows = [220, 285, 350, 415];
    for (let i = 0; i < rows.length; i += 1) {
      const w = i % 2 === 0 ? 170 : 120;
      if (inRoundedRect(x, y, 895, rows[i], 895 + w, rows[i] + 30, 8)) {
        return i === 0 ? accent : [148, 178, 205];
      }
    }
    return undefined;
  });
  return rgba;
}

export function writeSocialImage(filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.from(encodePng(1200, 630, renderSocialImagePixels())));
}

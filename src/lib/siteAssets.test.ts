import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));

describe('the favicon', () => {
  it('public/favicon.svg exists and is an SVG', () => {
    expect(exists('public/favicon.svg')).toBe(true);
    const svg = read('public/favicon.svg');
    expect(svg.trimStart().startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox');
    expect(svg).not.toMatch(/<script|href="http/i);
  });

  it('every layout links an icon that exists in public/', () => {
    for (const layout of ['src/layouts/Layout.astro']) {
      const link = read(layout).match(/<link rel="icon"[^>]*href="([^"]+)"/);
      expect(link, layout).not.toBeNull();
      expect(exists('public', link![1].replace(/^\//, '')), `${layout} -> ${link![1]}`).toBe(true);
    }
  });

  it('the structured data\'s logo is the same file', () => {
    expect(read('src/lib/seo/site.ts')).toContain('logo: `${siteUrl}/favicon.svg`');
  });
});

describe('the listing placeholder', () => {
  it('is DIG\'s own file in public/, and the gallery shows it for a listing with no photo', () => {
    expect(exists('public/images/listing-placeholder.svg')).toBe(true);
    const gallery = read('src/components/PropertyHeroGallery.tsx');
    expect(gallery).toContain("LISTING_PLACEHOLDER_IMAGE = '/images/listing-placeholder.svg'");
    expect(gallery).toMatch(/: \[LISTING_PLACEHOLDER_IMAGE\]/);
  });

  it('no page or component draws a stock-photo address (picsum.photos) as a fallback', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(astro|tsx?|jsx?|mjs|css)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
          if (read(rel).includes('picsum.photos')) hits.push(rel);
        }
      }
    };
    walk('src');
    expect(hits).toEqual([]);
  });
});

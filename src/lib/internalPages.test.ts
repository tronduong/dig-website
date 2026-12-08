import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { sitemapFilter } from '../../integrations/internalPages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const at = (...p: string[]) => path.join(ROOT, ...p);
const read = (...p: string[]) => fs.readFileSync(at(...p), 'utf8');

function walk(dir: string, into: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, into);
    else into.push(full);
  }
  return into;
}

describe('the sitemap', () => {
  it('astro.config.mjs uses this filter', () => {
    const config = read('astro.config.mjs');
    expect(config).toContain("from './integrations/internalPages.mjs'");
    expect(config).toMatch(/sitemap\(\{[^}]*filter:\s*sitemapFilter\b/);
  });

  const url = (p: string) => `https://duonginvestmentgroup.com${p}`;

  it('names none of the internal pages', () => {
    for (const p of ['/add-property', '/add-property/', '/om/inventory', '/om/compose', '/om', '/properties/x/om', '/api/market-data']) {
      expect(sitemapFilter(url(p)), p).toBe(false);
    }
  });

  it('keeps the public pages', () => {
    for (const p of ['/', '/properties', '/properties/ca-gardena-shoeteria', '/services/stnl-sales', '/contact']) {
      expect(sitemapFilter(url(p)), p).toBe(true);
    }
  });

  it('leaves /legal out (it is noindex), with or without the slash', () => {
    for (const p of ['/legal', '/legal/']) expect(sitemapFilter(url(p)), p).toBe(false);
  });

  it('keeps the rules it already had', () => {
    for (const p of ['/alternate-home-page', '/properties/x/detail']) {
      expect(sitemapFilter(url(p)), p).toBe(false);
    }
  });
});

describe('robots.txt', () => {
  const robots = read('public/robots.txt');

  it('does not disallow the OM page, so a crawler reads its noindex', () => {
    expect(robots).not.toMatch(/^\s*Disallow:\s*\/properties\/\*\/om\b/im);
  });

  it('keeps its other rules', () => {
    expect(robots).toMatch(/^Disallow: \/api\/$/m);
    expect(robots).toMatch(/^Disallow: \/properties\/\*\/detail$/m);
    expect(robots).toContain('Sitemap: https://duonginvestmentgroup.com/sitemap-index.xml');
  });
});

describe('nothing under /oms/ is served in a production build', () => {
  it('public/ holds no oms folder or file named oms', () => {
    expect(fs.existsSync(at('public/oms'))).toBe(false);
    const named = walk(at('public')).filter((f) => path.relative(at('public'), f).split(path.sep).includes('oms'));
    expect(named).toEqual([]);
  });
});

describe('the base standard on the shared layout', () => {
  it('Layout.astro puts a "Skip to content" link before everything else and gives it a target', () => {
    const layout = read('src/layouts/Layout.astro');
    const link = layout.indexOf('<a href="#main-content" class="dig-skip-link">Skip to content</a>');
    expect(link).toBeGreaterThan(-1);
    expect(link, 'before the navigation').toBeLessThan(layout.indexOf('<Navbar'));
    expect(layout).toMatch(/<main id="main-content" tabindex="-1"/);
    expect(layout).toContain(':focus-visible {');
    expect(layout).toMatch(/\.dig-skip-link:focus/);
  });
});

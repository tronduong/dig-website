import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LISTINGS_CACHE_CONTROL } from './listings';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'src');

function walk(dir: string, into: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, into);
    else into.push(full);
  }
  return into;
}
const rel = (f: string) => path.relative(ROOT, f).split(path.sep).join('/');
const sources = walk(SRC).filter((f) => /\.(ts|tsx|astro)$/.test(f) && !/\.test\.[cm]?[jt]sx?$/.test(f));

describe('LISTINGS_CACHE_CONTROL', () => {
  it('is fresh for 30 seconds, 30 more while it revalidates, and a day if drawing fails', () => {
    expect(LISTINGS_CACHE_CONTROL).toBe('s-maxage=30, stale-while-revalidate=30, stale-if-error=86400');
  });

  it('keeps a status no older than about a minute (fresh + revalidating window)', () => {
    const n = (name: string) => Number(new RegExp(`${name}=(\\d+)`).exec(LISTINGS_CACHE_CONTROL)?.[1]);
    expect(n('s-maxage') + n('stale-while-revalidate')).toBeLessThanOrEqual(60);
  });
});

const LISTINGS_READ = /\bshownListings?\b|\blookupOldAddress\b/;

describe('every page drawn from the listings sends it', () => {
  const pages = sources.filter((f) => rel(f).startsWith('src/pages/'));

  it('the scan found the pages drawn from the listings', () => {
    const readers = pages.filter((f) => LISTINGS_READ.test(fs.readFileSync(f, 'utf8')));
    expect(readers.map(rel).sort()).toEqual([
      'src/pages/[...path].astro',
      'src/pages/index.astro',
      'src/pages/properties/[id].astro',
      'src/pages/properties/index.astro',
      'src/pages/services/[slug].astro',
      'src/pages/sitemap-listings.xml.ts',
    ]);
  });

  it('each one sets Cache-Control from the constant, not a literal', () => {
    const problems: string[] = [];
    for (const f of pages) {
      const text = fs.readFileSync(f, 'utf8');
      if (!LISTINGS_READ.test(text)) continue;
      if (!/headers\.set\(\s*'Cache-Control',\s*LISTINGS_CACHE_CONTROL\s*\)/.test(text)) {
        problems.push(`${rel(f)} draws listings and does not set Cache-Control from LISTINGS_CACHE_CONTROL`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('no other file writes a cache number of its own', () => {
    const problems: string[] = [];
    for (const f of sources) {
      if (rel(f) === 'src/lib/listings.ts') continue;
      const text = fs.readFileSync(f, 'utf8');
      if (/\bs-maxage\b|\bstale-while-revalidate\b/.test(text)) problems.push(`${rel(f)} writes s-maxage / stale-while-revalidate`);
    }
    expect(problems).toEqual([]);
  });
});

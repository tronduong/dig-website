import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

interface Rule {
  source: string;
  destination: string;
  permanent: boolean;
}

const root = new URL('../../', import.meta.url);
const config = JSON.parse(fs.readFileSync(new URL('vercel.json', root), 'utf8')) as {
  trailingSlash?: boolean;
  redirects: Rule[];
};

function sourceMatches(source: string, path: string): boolean {
  const pattern = source
    .split('/')
    .map((part) => (part.startsWith(':') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');
  return new RegExp(`^${pattern}$`).test(path);
}

const PAGE_RULES: Array<[from: string, to: string]> = [
  ['/our-team', '/team'],
  ['/news-events', '/about'],
  ['/recent-closings', '/'],
  ['/recent-closings/:path*', '/'],
  ['/valuation', '/contact?intent=valuation'],
  ['/sitemap_index.xml', '/sitemap-index.xml'],
];

describe('the old site\'s page addresses are rules in vercel.json', () => {
  it.each(PAGE_RULES)('%s goes for good, straight to %s', (from, to) => {
    const rules = config.redirects.filter((rule) => rule.source === from);
    expect(rules).toHaveLength(1);
    expect(rules[0].destination).toBe(to);
    expect(rules[0].permanent).toBe(true);
  });

  it('a slash at the end is Vercel\'s own first hop (the two-hop claim rests on this setting)', () => {
    expect(config.trailingSlash).toBe(false);
  });

  it('no rule points at an address another rule redirects (no third hop)', () => {
    for (const rule of config.redirects) {
      for (const other of config.redirects) {
        expect(
          sourceMatches(other.source, rule.destination),
          `${rule.source} -> ${rule.destination} is redirected again by ${other.source}`,
        ).toBe(false);
      }
    }
  });

  it('each page rule\'s destination is a page the site builds', () => {
    expect(fs.existsSync(new URL('src/pages/team.astro', root))).toBe(true);
    expect(fs.existsSync(new URL('src/pages/about.astro', root))).toBe(true);
    expect(fs.existsSync(new URL('src/pages/index.astro', root))).toBe(true);
    expect(fs.existsSync(new URL('src/pages/contact.astro', root))).toBe(true);
    expect(fs.readFileSync(new URL('astro.config.mjs', root), 'utf8')).toContain('@astrojs/sitemap');
  });

  it('the closings page and the valuation page are gone, so their rules hide nothing', () => {
    expect(fs.existsSync(new URL('src/pages/recent-closings', root))).toBe(false);
    expect(fs.existsSync(new URL('src/pages/valuation.astro', root))).toBe(false);
  });
});

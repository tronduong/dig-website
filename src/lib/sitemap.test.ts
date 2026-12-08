import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { services } from '../data/services';
import {
  LISTINGS_SITEMAP_PATH,
  listingPageUrls,
  servicePageUrls,
  sitemapEntryUrl,
  sitemapSerialize,
  urlsetXml,
} from './sitemap';

const shownListings = vi.fn();
vi.mock('./listings', async (importActual) => {
  const actual = await importActual<typeof import('./listings')>();
  return { ...actual, shownListings: (...args: unknown[]) => shownListings(...args) };
});

import { GET } from '../pages/sitemap-listings.xml';
import { LISTINGS_CACHE_CONTROL } from './listings';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://duonginvestmentgroup.com';

describe('the service pages', () => {
  it('names every service the site has, once, with no trailing slash', () => {
    const urls = servicePageUrls(SITE, services.map((s) => s.slug));
    expect(urls).toHaveLength(services.length);
    expect(services.length).toBeGreaterThanOrEqual(4);
    for (const service of services) expect(urls).toContain(`${SITE}/services/${service.slug}`);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) expect(url.endsWith('/')).toBe(false);
  });

  it('does not name a retired slug (those are 301s in vercel.json)', () => {
    const urls = servicePageUrls(SITE, services.map((s) => s.slug));
    for (const retired of ['stnl-advisory', 'shopping-center-dispositions', 'shopping-center-advisory', '1031-exchange-buyer-representation']) {
      expect(urls.some((u) => u.endsWith(`/${retired}`)), retired).toBe(false);
    }
  });

  it('copes with a site url that ends in a slash', () => {
    expect(servicePageUrls(`${SITE}/`, ['stnl-sales'])).toEqual([`${SITE}/services/stnl-sales`]);
  });
});

describe('the entry form', () => {
  it('strips a trailing slash, except on the home page', () => {
    expect(sitemapEntryUrl(`${SITE}/about/`)).toBe(`${SITE}/about`);
    expect(sitemapEntryUrl(`${SITE}/properties/lincoln-center/`)).toBe(`${SITE}/properties/lincoln-center`);
    expect(sitemapEntryUrl(`${SITE}/`)).toBe(`${SITE}/`);
    expect(sitemapEntryUrl(`${SITE}/services`)).toBe(`${SITE}/services`);
  });

  it('serialize changes the address and nothing else', () => {
    expect(sitemapSerialize({ url: `${SITE}/team/`, changefreq: 'weekly' })).toEqual({
      url: `${SITE}/team`,
      changefreq: 'weekly',
    });
  });
});

describe('the listing pages', () => {
  it('names one page per id, encoded, and skips an empty id', () => {
    expect(listingPageUrls(SITE, ['chipotle-plano-tx', 'a b/c', '', '  '])).toEqual([
      `${SITE}/properties/chipotle-plano-tx`,
      `${SITE}/properties/a%20b%2Fc`,
    ]);
  });

  it('draws a urlset the sitemap protocol reads, escaping what XML does not allow', () => {
    const xml = urlsetXml([`${SITE}/properties/a&b`, `${SITE}/properties/c`]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain(`<loc>${SITE}/properties/a&amp;b</loc>`);
    expect(xml).toContain(`<loc>${SITE}/properties/c</loc>`);
    expect(xml.trim().endsWith('</urlset>')).toBe(true);
  });

  it('draws a valid empty urlset for no urls', () => {
    expect(urlsetXml([])).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n',
    );
  });
});

describe(`GET ${LISTINGS_SITEMAP_PATH} (the route that names the listing pages)`, () => {
  const call = () => GET({ url: new URL(`${SITE}${LISTINGS_SITEMAP_PATH}`) } as unknown as Parameters<typeof GET>[0]);

  beforeEach(() => shownListings.mockReset());

  it('names every shown listing', async () => {
    shownListings.mockReturnValue([{ id: 'chipotle-plano-tx' }, { id: 'cvs-indio-ca' }, { id: 'lincoln-center' }]);
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/xml');
    const xml = await res.text();
    for (const id of ['chipotle-plano-tx', 'cvs-indio-ca', 'lincoln-center']) {
      expect(xml).toContain(`<loc>${SITE}/properties/${id}</loc>`);
    }
    expect(xml.match(/<loc>/g)).toHaveLength(3);
  });

  it('uses the listing pages\' own cache', async () => {
    shownListings.mockReturnValue([{ id: 'a' }]);
    const res = await call();
    expect(res.headers.get('cache-control')).toBe(LISTINGS_CACHE_CONTROL);
  });

  it('answers a valid empty sitemap when no listing is shown', async () => {
    shownListings.mockReturnValue([]);
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<urlset');
  });
});

describe('astro.config.mjs wires the sitemap', () => {
  const config = fs.readFileSync(path.join(ROOT, 'astro.config.mjs'), 'utf8');

  it('hands the service pages over, strips the trailing slash and lists the listings sitemap in the index', () => {
    expect(config).toMatch(/customPages:\s*servicePageUrls\(siteUrl,\s*services\.map\(/);
    expect(config).toMatch(/serialize:\s*sitemapSerialize/);
    expect(config).toMatch(/customSitemaps:\s*\[new URL\(LISTINGS_SITEMAP_PATH,\s*siteUrl\)\.href\]/);
    expect(config).toMatch(/filter:\s*sitemapFilter/);
  });

  it('serves the listings sitemap from a route file, on request', () => {
    const route = fs.readFileSync(path.join(ROOT, 'src/pages/sitemap-listings.xml.ts'), 'utf8');
    expect(route).toMatch(/export const prerender = false;/);
    expect(LISTINGS_SITEMAP_PATH).toBe('/sitemap-listings.xml');
  });

  it('robots.txt still points at the index, which names the rest', () => {
    expect(fs.readFileSync(path.join(ROOT, 'public/robots.txt'), 'utf8')).toContain(
      'Sitemap: https://duonginvestmentgroup.com/sitemap-index.xml',
    );
  });
});

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi } from 'vitest';

import { LISTINGS_CACHE_CONTROL } from './listings';
import {
  carryVisitorKeys,
  cleanPath,
  lookupOldAddress,
  normalizePath,
  pathOfRequest,
  redirectResponse,
} from './oldAddress';
import { OLD_LISTING_PDFS, OLD_LISTING_SLUGS, OLD_NEWS_POSTS } from '../data/oldAddresses';
import { shownListings } from './listings';

const to = (status: 301 | 302, location: string) => ({ answer: 'redirect', status, location });
const fileIds = new Set(readdirSync(join(process.cwd(), 'src', 'data', 'listings')).map((name) => name.replace(/\.json$/, '')));
const toListing = (id: string, search = '') =>
  shownListings().some((l) => l.id === id) ? to(301, `/properties/${id}${search}`) : to(302, `/properties${search}`);
const notFound = { answer: 'not-found' };

describe('the old listing pages', () => {
  it('each old slug that differs goes to its listing for good, as the plan\'s table says', () => {
    expect(lookupOldAddress('/properties/checkers-in-nashville-msa-for-sale/')).toEqual(toListing('tn-la-vergne-checkers'));
    expect(lookupOldAddress('/properties/maagawamfleetpride')).toEqual(toListing('ma-agawam-fleetpride'));
    expect(lookupOldAddress('/properties/ca_barstow_starbucks_drive-thru/')).toEqual(toListing('ca-barstow-starbucks-drive-thru'));
    expect(lookupOldAddress('/properties/ca-riverside-shoeteria-shops')).toEqual(toListing('ca-riverside-shoeteria-owner-user'));
    expect(lookupOldAddress('/properties/ca-yuba-city-sherwin-williams')).toEqual(toListing('ca-yuba-city-sherwin-center'));
  });

  it('every old slug names a listing file, and none is a listing\'s own id', () => {
    for (const [old, id] of Object.entries(OLD_LISTING_SLUGS)) {
      expect(fileIds.has(id), `${old} -> ${id}`).toBe(true);
      expect(fileIds.has(old), old).toBe(false);
    }
    expect(Object.keys(OLD_LISTING_SLUGS)).toHaveLength(8);
  });

  it('a slug in other letters is the same slug; a shown listing\'s own id in other letters goes to it', () => {
    expect(lookupOldAddress('/Properties/MaAgawamFleetPride')).toEqual(toListing('ma-agawam-fleetpride'));
    expect(lookupOldAddress('/properties/CA-Gardena-Shoeteria')).toEqual(toListing('ca-gardena-shoeteria'));
  });

  it('any other /properties/... goes to Properties for now (302): a closed deal, a hidden listing, an old OM page', () => {
    expect(lookupOldAddress('/properties/wendys-west-columbia-sc/')).toEqual(to(302, '/properties'));
    expect(lookupOldAddress('/properties/ca-gardena-shoeteria/om')).toEqual(to(302, '/properties'));
    expect(lookupOldAddress('/properties/a/b/c')).toEqual(to(302, '/properties'));
  });

  it('an old slug whose listing is no longer shown goes to Properties (302), not to a page that would send it on', async () => {
    vi.resetModules();
    vi.doMock('./listings', async (importOriginal) => {
      const actual = await importOriginal<typeof import('./listings')>();
      return { ...actual, shownListing: (id: string) => (id === 'ma-agawam-fleetpride' ? null : actual.shownListing(id)) };
    });
    const fresh = await import('./oldAddress');
    expect(fresh.lookupOldAddress('/properties/maagawamfleetpride')).toEqual(to(302, '/properties'));
    expect(fresh.lookupOldAddress('/wp-content/uploads/2026/08/MA-Agawam-FleetPride-OM.pdf')).toEqual(to(302, '/properties'));
    vi.doUnmock('./listings');
    vi.resetModules();
  });
});

describe('the old OM PDFs', () => {
  it('a listing\'s OM, as its old page linked it, goes to the listing for good', () => {
    expect(lookupOldAddress('/wp-content/uploads/2024/04/TN-La-Vergne-Checkers-OM.pdf')).toEqual(toListing('tn-la-vergne-checkers'));
    expect(lookupOldAddress('/wp-content/uploads/2026/10/OH-Brooklyn-Buffalo-Wild-Wings-OM-10.pdf')).toEqual(toListing('oh-brooklyn-buffalo-wild-wings'));
  });

  it('an earlier copy of the same OM does too, and the match ignores case', () => {
    expect(lookupOldAddress('/wp-content/uploads/2026/05/TX-Midland-Wienerschnitzel-OM-3.pdf')).toEqual(toListing('tx-midland-wienerschnitzel'));
    expect(lookupOldAddress('/WP-CONTENT/uploads/2026/08/ca-gardena-shoeteria-om.PDF')).toEqual(toListing('ca-gardena-shoeteria'));
  });

  it('every PDF in the table names a listing file', () => {
    for (const [pdf, id] of Object.entries(OLD_LISTING_PDFS)) expect(fileIds.has(id), pdf).toBe(true);
  });

  it('any other old PDF goes to Properties for now (302)', () => {
    expect(lookupOldAddress('/wp-content/uploads/2022/01/AZ-Phoenix-Take-5-OM.pdf')).toEqual(to(302, '/properties'));
    expect(lookupOldAddress('/wp-content/uploads/2023/04/AR-North-Little-Rock-Whataburger-OM.pdf')).toEqual(to(302, '/properties'));
  });

  it('an upload that is not a PDF is not found', () => {
    expect(lookupOldAddress('/wp-content/uploads/2022/01/photo.jpg')).toEqual(notFound);
  });
});

describe('the news posts', () => {
  it('each goes to About for good', () => {
    expect(OLD_NEWS_POSTS).toHaveLength(46);
    for (const post of OLD_NEWS_POSTS) expect(lookupOldAddress(`${post}/`), post).toEqual(to(301, '/about'));
  });

  it('none is a page of this site, so Properties in other letters goes to Properties, not About', () => {
    const pages = ['/', '/about', '/contact', '/team', '/faq', '/legal', '/services', '/properties'];
    for (const post of OLD_NEWS_POSTS) expect(pages, post).not.toContain(post.toLowerCase());
    for (const path of ['/Properties', '/PROPERTIES/', '/PrOpErTiEs']) {
      expect(lookupOldAddress(path), path).toEqual(to(301, '/properties'));
    }
    expect(lookupOldAddress('/Properties', '?utm_source=x')).toEqual(to(301, '/properties?utm_source=x'));
    expect(lookupOldAddress('/properties')).toEqual(notFound);
    expect(lookupOldAddress('/properties/')).toEqual(notFound);
  });
});

describe('anything else', () => {
  it('is the site\'s 404, never a guess at a general page', () => {
    for (const path of ['/no-such-page', '/news-events/extra', '/wp-admin', '/', '/a/../b']) {
      expect(lookupOldAddress(path), path).toEqual(notFound);
    }
  });

  it('the visitor\'s query rides on to the new address', () => {
    expect(lookupOldAddress('/properties/maagawamfleetpride', '?utm_source=x&gclid=1')).toEqual(
      toListing('ma-agawam-fleetpride', '?utm_source=x&gclid=1'),
    );
  });

  it('carryVisitorKeys: nothing to carry leaves the address as it is; non-ASCII is written as escapes', () => {
    expect(carryVisitorKeys('/properties', '')).toBe('/properties');
    expect(carryVisitorKeys('/properties', '?ref=café')).toBe('/properties?ref=caf%C3%A9');
    expect(carryVisitorKeys('/contact?intent=valuation', '?ref=a')).toBe('/contact?intent=valuation&ref=a');
  });
});

describe('normalizePath', () => {
  it('lowercases, drops a trailing slash, the query and the hash; "/" stays "/"', () => {
    expect(normalizePath('/Properties/Old-Slug/')).toBe('/properties/old-slug');
    expect(normalizePath('/a?x=1#h')).toBe('/a');
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('//')).toBe('/');
  });

  it('reads a full address on any host by its path', () => {
    expect(normalizePath('https://OLD.example.com/Old/Page/?x=1')).toBe('/old/page');
    expect(normalizePath('http://old.example.com')).toBe('/');
  });

  it('decodes once: an escape of an escape is left as written', () => {
    expect(normalizePath('/a%20b')).toBe('/a b');
    expect(normalizePath('/%2541')).toBe('/%41');
  });

  it('matches nothing for a `..` segment (plain or encoded), an encoded slash (any case) or a broken escape', () => {
    for (const bad of ['/a/../b', '/a/%2e%2e/b', '/a/%2E%2e/b', '/a%2Fb', '/a%2fb', '/%2F', '/a%zz', '/a%']) {
      expect(normalizePath(bad), bad).toBeNull();
    }
  });

  it('is not a path: nothing, or a relative one', () => {
    expect(normalizePath('')).toBeNull();
    expect(normalizePath('old/page')).toBeNull();
  });

  it('cleanPath keeps the case and decodes once; a run of slashes is one', () => {
    expect(cleanPath('/Properties/Old-Slug/')).toBe('/Properties/Old-Slug');
    expect(cleanPath('/a%2541')).toBe('/a%41');
    expect(cleanPath('/a//b///')).toBe('/a/b');
    expect(cleanPath('/')).toBe('/');
  });

  it('pathOfRequest gives the path as it arrived, still encoded (Astro.url.pathname has already been decoded once)', () => {
    expect(pathOfRequest(new Request('http://localhost/a%2541?x=1'))).toBe('/a%2541');
    expect(pathOfRequest(new Request('http://localhost/a%20b'))).toBe('/a%20b');
  });
});

describe('the answers as responses', () => {
  it('a redirect carries Location and the cache constant on the Response itself', () => {
    const res = redirectResponse({ answer: 'redirect', status: 302, location: '/properties?utm=a' });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/properties?utm=a');
    expect(res.headers.get('cache-control')).toBe(LISTINGS_CACHE_CONTROL);
  });
});

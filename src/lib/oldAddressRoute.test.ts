import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

import CatchAll from '../pages/[...path].astro';
import ListingPage from '../pages/properties/[id].astro';
import Page404 from '../pages/404.astro';
import { LISTINGS_CACHE_CONTROL, shownListings } from './listings';

async function draw(page: Parameters<AstroContainer['renderToResponse']>[0], url: string, params: Record<string, string>) {
  const renderers = await loadRenderers([getContainerRenderer()]);
  const container = await AstroContainer.create({ renderers });
  return container.renderToResponse(page, { params, request: new Request(url), routeType: 'page' });
}
const drawCatchAll = (path: string, search = '') =>
  draw(CatchAll, `http://localhost${path}${search}`, { path: path.replace(/^\//, '') });
const drawListing = (id: string, search = '') =>
  draw(ListingPage, `http://localhost/properties/${encodeURIComponent(id)}${search}`, { id });

let network: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no other service is read'));
});
afterEach(() => {
  expect(network).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe('the catch-all page', () => {
  it('an old OM PDF goes to its listing for good, with the cache constant and the visitor\'s query', async () => {
    const res = await drawCatchAll('/wp-content/uploads/2026/08/CA-Gardena-Shoeteria-OM.pdf', '?utm_source=mail');
    const shown = shownListings().some((l) => l.id === 'ca-gardena-shoeteria');
    expect(res.status).toBe(shown ? 301 : 302);
    expect(res.headers.get('location')).toBe(shown ? '/properties/ca-gardena-shoeteria?utm_source=mail' : '/properties?utm_source=mail');
    expect(res.headers.get('cache-control')).toBe(LISTINGS_CACHE_CONTROL);
  });

  it('a news post goes to About for good', async () => {
    const res = await drawCatchAll('/retail-outlook-2h23-update/');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/about');
  });

  it('any other old PDF and any deeper /properties address go to Properties for now', async () => {
    for (const path of ['/wp-content/uploads/2022/01/AZ-Phoenix-Take-5-OM.pdf', '/properties/ca-gardena-shoeteria/om']) {
      const res = await drawCatchAll(path);
      expect(res.status, path).toBe(302);
      expect(res.headers.get('location'), path).toBe('/properties');
    }
  });

  it('an address on no list is the site\'s own 404 page, hidden from search, and writes nothing of the address', async () => {
    const res = await drawCatchAll('/no-such-page-xyz');
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('noindex');
    expect(html).not.toContain('no-such-page-xyz');
  });
});

describe('the listing page', () => {
  it('a shown listing is drawn, and its Offering Memorandum button opens the PDF', async () => {
    const { id } = shownListings()[0];
    const res = await drawListing(id);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toMatch(new RegExp(`href="[^"]*/listings/${id}/om/offering-memorandum-[0-9a-f]{12}\\.pdf"`));
    expect(html).not.toContain(`/properties/${id}/om"`);
    expect(html).not.toContain('recent-closings');
  });

  it('an old listing slug goes to its listing for good', async () => {
    const res = await drawListing('checkers-in-nashville-msa-for-sale');
    const shown = shownListings().some((l) => l.id === 'tn-la-vergne-checkers');
    expect(res.status).toBe(shown ? 301 : 302);
    expect(res.headers.get('location')).toBe(shown ? '/properties/tn-la-vergne-checkers' : '/properties');
  });

  it('an id that is not a shown listing (a closed deal, a hidden file) goes to Properties for now', async () => {
    const res = await drawListing('wendys-west-columbia-sc');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/properties');
  });
});

describe('the 404 page', () => {
  it('/404 itself answers 404', async () => {
    const res = await draw(Page404, 'http://localhost/404', {});
    expect(res.status).toBe(404);
  });
});

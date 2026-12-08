import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

import Home from '../pages/index.astro';
import About from '../pages/about.astro';
import Contact from '../pages/contact.astro';
import Team from '../pages/team.astro';
import Faq from '../pages/faq/index.astro';
import Legal from '../pages/legal.astro';
import Services from '../pages/services/index.astro';
import Service from '../pages/services/[slug].astro';
import Properties from '../pages/properties/index.astro';
import ListingPage from '../pages/properties/[id].astro';
import { services } from '../data/services';
import { shownListings } from './listings';
import { shownFileCount } from './__fixtures__/listingFiles';

async function draw(page: Parameters<AstroContainer['renderToResponse']>[0], path: string, params: Record<string, string> = {}) {
  const renderers = await loadRenderers([getContainerRenderer()]);
  const container = await AstroContainer.create({ renderers });
  return container.renderToResponse(page, { params, request: new Request(`http://localhost${path}`), routeType: 'page' });
}

let network: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  for (const name of ['DIG_API_BASE', 'DIG_API_KEY', 'DIG_API_BYPASS', 'DIG_OM_PREVIEW_KEY']) vi.stubEnv(name, '');
  network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no other service is read'));
});
afterEach(() => {
  expect(network).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});


describe('every page draws', () => {
  it.each([
    ['/', Home],
    ['/about', About],
    ['/contact', Contact],
    ['/team', Team],
    ['/faq', Faq],
    ['/legal', Legal],
    ['/services', Services],
    ['/properties', Properties],
  ] as const)('%s', async (path, page) => {
    const res = await draw(page, path);
    expect(res.status, path).toBe(200);
    const html = await res.text();
    expect(html, path).not.toContain('href="/recent-closings"');
    expect(html, path).not.toContain('href="/valuation"');
  });

  it('each service page', async () => {
    for (const service of services) {
      const res = await draw(Service, `/services/${service.slug}`, { slug: service.slug });
      expect(res.status, service.slug).toBe(200);
    }
  });

  it('each listing page, with its PDF button', async () => {
    const listings = shownListings();
    expect(listings.length).toBe(shownFileCount());
    for (const listing of listings) {
      const res = await draw(ListingPage, `/properties/${listing.id}`, { id: listing.id });
      expect(res.status, listing.id).toBe(200);
      const html = await res.text();
      expect(html, listing.id).toContain(`href="${listing.pdfUrl}"`);
      expect(html, listing.id).not.toMatch(/\)\s*:\s*(false|null)\s*\?/);
      expect(html.split('class="property-omdemo-root').length - 1, listing.id).toBe(1);
      expect(html, listing.id).not.toContain('property-detail-gallery-section');
    }
  });

  it('Properties lists every shown listing, and the menu has no closings link', async () => {
    const html = await (await draw(Properties, '/properties')).text();
    for (const listing of shownListings()) expect(html, listing.id).toContain(`/properties/${listing.id}`);
    expect(html).not.toContain('Recent Closings');
  });
});

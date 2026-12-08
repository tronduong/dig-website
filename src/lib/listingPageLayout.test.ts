import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

import { listingAs } from './__fixtures__/listingFiles';
import { shownListings } from './listings';
import type { ListingStatus } from './listingTypes';

const { default: ListingPage } = await import('../components/ListingPage.astro');
const { default: ListingRoute } = await import('../pages/properties/[id].astro');

const container = async () => AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });

async function draw(id: string, status: ListingStatus = 'Available'): Promise<string> {
  return (await container()).renderToString(ListingPage, { props: { property: listingAs(id, status) } });
}

const text = (html: string, cls: string) =>
  [...html.matchAll(new RegExp(`class="${cls}(?:\\s[^"]*)?"[^>]*>(.*?)</`, 'g'))].map((m) => m[1].replace(/<[^>]*>/g, '').trim());

describe('the listing page', () => {
  it('splits the title at its "|": the heading, then the line under it, no "|"', async () => {
    const html = await draw('oh-brooklyn-buffalo-wild-wings');
    expect(text(html, 'property-omdemo-subtitle')).toEqual(['New 15-Year Sale-Leaseback']);
    expect(html).toMatch(/data-typewriter-text="Buffalo Wild Wings"/);
  });

  it('a title with no "|" is the heading alone', async () => {
    const html = await draw('ma-agawam-fleetpride');
    expect(html).not.toContain('class="property-omdemo-subtitle');
  });

  it('four figures with the plain labels; the pro forma one says so', async () => {
    expect(text(await draw('oh-brooklyn-buffalo-wild-wings'), 'property-omdemo-stat-label')).toEqual(['Price', 'Cap Rate', 'Lease Remaining', 'GLA']);
    expect(text(await draw('ca-riverside-shoeteria-owner-user'), 'property-omdemo-stat-label')).toEqual(['Price', 'Cap Rate', 'Price per SF', 'Cap Rate (Pro Forma)']);
    expect(text(await draw('ca-yuba-city-sherwin-center'), 'property-omdemo-stat-label')).toEqual(['Price', 'Cap Rate', 'GLA', 'Year Built']);
  });

  it("Walnut Ridge: Price, GLA, Lot Size and Year Built with the OM's note", async () => {
    const html = await draw('ar-walnut-ridge-qsr-drive-thru-opportunity');
    expect(text(html, 'property-omdemo-stat-label')).toEqual(['Price', 'GLA', 'Lot Size', 'Year Built']);
    expect(text(html, 'property-omdemo-stat-value')).toEqual(['$575,000', '±1,917 SF', '±0.63 AC', '2017 (Ren)']);
  });

  it('the broker box has arrows and dots for two brokers, none for one', async () => {
    const two = await draw('oh-brooklyn-buffalo-wild-wings');
    expect(two).toContain('data-broker-prev');
    expect(two).toContain('data-broker-dots');
    expect(two.match(/data-broker-slide[\s>]/g)?.length).toBe(2);
    const one = await draw('ar-walnut-ridge-qsr-drive-thru-opportunity');
    expect(one).not.toContain('data-broker-prev');
    expect(one).not.toContain('data-broker-dots');
  });

  it('three highlights lead; the rest sit in closed dropdowns, one open at a time', async () => {
    const html = await draw('oh-brooklyn-buffalo-wild-wings');
    expect(html.match(/class="property-omdemo-highlight"/g)?.length).toBe(3);
    const groups = html.match(/<details[^>]*class="property-omdemo-group"[^>]*>/g) ?? [];
    expect(groups.length).toBeGreaterThan(0);
    for (const tag of groups) {
      expect(tag).toContain('name="listing-highlights"');
      expect(tag).not.toMatch(/\sopen[\s>=]/);
    }
  });

  it('a fourth hero highlight leads with the other three, not in a dropdown', async () => {
    for (const id of ['ca-gardena-shoeteria', 'tn-la-vergne-checkers']) {
      const html = await draw(id);
      expect(html.match(/class="property-omdemo-highlight"/g)?.length, id).toBe(4);
      expect(text(html, 'property-omdemo-group-title'), id).not.toContain('More Highlights');
    }
  });

  it('a listing in escrow carries the In Escrow tag on its photo; an Available one does not', async () => {
    expect(await draw('mt-bozeman-buffalo-wild-wings', 'In Escrow')).toMatch(/<span class="dig-escrow-tag"[^>]*>In Escrow<\/span>/);
    expect(await draw('mt-bozeman-buffalo-wild-wings')).not.toContain('class="dig-escrow-tag"');
  });

  it('the description does not carry the status', async () => {
    const { id } = shownListings()[0];
    const res = await (await container()).renderToResponse(ListingRoute, {
      params: { id },
      request: new Request(`http://localhost/properties/${id}`),
      routeType: 'page',
    });
    const html = await res.text();
    const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    expect(description).toContain('Marketed by Duong Investment Group');
    expect(description).not.toMatch(/escrow|available/i);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

vi.mock('./listings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./listings')>();
  return {
    ...actual,
    shownListing: (id: string) => {
      const listing = actual.shownListing(id);
      if (!listing) return null;
      return {
        ...listing,
        highlights: ['Leased **Through 2045**', 'Second', 'Third', '## More', 'A **Corporate** Guarantee'],
      };
    },
  };
});

const { default: ListingPage } = await import('../pages/properties/[id].astro');

describe('bold on the listing page', () => {
  it('draws <strong> in a top highlight and in a group, and no "**"', async () => {
    const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
    const res = await container.renderToResponse(ListingPage, {
      params: { id: 'ca-gardena-shoeteria' },
      request: new Request('http://localhost/properties/ca-gardena-shoeteria'),
      routeType: 'page',
    });
    const html = await res.text();
    expect(html).toMatch(/Leased <strong[^>]*>Through 2045<\/strong>/);
    expect(html).toMatch(/A <strong[^>]*>Corporate<\/strong> Guarantee/);
    expect(html).not.toContain('**');
  });
});

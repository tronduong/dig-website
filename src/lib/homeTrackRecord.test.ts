import { describe, it, expect, vi, afterEach } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

const count = vi.hoisted(() => ({ value: null as number | null }));
vi.mock('../data/trackRecord', () => ({
  get CLOSED_DEALS() {
    return count.value;
  },
}));

import Home from '../pages/index.astro';

async function drawHome(): Promise<string> {
  const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
  const res = await container.renderToResponse(Home, { request: new Request('http://localhost/'), routeType: 'page' });
  expect(res.status).toBe(200);
  return res.text();
}

function band(html: string): string {
  const start = html.indexOf('id="dig-closings-band"');
  expect(start, 'the Track Record band is on Home').toBeGreaterThan(-1);
  return html.slice(start, html.indexOf('</section>', start));
}

afterEach(() => {
  count.value = null;
});

describe('Home: the Track Record band', () => {
  it('shows a set count as the number with a plus', async () => {
    count.value = 137;
    const html = band(await drawHome());
    expect(html).toContain('Closed deals');
    expect(html).toMatch(/id="dig-closings-total"[^>]*data-target="137"[^>]*>137\+<\/div>/);
  });

  it('shows no number when the count is null, and keeps its heading', async () => {
    count.value = null;
    const html = band(await drawHome());
    expect(html).toContain('Closing History');
    expect(html).not.toContain('dig-closings-total');
    expect(html).not.toContain('Closed deals</span>');
  });
});

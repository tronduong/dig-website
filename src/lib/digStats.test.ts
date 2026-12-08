import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

import { DIG_STATS, careerVolumeText, squareFeetSoldText, statesPlusText, statesText } from '../data/digStats';
import { CLOSED_DEALS } from '../data/trackRecord';
import { services } from '../data/services';
import Home from '../pages/index.astro';

describe("DIG's figures", () => {
  it('reads as given', () => {
    expect([careerVolumeText, squareFeetSoldText, statesText, statesPlusText]).toEqual(['$1.6B', '12.7M', '35 States', '35+ states']);
    expect(CLOSED_DEALS).toBe(DIG_STATS.closedDeals);
  });

  it('shows on Home from the one file', async () => {
    const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
    const html = await (await container.renderToResponse(Home, { request: new Request('http://localhost/'), routeType: 'page' })).text();
    const text = html.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
    for (const figure of [careerVolumeText, squareFeetSoldText, '2.56%', String(DIG_STATS.closedDeals)]) expect(text).toContain(figure);
  });

  it('the service pages say "35+ states", not "30+"', () => {
    const all = JSON.stringify(services);
    expect(all).not.toContain('30+ states');
    expect(all).toContain(statesPlusText);
  });

  it('no source file writes an old figure by hand', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(astro|ts|tsx)$/.test(name) && !name.endsWith('.test.ts') && !path.includes('digStats')) files.push(path);
      }
    };
    walk('src');
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const old of ["'$1.6B'", "'12.7M'", "'35 States'", '30+ states', '$1.6B+', '1.6 billion']) {
        expect(text.includes(old), `${file} writes ${old}`).toBe(false);
      }
    }
  });
});

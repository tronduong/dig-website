import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

import Home from '../pages/index.astro';
import About from '../pages/about.astro';
import Contact from '../pages/contact.astro';
import Team from '../pages/team.astro';
import Bio from '../pages/team/[slug].astro';
import Faq from '../pages/faq/index.astro';
import Legal from '../pages/legal.astro';
import Services from '../pages/services/index.astro';
import Service from '../pages/services/[slug].astro';
import Properties from '../pages/properties/index.astro';
import { services } from '../data/services';
import { team } from '../data/team';

type Page = Parameters<AstroContainer['renderToResponse']>[0];

async function draw(page: Page, path: string, params: Record<string, string> = {}, props: Record<string, unknown> = {}) {
  const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
  const res = await container.renderToResponse(page, { params, props, request: new Request(`http://localhost${path}`), routeType: 'page' });
  expect(res.status, path).toBe(200);
  return res.text();
}

const copyOf = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');

describe('no em dash in the site\'s own copy', () => {
  const pages: [string, Page, Record<string, string>, Record<string, unknown>][] = [
    ['/', Home, {}, {}],
    ['/about', About, {}, {}],
    ['/contact', Contact, {}, {}],
    ['/team', Team, {}, {}],
    ['/faq', Faq, {}, {}],
    ['/legal', Legal, {}, {}],
    ['/services', Services, {}, {}],
    ['/properties', Properties, {}, {}],
    ...services.map((s) => [`/services/${s.slug}`, Service, { slug: s.slug }, {}] as [string, Page, Record<string, string>, Record<string, unknown>]),
    ...team.map((m) => [`/team/${m.name}`, Bio, {}, { member: m }] as [string, Page, Record<string, string>, Record<string, unknown>]),
  ];
  it.each(pages)('%s', async (path, page, params, props) => {
    const copy = copyOf(await draw(page, path, params, props));
    const dashes = [...copy.matchAll(/.{0,40}—.{0,40}/g)].map((m) => m[0]);
    expect(dashes, path).toEqual([]);
  });
});

describe('one name per page', () => {
  it.each([
    ['/team', Team, 'Our Team | Duong Investment Group', '>Our Team</h1>'],
    ['/about', About, 'About M&amp;M | Duong Investment Group', null],
    ['/services', Services, 'Our Services | Duong Investment Group', null],
  ] as const)('%s', async (path, page, title, heading) => {
    const html = await draw(page, path);
    expect(html).toContain(`<title>${title}</title>`);
    if (heading) expect(html).toContain(heading);
  });

  it('the Contact page names whose LinkedIn the icon opens', async () => {
    expect(await draw(Contact, '/contact')).toContain('aria-label="Ron Duong on LinkedIn"');
  });
});

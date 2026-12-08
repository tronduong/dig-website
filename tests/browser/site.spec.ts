import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type FileFacts = { id: string; status: string; figures: (string | object)[] | null };
const LISTINGS = join(process.cwd(), 'src', 'data', 'listings');
const SHOWN: FileFacts[] = readdirSync(LISTINGS)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join(LISTINGS, name), 'utf8')) as FileFacts)
  .filter((file) => file.status === 'Available' || file.status === 'In Escrow')
  .sort((a, b) => a.id.localeCompare(b.id));
function listingPath(preferred: string, needs: (file: FileFacts) => boolean = () => true): string {
  const file = SHOWN.find((f) => f.id === preferred && needs(f)) ?? SHOWN.find(needs);
  if (!file) throw new Error(`no listing on the site fits this test (wanted ${preferred})`);
  return `/properties/${file.id}`;
}

const PHONES = [360, 375, 390];

async function firstListingWithPhotos(page: Page): Promise<string> {
  await page.goto('/properties');
  const hrefs = await page.locator('a.property-listing-card').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
  for (const href of hrefs) {
    await page.goto(href);
    if ((await page.getByRole('tab', { name: /Go to image/ }).count()) >= 2) return href;
  }
  throw new Error('no listing with two or more photos');
}

for (const width of PHONES) {
  test(`header wordmark on one line beside Contact at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/about');
    const wordmark = page.locator('header .site-header-brand-link span.md\\:hidden');
    await expect(wordmark).toHaveText('DUONG INVESTMENT GROUP');
    const box = await wordmark.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    expect(box.height).toBeLessThan(18);
    const contact = (await page.locator('header').getByRole('button', { name: 'Contact', exact: true }).boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(contact.x - 4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const mark = (await page.locator('header img[src="/favicon.svg"]').boundingBox())!;
    expect(mark.width).toBe(32);
    expect(mark.x + mark.width).toBeLessThanOrEqual(box.x);
    const label = (await page.locator('header .site-header-brand-link').getByText('Marcus & Millichap', { exact: true }).boundingBox())!;
    expect(label.y + label.height).toBeLessThanOrEqual(box.y);
    expect(label.x).toBeCloseTo(box.x, 0);
    expect(contact.height).toBeLessThan(26);
    const tap = await page.locator('header').getByRole('button', { name: 'Contact', exact: true }).evaluate((el) => {
      const before = getComputedStyle(el, '::before');
      return el.getBoundingClientRect().height - parseFloat(before.top) - parseFloat(before.bottom);
    });
    expect(tap).toBeGreaterThanOrEqual(48);
  });

  test(`footer links in three columns, each on one line, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/about');
    const footer = page.locator('footer');
    const heads = await Promise.all(
      ['Properties', 'What We Do', 'Company'].map(async (name) =>
        (await footer.getByText(name, { exact: true }).first().boundingBox())!,
      ),
    );
    expect(Math.abs(heads[0].y - heads[1].y)).toBeLessThan(2);
    expect(Math.abs(heads[1].y - heads[2].y)).toBeLessThan(2);
    expect(heads[0].x).toBeLessThan(heads[1].x);
    expect(heads[1].x).toBeLessThan(heads[2].x);
    for (const link of await footer.locator('.site-footer-link').all()) {
      const box = await link.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        return { x: r.x, width: r.width, height: r.height };
      });
      expect(box.height, await link.innerText()).toBeLessThan(22);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [768, 1280]) {
  test(`footer keeps Properties over Company at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/about');
    const footer = page.locator('footer');
    const properties = (await footer.getByText('Properties', { exact: true }).first().boundingBox())!;
    const company = (await footer.getByText('Company', { exact: true }).first().boundingBox())!;
    expect(Math.abs(properties.x - company.x)).toBeLessThan(2);
    expect(company.y).toBeGreaterThan(properties.y);
    const mark = page.locator('header img[src="/favicon.svg"]');
    if (width < 1024) await expect(mark).toBeHidden();
    else expect((await mark.boundingBox())!.width).toBe(40);
  });
}

for (const width of [390, 1280]) {
  test(`footer wordmark is the header wordmark's size at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/about');
    const size = (selector: string) =>
      page.locator(selector).filter({ hasText: /^DUONG INVESTMENT GROUP$/ }).filter({ visible: true }).first()
        .evaluate((el) => getComputedStyle(el).fontSize);
    expect(await size('footer span')).toBe(await size('header span'));
  });
}

test('listing photos move with a sideways swipe on a phone', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await firstListingWithPhotos(page);
  const selected = () => page.getByRole('tab', { selected: true }).getAttribute('aria-label');
  expect(await selected()).toBe('Go to image 1');

  const box = (await page.locator('.property-hero-gallery-main').boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const swipe = async (fromX: number, toX: number) => {
    const y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] });
    for (let i = 1; i <= 5; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fromX + ((toX - fromX) * i) / 5, y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await swipe(box.x + box.width * 0.8, box.x + box.width * 0.2);
  await expect.poll(selected).toBe('Go to image 2');
  await swipe(box.x + box.width * 0.2, box.x + box.width * 0.8);
  await expect.poll(selected).toBe('Go to image 1');
  await expect(page.getByRole('button', { name: /Close/i })).toHaveCount(0);
  await context.close();
});

test('the broker "Contact info" toggle has a 44px tap area and opens the phone and email', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await firstListingWithPhotos(page);
  const toggle = page.locator('[data-broker-toggle]').first();
  const tap = await toggle.evaluate((el) => {
    const before = getComputedStyle(el, '::before');
    return el.getBoundingClientRect().height - parseFloat(before.top) - parseFloat(before.bottom);
  });
  expect(tap).toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.property-omdemo-broker-more').first().locator('a[href^="tel:"]')).toBeVisible();
});

test('Properties on a phone: See More, open a listing, Back returns to the same list and place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/properties');
  const visible = () => page.locator('.property-listing-card:not(.is-more-hidden)').count();
  const total = await page.locator('.property-listing-card').count();
  test.skip(total <= 5, 'needs more than five listings');
  expect(await visible()).toBe(5);
  await page.getByRole('button', { name: 'See More' }).click();
  expect(await visible()).toBe(Math.min(10, total));

  const seventh = page.locator('.property-listing-card').nth(6);
  await seventh.scrollIntoViewIfNeeded();
  const href = await seventh.getAttribute('href');
  await seventh.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/properties$/);
  expect(await visible()).toBe(Math.min(10, total));
  await expect(page.locator('.property-listing-card').nth(6)).toBeInViewport();
});

test('the service pages count every shown listing', async ({ page }) => {
  const sitemap = await (await page.request.get('/sitemap-listings.xml')).text();
  const shown = (sitemap.match(/<loc>/g) ?? []).length;
  expect(shown).toBeGreaterThan(0);
  await page.goto('/properties');
  expect(await page.locator('.property-listing-card').count()).toBe(shown);
  await page.goto('/services/stnl-sales');
  await expect(page.getByText(new RegExp(`^${shown} Active Listings?$`))).toBeVisible();
});

test('service pages: the expertise cards stay still until moved; Active Properties keeps scrolling', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto('/services/retail-investment-sales');
  const groups = page.locator('[data-detail-group]');
  expect(await groups.count()).toBeGreaterThan(0);
  let checked = 0;
  for (let i = 0; i < (await groups.count()); i++) {
    const group = groups.nth(i);
    if ((await group.getAttribute('data-expanded')) !== 'true') await group.locator('summary').click();
    await expect(group).toHaveAttribute('data-expanded', 'true');
    const deck = group.locator('[data-bullet-deck]');
    const state = () => deck.evaluate((d) => ({ left: d.scrollLeft, max: d.scrollWidth - d.clientWidth }));
    await page.mouse.move(0, 0);
    await page.waitForTimeout(4000);
    const { left, max } = await state();
    expect(left, `section ${i + 1} moved by itself`).toBe(0);
    if (max > 4) {
      checked += 1;
      await group.locator('[data-deck-next]').click();
      await expect.poll(async () => (await state()).left).toBeGreaterThan(0);
    }
  }
  expect(checked, 'no section had cards to scroll at 1280px').toBeGreaterThan(0);

  const track = page.locator('.service-page-carousel-track');
  await expect(track).toBeAttached();
  await track.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const transform = () => track.evaluate((el) => getComputedStyle(el).transform);
  const first = await transform();
  await expect.poll(transform, { timeout: 8000 }).not.toBe(first);
  await context.close();
});


async function contrastOf(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const parse = (c: string) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = '1'] = m[1].split(/[ ,/]+/).filter(Boolean);
      return [Number(r), Number(g), Number(b), Number(a)];
    };
    const layers: number[][] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const bg = parse(getComputedStyle(n).backgroundColor);
      if (bg && bg[3] > 0) {
        layers.push(bg);
        if (bg[3] === 1) break;
      }
    }
    if (!layers.length || layers[layers.length - 1][3] !== 1) throw new Error('no solid background behind the text');
    let base = layers.pop()!.slice(0, 3);
    while (layers.length) {
      const l = layers.pop()!;
      base = base.map((v, i) => l[i] * l[3] + v * (1 - l[3]));
    }
    const fg = parse(getComputedStyle(el).color)!;
    const text = base.map((v, i) => fg[i] * fg[3] + v * (1 - fg[3]));
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [lum(text), lum(base)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  });
}

for (const width of [360, 1024]) {
  test(`labels clear AA contrast at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const cases: [string, string][] = [
      ['/team', '.team-card-role'],
      ['/team/ron-duong', '.person-contact-tag'],
      ['/team/ron-duong', '.person-role-sub'],
      ['/services/retail-investment-sales', '.services-page-detail-number'],
      ['/contact', '.cv2-label'],
      ['/contact', '.cv2-opt'],
    ];
    for (const [path, selector] of cases) {
      await page.goto(path);
      expect(await contrastOf(page, selector), `${selector} on ${path}`).toBeGreaterThanOrEqual(4.5);
    }
    if (width >= 768) {
      await page.goto('/services');
      expect(await contrastOf(page, '.dig-svc-num'), '.dig-svc-num on /services').toBeGreaterThanOrEqual(3);
    }
  });

  test(`no text under 11px, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const listing = listingPath('mt-bozeman-buffalo-wild-wings');
    const cases: [string, string][] = [
      ['/about', '.mm-stat-label'],
      [listing, '.property-omdemo-stat-label'],
      [listing, '.property-omdemo-footer-bor'],
      ['/properties', '.dig-escrow-tag'],
    ];
    for (const [path, selector] of cases) {
      await page.goto(path);
      const sizes = await page.locator(selector).evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      expect(sizes.length, `${selector} on ${path}`).toBeGreaterThan(0);
      expect(Math.min(...sizes), `${selector} on ${path}`).toBeGreaterThanOrEqual(11);
    }
  });
}

test('the footer email box shows the focus ring from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/about');
  const field = page.locator('footer input[type="email"]');
  await field.evaluate((el) => {
    const all = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea'));
    all[all.indexOf(el as HTMLElement) - 1].focus();
  });
  await page.keyboard.press('Tab');
  await expect(field).toBeFocused();
  const outline = await field.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBeGreaterThanOrEqual(2);
});

test('About stat labels at 11px still land on two lines at 360px', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/about');
  const mono = await page.evaluate(async () => {
    await document.fonts.load('11px "JetBrains Mono"');
    await document.fonts.ready;
    return Array.from(document.fonts).some((f) => f.family.includes('JetBrains Mono') && f.status === 'loaded');
  });
  test.skip(!mono, 'JetBrains Mono did not load (no network to Google Fonts)');
  const lines = await page.locator('.mm-stat-label').evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))),
  );
  expect(lines.length).toBe(3);
  for (const n of lines) expect(n).toBeLessThanOrEqual(2);
  await context.close();
});

test('phone tap targets clear 44px', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const cases: [string, string, number][] = [
    ['/about', 'footer .site-footer-link', 44],
    ['/about', 'footer .site-footer-legal-link', 44],
    ['/about', 'footer .site-footer-brand > a', 44],
    ['/contact', '.cv2-v > a', 44],
    ['/team', '.team-work-deck-arrow', 44],
    ['/team/ron-duong', 'a.person-contact-row', 44],
    ['/team/ron-duong', '.person-block-head', 44],
    ['/services/retail-investment-sales', '.services-page-hero-back-link', 44],
    ['/services/retail-investment-sales', '.services-page-broker-opinion-panel-link', 44],
    ['/services/retail-investment-sales', '.services-page-bullet-deck-side-arrow', 44],
    [listingPath('mt-bozeman-buffalo-wild-wings'), '.property-omdemo-back', 44],
    [listingPath('mt-bozeman-buffalo-wild-wings'), '.property-hero-gallery-bar [role="tab"]', 24],
  ];
  for (const [path, selector, min] of cases) {
    await page.goto(path);
    const boxes = await page.locator(selector).evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { w: r.width, h: r.height };
      }),
    );
    expect(boxes.length, `${selector} on ${path}`).toBeGreaterThan(0);
    for (const b of boxes) {
      expect(Math.min(b.w, b.h), `${selector} on ${path}`).toBeGreaterThanOrEqual(min - 0.5);
    }
  }
  const looks: [string, string, number][] = [
    [listingPath('mt-bozeman-buffalo-wild-wings'), '.property-hero-gallery-bar [role="tab"]', 12],
    ['/team', '.team-work-deck-arrow', 34],
    ['/services/retail-investment-sales', '.services-page-bullet-deck-side-arrow', 36],
  ];
  for (const [path, selector, drawn] of looks) {
    await page.goto(path);
    const styles = await page.locator(selector).evaluateAll((els) =>
      els.map((e) => {
        const s = getComputedStyle(e);
        return {
          clip: s.backgroundClip,
          border: s.borderLeftColor,
          inner: e.getBoundingClientRect().width - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth),
        };
      }),
    );
    for (const s of styles) {
      expect(s.clip, `${selector} on ${path}`).toBe('padding-box');
      expect(s.border, `${selector} on ${path}`).toBe('rgba(0, 0, 0, 0)');
      expect(s.inner, `${selector} on ${path}`).toBeCloseTo(drawn, 0);
    }
  }

  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu' }).click();
  const close = (await page.locator('[data-slot="sheet-close"]').boundingBox())!;
  expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(48);
  await page.getByRole('button', { name: 'Company' }).click();
  const subs = await page.getByRole('dialog').getByRole('link', { name: 'Our Team' }).boundingBox();
  expect(subs!.height).toBeGreaterThanOrEqual(44);
  await context.close();
});

for (const [width, shown, hidden] of [
  [375, '.service-page-carousel-mobile-scroller', '.service-page-carousel-viewport'],
  [1280, '.service-page-carousel-viewport', '.service-page-carousel-mobile-scroller'],
] as const) {
  test(`service-page listings: the server draws the right layout for ${width}px, no jump on load`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/services/retail-investment-sales');
    await expect(page.locator(shown)).toBeVisible();
    await expect(page.locator(hidden)).toBeHidden();
    await context.close();
  });
}

test('head and globals: navy browser bar, email autofill, steady figures, balanced headings', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#002855');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  await expect(page.locator('footer input[type="email"]')).toHaveAttribute('autocomplete', 'email');
  expect(await page.locator('#dig-closings-total').evaluate((el) => getComputedStyle(el).fontVariantNumeric)).toContain('tabular-nums');
  const wrap = await page.locator('h2:not(.dig-section-typewriter), h3').first().evaluate((el) => {
    const s = getComputedStyle(el) as CSSStyleDeclaration & { textWrapStyle?: string };
    return s.textWrapStyle || s.textWrap;
  });
  expect(wrap).toContain('balance');
});

test('typewriter headings do not balance their lines (typed words would jump lines)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ['/', '/about', '/faq']) {
    await page.goto(path);
    const wraps = await page.locator('.dig-section-typewriter, .dig-sec-hero h1').evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el) as CSSStyleDeclaration & { textWrapStyle?: string };
        return s.textWrapStyle || s.textWrap;
      }),
    );
    expect(wraps.length, path).toBeGreaterThan(0);
    for (const w of wraps) expect(w, path).not.toContain('balance');
  }
});

test('service-page listings with reduced motion on a computer: the still row from the start', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/services/retail-investment-sales');
  await expect(page.locator('.service-page-carousel-mobile-scroller')).toBeVisible();
  await expect(page.locator('.service-page-carousel-viewport')).toBeHidden();
  await context.close();
});

test('reduced motion: headings are there at once, not typed', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const path of ['/about', '/team', '/faq', '/services', '/services/retail-investment-sales', '/team/ron-duong', '/']) {
    await page.goto(path);
    const headings = await page.locator('.dig-section-typewriter').evaluateAll((els) =>
      els.map((el) => ({ want: (el.getAttribute('data-typewriter-text') ?? '').replace(/\s+/g, ' ').trim(), got: (el.textContent ?? '').replace(/\s+/g, ' ').trim() })),
    );
    expect(headings.length, path).toBeGreaterThan(0);
    for (const h of headings) if (h.want) expect(h.got, path).toBe(h.want);
  }
  await context.close();
});

test('Home: hover colours follow a mouse, not a tap', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const button = page.locator('.dig-btn-primary');
  const bg = () => button.evaluate((el) => (el as HTMLElement).style.backgroundColor);
  const before = await bg();
  await button.dispatchEvent('pointerenter', { pointerType: 'touch' });
  expect(await bg()).toBe(before);
  await button.dispatchEvent('pointerenter', { pointerType: 'mouse' });
  expect(await bg()).toBe('transparent');
});

test('Home across 900px: no reload, nothing typed is lost, What We Do and Featured Listings work at the new width', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));
  const email = page.locator('footer input[type="email"]');
  await email.fill('someone@example.com');

  await page.setViewportSize({ width: 820, height: 1180 });
  const stage = page.locator('.dig-svc-stage');
  await stage.scrollIntoViewIfNeeded();
  const next = page.locator('[data-svc-nav="next"]');
  await expect(next).toBeVisible();
  await next.click();
  await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await page.locator('#dig-listings-pin').scrollIntoViewIfNeeded();
  await expect
    .poll(() => page.locator('.dig-listing-card').evaluateAll((els) => els.every((el) => getComputedStyle(el).opacity === '1')))
    .toBe(true);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('#dig-services-carousel').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.locator('.dig-svc-card').first().evaluate((el) => (el as HTMLElement).style.transform)).not.toBe('');

  expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
  await expect(email).toHaveValue('someone@example.com');
});

test('Home loaded on a tablet, then wider than 900px: the pinned What We Do and Featured Listings take over', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('#dig-services-carousel').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.locator('.dig-svc-card').first().evaluate((el) => (el as HTMLElement).style.transform)).not.toBe('');
  await expect(page.locator('[data-svc-dots] > *')).toHaveCount(0);
  const pinned = await page.locator('.dig-listing-card').evaluateAll((els) => els.every((el) => el.hasAttribute('data-card-pinned')));
  expect(pinned).toBe(true);
});

test('/services on a computer: a click anywhere on a row opens its page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/services');
  const row = page.locator('.dig-svc-card').nth(1);
  const href = await row.locator('.dig-svc-link').getAttribute('href');
  const box = (await row.locator('.dig-svc-photo').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(href! + '$'));
});

test('/services on a phone: a button opens each row, Explore and the title are real links', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/services');
  expect(await page.locator('.dig-svc-index-list a[aria-expanded]').count()).toBe(0);
  const rows = page.locator('.dig-svc-card');
  expect(await rows.count()).toBeGreaterThan(1);
  const first = rows.first();
  const toggle = first.getByRole('button');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const order = await first.evaluate((row) => {
    const b = row.querySelector('.dig-svc-rowbtn')!;
    const d = row.querySelector('.dig-svc-desc')!;
    return b.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();
  await toggle.click();
  const explore = (await first.getByRole('link', { name: /^Explore / }).boundingBox())!;
  expect(explore.height).toBeGreaterThanOrEqual(44);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(first.locator('.dig-svc-desc')).toBeVisible();
  await rows.nth(1).getByRole('button').click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(first.locator('.dig-svc-desc')).toBeHidden();
  const second = rows.nth(1);
  const href = await second.getByRole('link', { name: /^Explore / }).getAttribute('href');
  await second.getByRole('link', { name: /^Explore / }).click();
  await expect(page).toHaveURL(new RegExp(href! + '$'));
  await context.close();
});

test('the first listing photo and the first /properties card are fetched first', async ({ page }) => {
  await page.goto(listingPath('oh-xenia-buffalo-wild-wings'));
  await expect(page.locator('.property-hero-gallery img').first()).toHaveAttribute('fetchpriority', 'high');
  await page.goto('/properties');
  const cards = page.locator('.property-listing-card-image');
  await expect(cards.nth(0)).toHaveAttribute('fetchpriority', 'high');
  await expect(cards.nth(0)).toHaveAttribute('loading', 'eager');
  await expect(cards.nth(1)).not.toHaveAttribute('fetchpriority', /.*/);
  await expect(cards.nth(1)).toHaveAttribute('loading', 'eager');
  await expect(cards.nth(3)).toHaveAttribute('loading', 'lazy');
  expect(await page.locator('img[fetchpriority="high"]').count()).toBe(1);
});

test('Team hero on tablets: the same heading size as the other page heroes (P1)', async ({ browser }) => {
  for (const width of [768, 834, 1024]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const page = await context.newPage();
    const h1 = async (path: string) => {
      await page.goto(path);
      return page.locator('h1').first().evaluate((e) => getComputedStyle(e).fontSize);
    };
    expect(await h1('/team'), `at ${width}`).toBe(await h1('/about'));
    await context.close();
  }
});

test('listing full-size view: focus moves in, stays in, and comes back (P5)', async ({ page }) => {
  await page.goto(listingPath('oh-xenia-buffalo-wild-wings'));
  const zoom = page.locator('.property-hero-gallery-zoom');
  await zoom.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close full size view' })).toBeFocused();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(zoom).toBeFocused();
});

test('About platform cards: a button on phones only', async ({ browser }) => {
  const wide = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  let page = await wide.newPage();
  await page.goto('/about');
  const head = page.locator('.mm-card-head').first();
  await expect(head).not.toHaveAttribute('role', /.*/);
  await expect(head).not.toHaveAttribute('aria-expanded', /.*/);
  await expect(head).not.toHaveAttribute('tabindex', /.*/);
  await expect(page.locator('.mm-card-desc').first()).toBeVisible();
  await wide.close();

  const phone = await browser.newContext({ viewport: { width: 375, height: 800 } });
  page = await phone.newPage();
  await page.goto('/about');
  const card = page.locator('.mm-card').first();
  const phoneHead = card.locator('.mm-card-head');
  await expect(phoneHead).toHaveAttribute('role', 'button');
  await expect(phoneHead).toHaveAttribute('aria-expanded', 'false');
  await expect(card.locator('.mm-card-desc')).toBeHidden();
  await phoneHead.focus();
  await page.keyboard.press('Enter');
  await expect(phoneHead).toHaveAttribute('aria-expanded', 'true');
  await expect(card.locator('.mm-card-desc')).toBeVisible();
  await page.keyboard.press(' ');
  await expect(phoneHead).toHaveAttribute('aria-expanded', 'false');
  await phone.close();
});

test('About platform cards: every eyebrow stays inside its card', async ({ browser }) => {
  for (const width of [360, 767, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto('/about');
    const over = await page.evaluate(() =>
      [...document.querySelectorAll('.mm-card')].flatMap((card) => {
        const range = document.createRange();
        range.selectNodeContents(card.querySelector('.mm-card-eyebrow')!);
        const eyebrow = range.getBoundingClientRect();
        const edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight);
        return eyebrow.right > edge + 0.5 ? [card.querySelector('.mm-card-eyebrow')!.textContent] : [];
      }),
    );
    expect(over, `at ${width}`).toEqual([]);
    await context.close();
  }
});

test('/properties on a phone: card titles run to two lines, no more', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/properties');
  const lines = await page.locator('.property-listing-card-title').evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent).map((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))),
  );
  expect(lines.length).toBeGreaterThan(0);
  expect(Math.max(...lines)).toBe(2);
  await context.close();
});

const OWN_TEXT_SIZES: { path: string; selector: string; px: number; from?: number }[] = [
  { path: '/an-old-address', selector: '.not-found .eyebrow', px: 12 },
  { path: '/legal', selector: 'p.text-sm.mt-4', px: 14 },
  { path: '/team/ron-duong', selector: '.person-role', px: 12 },
  { path: '/team/ron-duong', selector: '.person-role-sub', px: 11 },
  { path: '/contact', selector: '.cv2-formnote', px: 13 },
  { path: '/', selector: 'p:has-text("Senior brokers, one platform")', px: 15 },
  { path: '/team', selector: '.team-precept-desc', px: 15, from: 768 },
  { path: '/about', selector: '.mm-card-desc', px: 15, from: 768 },
  { path: '/faq', selector: '.dig-faq-answer', px: 14, from: 768 },
  { path: '/services/stnl-sales', selector: '.services-page-bullet-card-body', px: 14, from: 768 },
];
for (const width of [375, 1440]) {
  test(`pages with their own text sizes show them at ${width}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    for (const { path, selector, px, from = 0 } of OWN_TEXT_SIZES) {
      if (width < from) continue;
      await page.goto(path);
      const size = await page.locator(selector).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(size, `${path} ${selector}`).toBe(px);
    }
    if (width >= 768) {
      await page.goto(listingPath('oh-xenia-buffalo-wild-wings'));
      const sizes = await page.evaluate(() => ({
        li: parseFloat(getComputedStyle(document.querySelector('.property-omdemo-group-bullets li')!).fontSize),
        sub: parseFloat(getComputedStyle(document.querySelector('.property-omdemo-subtitle')!).fontSize),
      }));
      expect(sizes).toEqual({ li: 15, sub: 22 });
    }
    await context.close();
  });
}

async function figureBoxes(page: Page) {
  return page.locator('.property-omdemo-stat').evaluateAll((cells) =>
    cells.map((cell) => {
      const label = cell.querySelector<HTMLElement>('.property-omdemo-stat-label')!;
      const clamp = label.querySelector<HTMLElement>('.property-omdemo-stat-clamp');
      const value = cell.querySelector('.property-omdemo-stat-value')!;
      const c = cell.getBoundingClientRect();
      const v = value.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(label);
      const textBox = range.getBoundingClientRect();
      const l = label.getBoundingClientRect();
      return {
        name: label.textContent!.trim(),
        custom: label.classList.contains('is-custom'),
        labelTop: l.top,
        labelHeight: l.height,
        textTop: textBox.top,
        textBottom: textBox.bottom,
        textOutside: Math.max(l.top - textBox.top, textBox.bottom - l.bottom, l.left - textBox.left, textBox.right - l.right),
        clipped: clamp ? clamp.scrollHeight > clamp.clientHeight + 1 : false,
        valueTop: v.top,
        valueOutside: Math.max(c.left - v.left, v.right - c.right),
        valueOffCentre: Math.abs(v.left - c.left - (c.right - v.right)),
      };
    }),
  );
}

const figureRows = <T,>(boxes: T[], width: number) => (width < 1024 ? [boxes.slice(0, 2), boxes.slice(2)] : [boxes]);

const LISTING_IDS = SHOWN.map((file) => file.id);

for (const width of [375, 768, 1024, 1040, 1072, 1280, 1440]) {
  test(`listing figures: every label whole, labels on the bottom line, values inside and in line, all 17 listings at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const pages: [string, Awaited<ReturnType<typeof figureBoxes>>][] = [];
    for (const id of LISTING_IDS) {
      await page.goto(`/properties/${id}`);
      pages.push([id, await figureBoxes(page)]);
    }
    for (const [id, boxes] of pages) {
      expect(boxes.length, id).toBeGreaterThanOrEqual(3);
      for (const box of boxes.filter((b) => !b.custom)) {
        expect(box.textOutside, `${id}, ${box.name}: words outside the label`).toBeLessThanOrEqual(1);
        expect(box.clipped, `${id}, ${box.name}`).toBe(false);
      }
    }
    for (const [id, boxes] of pages) {
      for (const box of boxes) {
        const where = `${id}, ${box.name}`;
        expect(box.valueOutside, `${where}: value past its cell`).toBeLessThanOrEqual(1);
        expect(box.valueOffCentre, `${where}: value not centred in its cell`).toBeLessThanOrEqual(1.5);
        expect(box.labelHeight, where).toBeGreaterThanOrEqual(28);
        expect(box.valueTop - box.textBottom, where).toBeCloseTo(4, 0);
      }
      for (const row of figureRows(boxes, width)) {
        for (const box of row) {
          expect(box.labelHeight, id).toBeCloseTo(row[0].labelHeight, 0);
          expect(box.valueTop, id).toBeCloseTo(row[0].valueTop, 0);
        }
      }
    }
  });
}

test('listing figures: a label the site names that needs three lines grows its whole row, values still in line', async ({ page }) => {
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(listingPath('ca-riverside-shoeteria-owner-user'));
    await page.locator('.property-omdemo-stat-label').nth(3).evaluate((el) => {
      el.textContent = 'Cap Rate (Pro Forma) After the Year Three Rent Step';
    });
    const boxes = await figureBoxes(page);
    expect(boxes[3].textOutside, `${width}px: words outside the label`).toBeLessThanOrEqual(1);
    expect(boxes[3].labelHeight, `${width}px`).toBeGreaterThan(40);
    for (const box of boxes) {
      expect(box.labelHeight, `${width}px, ${box.name}`).toBeCloseTo(boxes[3].labelHeight, 0);
      expect(box.valueTop, `${width}px, ${box.name}`).toBeCloseTo(boxes[3].valueTop, 0);
    }
  }
});

test('listing figures: a custom label too long for two lines is cut with "…" and keeps the values in line', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(listingPath('ar-walnut-ridge-qsr-drive-thru-opportunity'));
  await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.property-omdemo-stat-label')];
    const label = labels.find((l) => l.querySelector('.property-omdemo-stat-clamp')) ?? labels[labels.length - 1];
    if (!label.querySelector('.property-omdemo-stat-clamp')) {
      const clamp = document.createElement('span');
      clamp.className = 'property-omdemo-stat-clamp';
      for (const attr of label.getAttributeNames().filter((n) => n.startsWith('data-astro-cid'))) clamp.setAttribute(attr, '');
      label.classList.add('is-custom');
      label.replaceChildren(clamp);
    }
    label.querySelector('.property-omdemo-stat-clamp')!.textContent = 'Average Remaining Lease Term Across All Three Tenants (Weighted by Base Rent)';
  });
  const boxes = await figureBoxes(page);
  const custom = boxes.find((box) => box.custom)!;
  expect(custom.clipped).toBe(true);
  expect(custom.labelHeight).toBeCloseTo(28.6, 0);
  for (const box of boxes) expect(box.valueTop).toBeCloseTo(boxes[0].valueTop, 0);
  expect(await page.locator('.property-omdemo-stat-clamp').first().evaluate((el) => getComputedStyle(el).webkitLineClamp)).toBe('2');
});

async function lineCount(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  });
}

for (const width of [1024, 1040, 1072, 1280, 1440]) {
  test(`broker box: 332px, a 39-character title on two lines at most and a 32-character email on one, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(listingPath('ar-walnut-ridge-qsr-drive-thru-opportunity'));
    expect((await page.locator('.property-omdemo-identity').boundingBox())!.width).toBeCloseTo(332, 0);
    await page.locator('.property-omdemo-broker').first().evaluate((card) => {
      card.querySelector('.property-omdemo-broker-role')!.textContent = 'Executive Managing Director Investments';
      card.querySelector('a[href^="mailto:"]')!.textContent = 'craig.elster@marcusmillichap.com';
    });
    expect(await lineCount(page, '.property-omdemo-broker-role')).toBeLessThanOrEqual(2);
    expect(await lineCount(page, '.property-omdemo-broker a[href^="mailto:"]')).toBe(1);
  });
}

async function longPriceAt(page: Page, width: number, rule = true) {
  await page.setViewportSize({ width, height: 900 });
  return page.locator('.property-omdemo-stat').first().evaluate((cell, rule) => {
    const v = cell.querySelector<HTMLElement>('.property-omdemo-stat-value')!;
    v.textContent = '$12,500,000';
    v.classList.toggle('is-long', rule);
    const c = cell.getBoundingClientRect();
    const r = v.getBoundingClientRect();
    return {
      size: parseFloat(getComputedStyle(v).fontSize),
      outside: Math.max(c.left - r.left, r.right - c.right),
      offCentre: Math.abs(r.left - c.left - (c.right - r.right)),
    };
  }, rule);
}

test('a long price stays inside its cell and centred at every width, smaller only from 1024 to under 1088', async ({ page }) => {
  await page.goto(listingPath('mt-bozeman-buffalo-wild-wings'));
  await page.evaluate(() => document.fonts.ready);
  for (let width = 320; width <= 1600; width += 16) {
    const p = await longPriceAt(page, width);
    expect(p.outside, `${width}px: past its cell`).toBeLessThanOrEqual(0);
    expect(p.offCentre, `${width}px: not centred`).toBeLessThanOrEqual(1.5);
    if (width >= 1024 && width < 1088) {
      expect(p.size, `${width}px`).toBeGreaterThanOrEqual(17);
      expect(p.size, `${width}px`).toBeLessThan(20);
    } else {
      expect(p.size, `${width}px`).toBe(20);
    }
  }
});

test('a long price without the rule runs past its cell at 1024 (the rule is what keeps it in)', async ({ page }) => {
  await page.goto(listingPath('mt-bozeman-buffalo-wild-wings'));
  await page.evaluate(() => document.fonts.ready);
  expect((await longPriceAt(page, 1024, false)).outside).toBeGreaterThan(4);
});

test('every figure on the 17 listings stays 20px at every width (the long-price rule touches no current listing)', async ({ page }) => {
  for (const id of LISTING_IDS) {
    await page.goto(`/properties/${id}`);
    for (const width of [320, 375, 768, 1024, 1040, 1072, 1280, 1440, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      const sizes = await page.locator('.property-omdemo-stat-value').evaluateAll((els) => els.map((e) => getComputedStyle(e).fontSize));
      expect(sizes, `${id} at ${width}px`).toEqual(sizes.map(() => '20px'));
    }
  }
});

test('listing figures: the strip ends level with the broker box, on every listing from 1024 up', async ({ page }) => {
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const id of LISTING_IDS) {
      await page.goto(`/properties/${id}`);
      await page.evaluate(() => document.fonts.ready);
      const { strip, box, extra } = await page.evaluate(() => ({
        strip: document.querySelector('.property-omdemo-stats')!.getBoundingClientRect().bottom,
        box: document.querySelector('.property-omdemo-brokers')!.getBoundingClientRect().bottom,
        extra: Math.max(0, ...[...document.querySelectorAll('.property-omdemo-stat-label')].map((l) => l.getBoundingClientRect().height - 28.6)),
      }));
      expect(strip - extra, `${id} at ${width}px`).toBeCloseTo(box, 0);
      const widths = await page.locator('.property-omdemo-highlight').evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().width));
      for (const w of widths) expect(w, `${id} at ${width}px: a hero row narrowed beside the button`).toBeCloseTo(widths[widths.length - 1], 0);
    }
  }
});

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const OLD_SITE_DEFAULT = 'https://duonginvestmentgroup.com';
export const NEW_SITE_DEFAULT = 'https://dig-website-eta.vercel.app';
const USER_AGENT = 'Mozilla/5.0 (compatible; dig-old-site-check/1.0; read-only)';


export interface Deps {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
}

export interface Options {
  oldBase: string;
  newBase: string;
  outDir: string;
  tries: number;
  backoffMs: number;
  timeoutMs: number;
  paceMs: number;
  maxHops: number;
}

export const DEFAULT_OPTIONS: Omit<Options, 'oldBase' | 'newBase' | 'outDir'> = {
  tries: 3,
  backoffMs: 1000,
  timeoutMs: 20_000,
  paceMs: 500,
  maxHops: 10,
};

export interface Failure {
  kind: string;
  url: string;
  reason: string;
}

export interface Check {
  name: string;
  expected: number | string;
  actual: number | string;
  ok: boolean;
}

export interface SitemapRead {
  url: string;
  type: string | null;
  rawCount: number;
  entries: { loc: string }[];
}

export type AddressStatus = 'street' | 'not-an-address' | 'none';
export type PageState = 'closed' | 'in-escrow' | 'open';

export interface PropertyPage {
  address: string;
  slug: string;
  title: string;
  pageTitle: string;
  streetAddress: string;
  subtitle: string;
  addressStatus: AddressStatus;
  state: PageState;
  pdfLinkCount: number;
  pdfs: string[];
}

export type Label =
  | 'lands-0'
  | 'lands-1'
  | 'lands-2'
  | 'lands-more'
  | '404'
  | '503'
  | 'leaves-host'
  | 'too-many-redirects'
  | 'other'
  | 'unreadable';

export interface NewSiteAnswer {
  label: Label;
  hops: number;
  finalStatus: number | null;
  chain: string;
  finalUrl: string;
}

export interface Report {
  result: 'PASS' | 'FAIL';
  stopped: string | null;
  exitCode: number;
  date: string;
  oldBase: string;
  newBase: string;
  failures: Failure[];
  checks: Check[];
  sitemaps: SitemapRead[];
  addresses: {
    address: string;
    slug: string;
    source: string;
    title: string;
    streetAddress: string;
    subtitle: string;
    addressStatus: AddressStatus | '';
    state: PageState | '';
    landedAt: string;
    flag: string;
    pdfs: string[];
    newSite: NewSiteAnswer | null;
  }[];
  pdfs: { url: string; foundOn: string[]; newSite: NewSiteAnswer | null }[];
  pdfCounts: {
    linksOnPages: number;
    uniqueOnPages: number;
    pagesWithPdf: number;
    libraryStated: number | null;
    libraryRead: number;
    libraryNotLinked: number;
    linkedNotInLibrary: number;
  };
  libraryPdfs: { url: string; newSite: NewSiteAnswer | null }[];
  addressTally: { propertyPages: number; filled: number; emptyClosed: number; emptyNotClosed: number; notAnAddress: number };
  notes: string[];
  ids: { analytics: string[]; tagManager: string[]; universal: string[]; verification: string[] };
  answerCounts: Record<string, number>;
  requests: number;
}

export class StopRun extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message);
  }
}


const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

export function textOf(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export function isChallenge(headers: Headers, body: string): boolean {
  if ((headers.get('cf-mitigated') ?? '').toLowerCase() === 'challenge') return true;
  return /<title>\s*(Just a moment|Attention Required)/i.test(body) || /_cf_chl_opt|cf-browser-verification/i.test(body);
}

export function isLoginAnswer(status: number, headers: Headers): boolean {
  if (status === 401) return true;
  const loc = headers.get('location') ?? '';
  if (/^https?:\/\/([a-z0-9-]+\.)*vercel\.com\/(sso|login)/i.test(loc)) return true;
  return /_vercel_sso_nonce/i.test(headers.get('set-cookie') ?? '');
}

export function sitemapType(url: string): string | null {
  const m = /\/([^/]+?)-sitemap\d*\.xml(?:[?#].*)?$/i.exec(url);
  return m ? m[1].toLowerCase() : null;
}

const XML_HEAD = /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<\?xml-stylesheet[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*/;

function xmlRoot(text: string): string | null {
  const rest = text.replace(XML_HEAD, '');
  const m = /^<(sitemapindex|urlset)\b/i.exec(rest);
  return m ? m[1].toLowerCase() : null;
}

export function parseSitemapIndex(text: string): string[] {
  if (xmlRoot(text) !== 'sitemapindex') throw new Error('not a sitemap index (root element is not <sitemapindex>)');
  if (!/<\/sitemapindex>/i.test(text)) throw new Error('sitemap index is cut short (no closing </sitemapindex>)');
  const blocks = text.match(/<sitemap>[\s\S]*?<\/sitemap>/gi) ?? [];
  const raw = (text.match(/<sitemap>/gi) ?? []).length;
  if (blocks.length !== raw) throw new Error(`sitemap index has ${raw} <sitemap> tags but ${blocks.length} whole entries`);
  const locs = blocks.map((b) => /<loc>\s*([^<]+?)\s*<\/loc>/i.exec(b)?.[1]);
  if (locs.some((l) => !l)) throw new Error('a <sitemap> entry has no <loc>');
  if (locs.length === 0) throw new Error('sitemap index lists no sitemaps');
  return locs.map((l) => decodeEntities(l as string));
}

export function parseUrlset(text: string): { rawCount: number; locs: string[] } {
  if (xmlRoot(text) !== 'urlset') throw new Error('not a sitemap (root element is not <urlset>)');
  if (!/<\/urlset>/i.test(text)) throw new Error('sitemap is cut short (no closing </urlset>)');
  const rawCount = (text.match(/<url>/gi) ?? []).length;
  const blocks = text.match(/<url>[\s\S]*?<\/url>/gi) ?? [];
  if (blocks.length !== rawCount) throw new Error(`sitemap has ${rawCount} <url> tags but ${blocks.length} whole entries`);
  const locs = blocks.map((b) => /<loc>\s*([^<]+?)\s*<\/loc>/i.exec(b)?.[1]);
  if (locs.some((l) => !l)) throw new Error('a <url> entry has no <loc>');
  return { rawCount, locs: locs.map((l) => decodeEntities(l as string)) };
}

export function isPropertyPagePath(address: string): boolean {
  try {
    return /^\/properties\/[^/]+\/?$/i.test(new URL(address).pathname);
  } catch {
    return false;
  }
}

export function parsePropertyPage(html: string, pageUrl: string): PropertyPage {
  const pageTitleRaw = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '';
  const pageTitle = textOf(pageTitleRaw);
  if (!pageTitle) throw new Error('page has no <title>');
  const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const title = h1 ? textOf(h1[1]) : '';
  if (!title) throw new Error('property page has no title (<h1> is missing or empty)');
  const h2 = /<\/h1>\s*<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(html);
  const subtitle = h2 ? textOf(h2[1]) : '';
  const addressStatus: AddressStatus = !subtitle ? 'none' : isStreetAddress(subtitle) ? 'street' : 'not-an-address';
  const state: PageState = /closed-notes-row/.test(html) ? 'closed' : /class\s*=\s*["'][^"']*\bin-escrow\b/.test(html) ? 'in-escrow' : 'open';
  const pdfs = new Set<string>();
  let pdfLinkCount = 0;
  for (const m of html.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const href = decodeEntities((m[1] ?? m[2] ?? '').trim());
    if (!/\/wp-content\/uploads\/[^?#]*\.pdf(?:[?#]|$)/i.test(href)) continue;
    pdfLinkCount++;
    try {
      const u = new URL(href, pageUrl);
      u.hash = '';
      pdfs.add(u.toString());
    } catch {
    }
  }
  return {
    address: pageUrl,
    slug: slugOf(pageUrl),
    title,
    pageTitle,
    streetAddress: addressStatus === 'street' ? normalizeStreet(subtitle) : '',
    subtitle,
    addressStatus,
    state,
    pdfLinkCount,
    pdfs: [...pdfs].sort(),
  };
}

const STREET_WORD =
  /\b(?:street|st|avenue|ave|boulevard|blvd|road|rd|drive|dr|highway|hwy|parkway|pkwy|lane|ln|way|court|ct|place|pl|circle|cir|trail|pike|loop|freeway|fwy|expressway|expy|interstate|route|rte|square|plaza|terrace|ter)\b/i;
const STATE_OR_ZIP = /,\s*[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?\s*$|\b\d{5}(?:-\d{4})?\s*$/;

export function isStreetAddress(text: string): boolean {
  const s = text.trim();
  if (!/^\d+[A-Za-z]?(?:\s*[-–]\s*\d+[A-Za-z]?)?\s+[A-Za-z0-9#.]/.test(s)) return false;
  return STREET_WORD.test(s) || STATE_OR_ZIP.test(s);
}

export function normalizeStreet(text: string): string {
  return text.replace(/\s*\|\s*/g, ', ').replace(/\s+/g, ' ').trim();
}

export function slugOf(address: string): string {
  try {
    const segs = new URL(address).pathname.split('/').filter(Boolean);
    return decodeURIComponent(segs[segs.length - 1] ?? '');
  } catch {
    return '';
  }
}

export function landedElsewhere(requested: string, finalUrl: string): string | null {
  if (!finalUrl) return null;
  try {
    const norm = (u: URL) => `${u.host}${u.pathname.replace(/\/+$/, '')}${u.search}`.toLowerCase();
    return norm(new URL(requested)) === norm(new URL(finalUrl)) ? null : finalUrl;
  } catch {
    return null;
  }
}

export function extractIds(html: string): Report['ids'] {
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  const analytics = uniq(html.match(/\bG-[A-Z0-9]{8,12}\b/g) ?? []);
  const universal = uniq(html.match(/\bUA-\d{4,10}-\d{1,3}\b/g) ?? []);
  const tagManager = uniq(html.match(/\bGTM-[A-Z0-9]{4,8}\b/g) ?? []);
  const verification: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/name\s*=\s*["']google-site-verification["']/i.test(tag)) continue;
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
    verification.push(content ? decodeEntities(content) : '(meta tag with no content)');
  }
  return { analytics, universal, tagManager, verification: uniq(verification) };
}

export function labelFor(finalStatus: number, hops: number): Label {
  if (finalStatus >= 200 && finalStatus < 300) {
    return hops === 0 ? 'lands-0' : hops === 1 ? 'lands-1' : hops === 2 ? 'lands-2' : 'lands-more';
  }
  if (finalStatus === 404) return '404';
  if (finalStatus === 503) return '503';
  return 'other';
}

function fail(msg: string): never {
  throw new Error(msg);
}


interface Resp {
  status: number;
  headers: Headers;
  text: string;
  url: string;
}

interface ReadOptions {
  finalStatuses?: number[];
  validate?: (text: string, res: Resp) => void;
  informational?: boolean;
}

export async function run(opts: Options, deps: Deps): Promise<Report> {
  const failures: Failure[] = [];
  const checks: Check[] = [];
  let requests = 0;
  let nextSlot = 0;
  let stopped: StopRun | null = null;

  const notes: string[] = [];
  const noteSink = { push: (f: Failure) => void notes.push(`[${f.kind}] ${f.url}: ${f.reason}`) };
  const newHost = new URL(opts.newBase).host;
  const sitemaps: SitemapRead[] = [];
  const landed = new Map<string, string>();
  const libraryUrls: string[] = [];
  let libraryStated: number | null = null;
  const addressMap = new Map<string, { source: string }>();
  const pages = new Map<string, PropertyPage>();
  const posts: { address: string; title: string }[] = [];
  const answers = new Map<string, NewSiteAnswer>();
  let ids: Report['ids'] = { analytics: [], universal: [], tagManager: [], verification: [] };

  const pace = async () => {
    const t = deps.now();
    const start = Math.max(t, nextSlot);
    nextSlot = start + opts.paceMs;
    if (start > t) await deps.sleep(start - t);
  };

  async function request(url: string, redirect: 'follow' | 'manual', wantBody: boolean): Promise<Resp> {
    await pace();
    requests++;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), opts.timeoutMs);
    try {
      const res = await deps.fetch(url, {
        method: 'GET',
        redirect,
        signal: ctl.signal,
        headers: { 'user-agent': USER_AGENT, accept: '*/*' },
      });
      let text = '';
      if (wantBody) text = await res.text();
      else await res.body?.cancel().catch(() => undefined);
      return { status: res.status, headers: res.headers, text, url: res.url ?? '' };
    } finally {
      clearTimeout(timer);
    }
  }

  const reasonOf = (e: unknown) => {
    const err = e as Error;
    return err.name === 'AbortError' ? `timed out after ${opts.timeoutMs} ms` : err.message || String(err);
  };

  async function read(kind: string, url: string, ro: ReadOptions = {}): Promise<{ ok: true; res: Resp; landedAt: string } | { ok: false }> {
    let reason = 'no attempt';
    const sink = ro.informational ? noteSink : failures;
    for (let attempt = 1; attempt <= opts.tries; attempt++) {
      let final = false;
      try {
        const res = await request(url, 'follow', true);
        if (isChallenge(res.headers, res.text)) {
          throw new StopRun(4, `Cloudflare challenged the script at ${url} (HTTP ${res.status})`);
        }
        if (res.status !== 200) {
          final = (ro.finalStatuses ?? []).includes(res.status);
          throw new Error(`HTTP ${res.status}`);
        }
        ro.validate?.(res.text, res);
        const landedAt = landedElsewhere(url, res.url) ?? '';
        if (landedAt) sink.push({ kind: 'landed-elsewhere', url, reason: `answered from ${landedAt}, not from this address` });
        return { ok: true, res, landedAt };
      } catch (e) {
        if (e instanceof StopRun) {
          failures.push({ kind, url, reason: e.message });
          throw e;
        }
        reason = reasonOf(e);
        if (final) break;
        if (attempt < opts.tries) await deps.sleep(opts.backoffMs * 2 ** (attempt - 1));
      }
    }
    sink.push({ kind, url, reason });
    return { ok: false };
  }

  async function restTotal(type: string): Promise<number | null> {
    const candidates = [type, `${type}s`];
    for (const [i, base] of candidates.entries()) {
      const r = await read('rest-count', `${opts.oldBase}/wp-json/wp/v2/${encodeURIComponent(base)}?per_page=1&_fields=id`, {
        finalStatuses: [400, 401, 403, 404],
        validate: (_t, res) => {
          if (!/^\d+$/.test(res.headers.get('x-wp-total') ?? '')) fail('no X-WP-Total header');
        },
      });
      if (r.ok) return Number(r.res.headers.get('x-wp-total'));
      if (i === 0) failures.pop();
    }
    return null;
  }

  async function readPosts(): Promise<void> {
    let page = 1;
    let totalPages = 1;
    let expected: number | null = null;
    while (page <= totalPages) {
      const url = `${opts.oldBase}/wp-json/wp/v2/posts?per_page=100&page=${page}&_fields=link,title,status`;
      const r = await read('rest-posts', url, {
        validate: (t, res) => {
          if (!/^\d+$/.test(res.headers.get('x-wp-total') ?? '') || !/^\d+$/.test(res.headers.get('x-wp-totalpages') ?? '')) {
            fail('no X-WP-Total headers');
          }
          const j: unknown = JSON.parse(t);
          if (!Array.isArray(j) || j.some((p) => typeof (p as { link?: unknown }).link !== 'string')) {
            fail('posts answer is not a list of posts with links');
          }
        },
      });
      if (!r.ok) return;
      expected = Number(r.res.headers.get('x-wp-total'));
      totalPages = Math.max(1, Number(r.res.headers.get('x-wp-totalpages')));
      for (const p of JSON.parse(r.res.text) as { link: string; title?: { rendered?: string } }[]) {
        posts.push({ address: p.link, title: textOf(p.title?.rendered ?? '') });
      }
      page++;
    }
    checks.push({
      name: 'posts: entries the site says it holds (REST X-WP-Total) against posts read',
      expected: expected ?? 'unknown',
      actual: posts.length,
      ok: expected === posts.length,
    });
  }

  async function readLibrary(): Promise<void> {
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages) {
      const url = `${opts.oldBase}/wp-json/wp/v2/media?mime_type=application/pdf&per_page=100&page=${page}&_fields=source_url`;
      const r = await read('rest-media', url, {
        informational: true,
        validate: (t, res) => {
          if (!/^\d+$/.test(res.headers.get('x-wp-total') ?? '') || !/^\d+$/.test(res.headers.get('x-wp-totalpages') ?? '')) fail('no X-WP-Total headers');
          const j: unknown = JSON.parse(t);
          if (!Array.isArray(j) || j.some((m) => typeof (m as { source_url?: unknown }).source_url !== 'string')) fail('media answer is not a list with source_url');
        },
      });
      if (!r.ok) {
        notes.push('The PDF media library could not be read; the list of PDFs not linked from a property page is missing.');
        return;
      }
      libraryStated = Number(r.res.headers.get('x-wp-total'));
      totalPages = Math.max(1, Number(r.res.headers.get('x-wp-totalpages')));
      for (const m of JSON.parse(r.res.text) as { source_url: string }[]) if (/\.pdf(?:[?#]|$)/i.test(m.source_url)) libraryUrls.push(m.source_url);
      page++;
    }
    if (libraryStated !== libraryUrls.length) notes.push(`The media library states ${libraryStated} PDFs but its list returned ${libraryUrls.length}.`);
  }

  const pathOf = (address: string): string => {
    const u = new URL(address, opts.oldBase);
    return u.pathname + u.search;
  };

  async function probe(p: string): Promise<NewSiteAnswer> {
    let url = opts.newBase + p;
    const chain: string[] = [];
    for (let hop = 0; hop <= opts.maxHops; hop++) {
      let res: Resp | null = null;
      let reason = '';
      for (let attempt = 1; attempt <= opts.tries; attempt++) {
        try {
          res = await request(url, 'manual', false);
          break;
        } catch (e) {
          reason = reasonOf(e);
          if (attempt < opts.tries) await deps.sleep(opts.backoffMs * 2 ** (attempt - 1));
        }
      }
      if (!res) {
        failures.push({ kind: 'new-site', url, reason });
        return { label: 'unreadable', hops: hop, finalStatus: null, chain: [...chain, 'unreadable'].join('>'), finalUrl: url };
      }
      if (isLoginAnswer(res.status, res.headers)) {
        failures.push({ kind: 'new-site', url, reason: `the new site answers with a login page (HTTP ${res.status})` });
        throw new StopRun(3, `the new site at ${opts.newBase} answers with a login page (HTTP ${res.status}) at ${url}`);
      }
      chain.push(String(res.status));
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) {
          failures.push({ kind: 'new-site', url, reason: `HTTP ${res.status} with no Location` });
          return { label: 'unreadable', hops: hop, finalStatus: res.status, chain: chain.join('>'), finalUrl: url };
        }
        const next = new URL(loc, url);
        if (next.host !== newHost) {
          return { label: 'leaves-host', hops: hop + 1, finalStatus: res.status, chain: chain.join('>'), finalUrl: next.toString() };
        }
        url = next.toString();
        continue;
      }
      return { label: labelFor(res.status, hop), hops: hop, finalStatus: res.status, chain: chain.join('>'), finalUrl: url };
    }
    return { label: 'too-many-redirects', hops: opts.maxHops + 1, finalStatus: null, chain: chain.join('>'), finalUrl: url };
  }

  try {
    const idx = await read('sitemap-index', `${opts.oldBase}/sitemap_index.xml`, { validate: (t) => void parseSitemapIndex(t) });
    if (idx.ok) {
      const children = parseSitemapIndex(idx.res.text);
      let childrenRead = 0;
      for (const child of children) {
        const r = await read('sitemap', child, { finalStatuses: [403, 404], validate: (t) => void parseUrlset(t) });
        if (!r.ok) continue;
        childrenRead++;
        const parsed = parseUrlset(r.res.text);
        sitemaps.push({ url: child, type: sitemapType(child), rawCount: parsed.rawCount, entries: parsed.locs.map((loc) => ({ loc })) });
        for (const loc of parsed.locs) if (!addressMap.has(loc)) addressMap.set(loc, { source: child });
      }
      checks.push({ name: 'child sitemaps read against the children the index lists', expected: children.length, actual: childrenRead, ok: childrenRead === children.length });

      const byType = new Map<string, { read: number; urls: string[] }>();
      for (const s of sitemaps) {
        checks.push({
          name: `${s.url}: <url> tags in the text against addresses parsed`,
          expected: s.rawCount,
          actual: s.entries.length,
          ok: s.rawCount === s.entries.length,
        });
        const key = s.type ?? `(unnamed: ${s.url})`;
        const g = byType.get(key) ?? { read: 0, urls: [] };
        g.read += s.entries.length;
        g.urls.push(s.url);
        byType.set(key, g);
      }
      for (const [type, g] of byType) {
        const named = !type.startsWith('(unnamed');
        if (!named) failures.push({ kind: 'rest-count', url: g.urls.join(' '), reason: 'sitemap name gives no post type to count against' });
        const total = named ? await restTotal(type) : null;
        checks.push({
          name: `${type}: entries the site says it holds (REST X-WP-Total) against entries read in ${g.urls.length} sitemap(s)`,
          expected: total ?? 'unknown',
          actual: g.read,
          ok: total !== null && total === g.read,
        });
      }
    }

    const home = await read('home', `${opts.oldBase}/`, {
      validate: (t) => void (textOf(/<title>([\s\S]*?)<\/title>/i.exec(t)?.[1] ?? '') || fail('home page has no <title>')),
    });
    if (home.ok) ids = extractIds(home.res.text);

    const inPropertiesSitemap = sitemaps.filter((s) => s.type === 'properties').flatMap((s) => s.entries.map((e) => e.loc));
    const oddPath = inPropertiesSitemap.filter((a) => !isPropertyPagePath(a));
    if (oddPath.length) notes.push(`${oddPath.length} entries of the properties sitemap are not at /properties/<slug>/ (read as property pages all the same): ${oddPath.slice(0, 5).join(' ')}${oddPath.length > 5 ? ' ...' : ''}`);
    const propertyAddresses = [...new Set([...inPropertiesSitemap, ...[...addressMap.keys()].filter(isPropertyPagePath)])];
    for (const address of propertyAddresses) {
      const r = await read('property-page', address, { validate: (t) => void parsePropertyPage(t, address) });
      if (!r.ok) continue;
      pages.set(address, parsePropertyPage(r.res.text, address));
      if (r.landedAt) landed.set(address, r.landedAt);
    }
    if (idx.ok) {
      checks.push({
        name: 'property pages read against every entry of the properties sitemap(s) plus every /properties/<slug>/ address elsewhere',
        expected: propertyAddresses.length,
        actual: pages.size,
        ok: pages.size === propertyAddresses.length,
      });
      checks.push({
        name: 'property pages answered from their own address (no redirect to another page)',
        expected: pages.size,
        actual: pages.size - landed.size,
        ok: landed.size === 0,
      });
    }

    await readPosts();

    await readLibrary();

    const toAsk = new Set<string>();
    for (const a of addressMap.keys()) toAsk.add(pathOf(a));
    for (const p of posts) toAsk.add(pathOf(p.address));
    for (const pg of pages.values()) for (const pdf of pg.pdfs) toAsk.add(pathOf(pdf));
    for (const u of libraryUrls) toAsk.add(pathOf(u));
    for (const p of toAsk) answers.set(p, await probe(p));
    const unanswered = [...toAsk].filter((p) => answers.get(p)?.label === 'unreadable').length;
    checks.push({ name: 'addresses the new site answered (a failed read is not an answer)', expected: toAsk.size, actual: toAsk.size - unanswered, ok: unanswered === 0 });
  } catch (e) {
    if (e instanceof StopRun) stopped = e;
    else throw e;
  }

  const addresses: Report['addresses'] = [];
  const flagFor = (pg: PropertyPage): string => {
    if (pg.addressStatus === 'not-an-address') return `the line under the title is not a street address: "${pg.subtitle}"`;
    if (pg.addressStatus === 'none' && pg.state !== 'closed') return `${pg.state} page with no street address`;
    return '';
  };
  const row = (address: string, source: string): Report['addresses'][number] => {
    const pg = pages.get(address);
    return {
      address,
      slug: slugOf(address),
      source,
      title: pg?.title ?? '',
      streetAddress: pg?.streetAddress ?? '',
      subtitle: pg?.subtitle ?? '',
      addressStatus: pg?.addressStatus ?? '',
      state: pg?.state ?? '',
      landedAt: landed.get(address) ?? '',
      flag: pg ? flagFor(pg) : '',
      pdfs: pg?.pdfs ?? [],
      newSite: answers.get(pathOf(address)) ?? null,
    };
  };
  for (const [address, { source }] of addressMap) addresses.push(row(address, source));
  for (const p of posts) {
    addresses.push({ ...row(p.address, 'wp-json posts (in no sitemap)'), title: p.title });
  }
  const pdfMap = new Map<string, string[]>();
  for (const pg of pages.values()) for (const pdf of pg.pdfs) pdfMap.set(pdf, [...(pdfMap.get(pdf) ?? []), pg.address]);
  const pdfs = [...pdfMap].map(([url, foundOn]) => ({ url, foundOn, newSite: answers.get(pathOf(url)) ?? null }));
  const inLibrary = new Map(libraryUrls.map((u) => [u.toLowerCase(), u] as const));
  const linkedLower = new Set([...pdfMap.keys()].map((p) => p.toLowerCase()));
  const libraryPdfs = [...inLibrary]
    .filter(([lower]) => !linkedLower.has(lower))
    .map(([, url]) => url)
    .sort()
    .map((url) => ({ url, newSite: answers.get(pathOf(url)) ?? null }));
  const pagesList = [...pages.values()];
  const pdfCounts: Report['pdfCounts'] = {
    linksOnPages: pagesList.reduce((n, p) => n + p.pdfLinkCount, 0),
    uniqueOnPages: pdfMap.size,
    pagesWithPdf: pagesList.filter((p) => p.pdfs.length > 0).length,
    libraryStated,
    libraryRead: inLibrary.size,
    libraryNotLinked: libraryPdfs.length,
    linkedNotInLibrary: inLibrary.size === 0 ? 0 : [...linkedLower].filter((p) => !inLibrary.has(p)).length,
  };
  const addressTally: Report['addressTally'] = {
    propertyPages: pagesList.length,
    filled: pagesList.filter((p) => p.addressStatus === 'street').length,
    emptyClosed: pagesList.filter((p) => p.addressStatus === 'none' && p.state === 'closed').length,
    emptyNotClosed: pagesList.filter((p) => p.addressStatus === 'none' && p.state !== 'closed').length,
    notAnAddress: pagesList.filter((p) => p.addressStatus === 'not-an-address').length,
  };

  const answerCounts: Record<string, number> = {};
  for (const a of answers.values()) answerCounts[a.label] = (answerCounts[a.label] ?? 0) + 1;

  const passed = !stopped && failures.length === 0 && checks.every((c) => c.ok);
  const exitCode = stopped ? stopped.code : passed ? 0 : 1;
  return {
    result: passed ? 'PASS' : 'FAIL',
    stopped: stopped ? stopped.message : null,
    exitCode,
    date: new Date(deps.now()).toISOString().slice(0, 10),
    oldBase: opts.oldBase,
    newBase: opts.newBase,
    failures,
    checks,
    sitemaps,
    addresses,
    pdfs,
    pdfCounts,
    libraryPdfs,
    addressTally,
    notes,
    ids,
    answerCounts,
    requests,
  };
}


const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const answerText = (a: NewSiteAnswer | null) => (a ? `${a.label} (${a.chain})${a.label === 'leaves-host' ? ` -> ${a.finalUrl}` : ''}` : 'not asked');

export function formatReport(r: Report): string {
  const idsLine = (name: string, xs: string[]) => `- ${name}: ${xs.length ? xs.join(', ') : 'none'}`;
  const sitemapRows = r.addresses.filter((a) => !a.source.startsWith('wp-json'));
  const out: string[] = [];
  out.push(
    `RESULT: ${r.result}${r.stopped ? ` (stopped: ${r.stopped})` : ''}  failed reads: ${r.failures.length}  checks failed: ${r.checks.filter((c) => !c.ok).length}  pages flagged: ${r.addresses.filter((a) => a.flag).length}  exit code: ${r.exitCode}`,
  );
  out.push('');
  out.push(`# Old site read, ${r.date}`);
  out.push('');
  out.push(`Old site ${r.oldBase}; new site asked at ${r.newBase}; ${r.requests} requests.`);
  out.push('');
  out.push('## Counts');
  out.push(`- Addresses in the sitemaps: ${sitemapRows.length}`);
  out.push(`- Property pages read: ${r.addressTally.propertyPages}`);
  out.push(`- Posts (news), live but in no sitemap: ${r.addresses.length - sitemapRows.length}`);
  out.push(`- Failed reads: ${r.failures.length}`);
  out.push('');
  out.push('## Street addresses on the property pages');
  out.push('WordPress\'s REST list gives no address field for a property; the line under the page title is the only place a page shows one. It counts as an address only when it looks like a street address.');
  out.push(`- Property pages: ${r.addressTally.propertyPages}`);
  out.push(`- With a street address: ${r.addressTally.filled}`);
  out.push(`- Empty, closed deal: ${r.addressTally.emptyClosed}`);
  out.push(`- FLAGGED, empty on a page that is not closed: ${r.addressTally.emptyNotClosed}`);
  out.push(`- FLAGGED, the line is not a street address (a lease term, a name, ...): ${r.addressTally.notAnAddress}`);
  out.push('');
  out.push('## Old OM PDFs');
  out.push('These are the links on TODAY\'s property pages. The old site keeps no list of the OMs that were emailed or posted, so this is not a count of all of them.');
  out.push(`- /wp-content/uploads/*.pdf links on property pages: ${r.pdfCounts.linksOnPages} (${r.pdfCounts.uniqueOnPages} different PDFs, on ${r.pdfCounts.pagesWithPdf} pages)`);
  out.push(
    `- PDFs in WordPress's media library: the site states ${r.pdfCounts.libraryStated ?? 'nothing'}, its list returned ${r.pdfCounts.libraryRead}; ${r.pdfCounts.libraryNotLinked} of those are linked from no property page (listed below); ${r.pdfCounts.linkedNotInLibrary} linked PDFs are not in the list returned`,
  );
  out.push('');
  out.push('## Counts against what the site says it holds');
  out.push('| Check | Expected | Read | |');
  out.push('|---|---|---|---|');
  for (const c of r.checks) out.push(`| ${cell(c.name)} | ${c.expected} | ${c.actual} | ${c.ok ? 'ok' : 'MISMATCH'} |`);
  out.push('');
  out.push('## Failed reads');
  if (r.failures.length === 0) out.push('none');
  for (const f of r.failures) out.push(`- [${f.kind}] ${f.url}: ${f.reason}`);
  out.push('');
  out.push('## Ids on the old home page (raw HTML)');
  out.push(idsLine('Analytics (G-)', r.ids.analytics));
  out.push(idsLine('Universal Analytics (UA-)', r.ids.universal));
  out.push(idsLine('Tag Manager (GTM-)', r.ids.tagManager));
  out.push(idsLine('google-site-verification', r.ids.verification));
  out.push('');
  out.push('## What the new site answers');
  out.push('Hops are redirects followed before the last answer. `lands-0` is a page with no redirect.');
  const labels = Object.keys(r.answerCounts).sort();
  if (labels.length === 0) out.push('no answers');
  for (const l of labels) out.push(`- ${l}: ${r.answerCounts[l]}`);
  out.push('');
  out.push('## Notes');
  if (r.notes.length === 0) out.push('none');
  for (const n of r.notes) out.push(`- ${n}`);
  out.push('');
  out.push('## Flagged for a look');
  const flagged = r.addresses.filter((a) => a.flag);
  if (flagged.length === 0) out.push('none');
  for (const a of flagged) out.push(`- ${a.slug} ("${a.title}", ${a.state}): ${a.flag}`);
  out.push('');
  out.push('## Property pages with no street address');
  out.push('Listed by name and slug. The address column stays empty; what the page shows under its title is in the last column.');
  out.push('| Slug | Title | State | Page address | Line under the title |');
  out.push('|---|---|---|---|---|');
  for (const a of r.addresses) {
    if (a.addressStatus === 'street' || a.addressStatus === '') continue;
    out.push(`| ${cell(a.slug)} | ${cell(a.title)} | ${a.state} | ${cell(a.address)} | ${cell(a.subtitle)} |`);
  }
  out.push('');
  out.push('## Every address');
  out.push('| Address | Slug | Source | State | Title | Street address | Landed at | Old OM PDFs | New site answers |');
  out.push('|---|---|---|---|---|---|---|---|---|');
  for (const a of r.addresses) {
    out.push(
      `| ${cell(a.address)} | ${cell(a.slug)} | ${cell(a.source)} | ${a.state} | ${cell(a.title)} | ${cell(a.streetAddress)} | ${cell(a.landedAt)} | ${a.pdfs.length ? cell(a.pdfs.join(' ')) : ''} | ${cell(answerText(a.newSite))} |`,
    );
  }
  out.push('');
  out.push("## Old OM PDF links on today's property pages");
  out.push('| PDF | Found on | New site answers |');
  out.push('|---|---|---|');
  for (const p of r.pdfs) out.push(`| ${cell(p.url)} | ${cell(p.foundOn.join(' '))} | ${cell(answerText(p.newSite))} |`);
  out.push('');
  out.push('## PDFs in the media library that no property page links to');
  out.push('| PDF | New site answers |');
  out.push('|---|---|');
  for (const p of r.libraryPdfs) out.push(`| ${cell(p.url)} | ${cell(answerText(p.newSite))} |`);
  out.push('');
  return out.join('\n');
}

export function reportHead(r: Report): string {
  return formatReport(r).split('\n## Property pages with no street address')[0];
}


export function parseArgs(argv: string[]): Options {
  const o: Options = { oldBase: OLD_SITE_DEFAULT, newBase: NEW_SITE_DEFAULT, outDir: path.join('.tmp', 'old-site-check'), ...DEFAULT_OPTIONS };
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) throw new Error(`${flag} needs a value`);
    if (flag === '--old') o.oldBase = val.replace(/\/+$/, '');
    else if (flag === '--new') o.newBase = val.replace(/\/+$/, '');
    else if (flag === '--out') o.outDir = val;
    else if (flag === '--pace-ms') o.paceMs = Number(val);
    else throw new Error(`unknown argument ${flag}`);
  }
  for (const b of [o.oldBase, o.newBase]) {
    if (!/^https?:\/\/[^/]+$/i.test(b)) throw new Error(`${b} is not a site address (expected https://host, no path)`);
  }
  if (!Number.isFinite(o.paceMs) || o.paceMs < 0) throw new Error('--pace-ms must be a number of milliseconds');
  return o;
}

export function writeReport(r: Report, outDir: string): { md: string; json: string } {
  fs.mkdirSync(outDir, { recursive: true });
  const md = path.join(outDir, 'old-site-check.md');
  const json = path.join(outDir, 'old-site-check.json');
  fs.writeFileSync(md, formatReport(r));
  fs.writeFileSync(json, JSON.stringify(r, null, 2));
  return { md, json };
}

async function main(): Promise<void> {
  let opts: Options;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`old-site-check: ${(e as Error).message}`);
    process.exit(2);
  }
  const deps: Deps = { fetch: globalThis.fetch, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), now: () => Date.now() };
  const report = await run(opts, deps);
  const files = writeReport(report, opts.outDir);
  console.log(reportHead(report));
  console.log(`old-site-check: wrote ${path.resolve(files.md)}`);
  console.log(`old-site-check: wrote ${path.resolve(files.json)}`);
  console.log(`old-site-check: ${report.result}${report.stopped ? ` (stopped: ${report.stopped})` : ''}`);
  process.exit(report.exitCode);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(`old-site-check: ${(e as Error).stack ?? e}`);
    process.exit(1);
  });
}

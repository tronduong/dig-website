import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { INDEXABLE_HOSTS, NOINDEX_HEADER, isIndexableHost, normalizeHost } from './hosts';
import { loadGaOnIndexableHost, type GaDocument, type GaScriptTag, type GaWindow } from './ga';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

const HOSTS: [string, boolean][] = [
  ['duonginvestmentgroup.com', true],
  ['www.duonginvestmentgroup.com', true],
  ['dig-website-eta.vercel.app', false],
  ['dig-website-git-some-branch.vercel.app', false],
  ['duong-redesign.vercel.app', false],
  ['staging.duonginvestmentgroup.com', false],
  ['preview.duonginvestmentgroup.com', false],
  ['duonginvestmentgroup.com.evil.example', false],
  ['notduonginvestmentgroup.com', false],
  ['duonginvestmentgroup.co', false],
  ['duonginvestmentgroup-com.vercel.app', false],
  ['localhost', false],
  ['127.0.0.1', false],
];

describe('the host list', () => {
  it('names DIG\'s own domain, with and without www, and nothing else', () => {
    expect([...INDEXABLE_HOSTS]).toEqual(['duonginvestmentgroup.com', 'www.duonginvestmentgroup.com']);
  });

  it('pins duonginvestmentgroup.com as indexable (a misfire here would hide DIG from search)', () => {
    expect(isIndexableHost('duonginvestmentgroup.com')).toBe(true);
    expect(isIndexableHost('www.duonginvestmentgroup.com')).toBe(true);
  });

  it('reads a host the way a browser or Vercel reports it', () => {
    expect(normalizeHost('DuongInvestmentGroup.com')).toBe('duonginvestmentgroup.com');
    expect(normalizeHost('duonginvestmentgroup.com:443')).toBe('duonginvestmentgroup.com');
    expect(normalizeHost('duonginvestmentgroup.com.')).toBe('duonginvestmentgroup.com');
    expect(isIndexableHost('DUONGINVESTMENTGROUP.COM')).toBe(true);
  });

  it.each(HOSTS)('%s -> indexable: %s', (host, expected) => {
    expect(isIndexableHost(host)).toBe(expected);
  });

  it('treats a missing or empty host as not DIG\'s', () => {
    for (const host of [undefined, null, '', '   ']) expect(isIndexableHost(host)).toBe(false);
  });
});

describe('vercel.json: every host but DIG\'s answers X-Robots-Tag: noindex', () => {
  type Rule = {
    source: string;
    has?: unknown[];
    missing?: { type: string; value: string }[];
    headers: { key: string; value: string }[];
  };
  const rules = (JSON.parse(read('vercel.json')).headers ?? []) as Rule[];
  const noindexRules = rules.filter((r) =>
    r.headers.some((h) => h.key.toLowerCase() === NOINDEX_HEADER.key.toLowerCase()),
  );

  it('has exactly one such rule, for every path', () => {
    expect(noindexRules).toHaveLength(1);
    expect(noindexRules[0].source).toBe('/(.*)');
    expect(noindexRules[0].headers).toEqual([{ ...NOINDEX_HEADER }]);
  });

  it('applies it on a host DIG\'s own domain is missing from (never a `has` that names a host)', () => {
    const rule = noindexRules[0];
    expect(rule.has).toBeUndefined();
    expect(rule.missing).toHaveLength(1);
    expect(rule.missing![0].type).toBe('host');
  });

  const pattern = noindexRules[0].missing![0].value;
  const matchers = {
    as_written: new RegExp(pattern),
    anchored: new RegExp(`^(?:${pattern})$`),
  };

  it.each(HOSTS)('%s -> sends noindex: %s', (host, indexable) => {
    for (const [how, re] of Object.entries(matchers)) {
      const isDigsHost = re.test(host);
      expect(!isDigsHost, `${how}: ${host}`).toBe(!indexable);
    }
  });

  it('agrees with the host list for every host the table names', () => {
    for (const [host] of HOSTS) {
      expect(matchers.as_written.test(host), host).toBe(isIndexableHost(host));
    }
  });

  it('keeps the real host free of the header', () => {
    expect(matchers.as_written.test('duonginvestmentgroup.com')).toBe(true);
    expect(matchers.as_written.test('www.duonginvestmentgroup.com')).toBe(true);
  });
});

describe('GA4 loads only on DIG\'s own domain', () => {
  const GA_ID = 'G-TEST123456';

  function run(hostname: string, ...rest: [id?: string]) {
    const id = rest.length ? rest[0] : GA_ID;
    const appended: GaScriptTag[] = [];
    const win: GaWindow = { location: { hostname } };
    const doc: GaDocument = {
      createElement: () => ({ async: false, src: '' }),
      head: { appendChild: (node) => appended.push(node) },
    };
    const loaded = loadGaOnIndexableHost(win, doc, id);
    return { loaded, win, appended };
  }

  it('loads on duonginvestmentgroup.com and on www', () => {
    for (const host of ['duonginvestmentgroup.com', 'www.duonginvestmentgroup.com']) {
      const { loaded, win, appended } = run(host);
      expect(loaded, host).toBe(true);
      expect(appended, host).toHaveLength(1);
      expect(appended[0].src).toBe(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
      expect(appended[0].async).toBe(true);
      expect(typeof win.gtag).toBe('function');
      const calls = (win.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));
      expect(calls[1]).toEqual(['config', GA_ID, { anonymize_ip: true }]);
    }
  });

  it.each(HOSTS.filter(([, indexable]) => !indexable).map(([host]) => host))(
    'loads nothing on %s, and leaves window.gtag undefined (so no event listener attaches)',
    (host) => {
      const { loaded, win, appended } = run(host);
      expect(loaded).toBe(false);
      expect(appended).toHaveLength(0);
      expect(win.gtag).toBeUndefined();
      expect(win.dataLayer).toBeUndefined();
    },
  );

  it('loads nothing on DIG\'s domain when no measurement id is set', () => {
    for (const id of [undefined, '', '   ']) {
      const { loaded, appended, win } = run('duonginvestmentgroup.com', id);
      expect(loaded).toBe(false);
      expect(appended).toHaveLength(0);
      expect(win.gtag).toBeUndefined();
    }
  });
});

describe('the pages carry no GA4 script of their own', () => {
  const layout = read('src/layouts/Layout.astro');

  it('Layout.astro has no googletagmanager tag in its markup: the loader adds it, on DIG\'s host only', () => {
    expect(layout).not.toContain('googletagmanager.com');
    expect(layout).toMatch(/loadGaOnIndexableHost(<HTMLScriptElement>)?\(window, document, import\.meta\.env\.PUBLIC_GA_MEASUREMENT_ID\)/);
  });

  it('no other page or layout loads GA4', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(astro|tsx?|jsx?|mjs)$/.test(entry.name)) files.push(rel);
      }
    };
    walk('src');
    const holders = files.filter((f) => !f.endsWith('.test.ts') && read(f).includes('googletagmanager.com'));
    expect(holders).toEqual(['src/lib/seo/ga.ts']);
  });
});

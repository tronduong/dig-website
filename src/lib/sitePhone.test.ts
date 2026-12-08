import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { organizationForSite } from './seo/site';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const digits = (s: string) => s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

describe('the one DIG phone number', () => {
  const contact = read('src/pages/contact.astro');
  const contactTel = contact.match(/href="tel:([+\d]+)"/);

  it('the contact page shows one number, as a tap-to-call link', () => {
    expect(contactTel).not.toBeNull();
    expect(digits(contactTel![1])).toHaveLength(10);
  });

  const number = digits(contactTel![1]);

  it('the structured data carries it', () => {
    expect(digits(organizationForSite('https://duonginvestmentgroup.com').telephone)).toBe(number);
  });

  it('llms.txt carries it, and no other phone number', () => {
    const llms = read('public/llms.txt');
    const phones = [...llms.matchAll(/\(\d{3}\)\s*\d{3}-\d{4}/g)].map((m) => digits(m[0]));
    expect(phones).toEqual([number]);
  });

  it('a listing\'s agent card falls back to it', () => {
    const page = read('src/lib/listingAgents.ts');
    const phone = page.match(/const TEAM_PHONE = '([^']+)'/);
    expect(phone).not.toBeNull();
    expect(digits(phone![1])).toBe(number);
  });

  it('the old second number is gone from the site\'s source', () => {
    for (const file of ['src/lib/seo/site.ts', 'public/llms.txt', 'src/components/ListingPage.astro']) {
      expect(read(file), file).not.toMatch(/419[-. )]*3233/);
    }
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { shownListingsFrom } from './listingFile';

const DIR = join(process.cwd(), 'src', 'data', 'listings');
const realFiles = readdirSync(DIR)
  .filter((name) => name.endsWith('.json'))
  .map((name) => [name, JSON.parse(readFileSync(join(DIR, name), 'utf8'))] as const);
const norwalk = realFiles.find(([name]) => name === 'ca-norwalk-shoeteria-nnn-lease.json')![1];
const hiddenFiles = [
  ['escrow-one.json', { ...norwalk, id: 'escrow-one', status: 'In Escrow' }],
  ['closed-one.json', { ...norwalk, id: 'closed-one', title: 'Closedmarker | Deal', status: 'Closed', closed: { date: '2026-12-01', salePrice: 2_512_345 } }],
  ['withdrawn-one.json', { ...norwalk, id: 'withdrawn-one', title: 'Withdrawnmarker', status: 'Withdrawn', withdrawn: { date: '2026-12-01', reason: 'Owner pulled it' } }],
] as const;

vi.mock('../data/listings', async () => {
  const { shownListingsFrom: build } = await import('./listingFile');
  return { staticListings: build([...realFiles, ...hiddenFiles]) };
});
const { shownListing, shownListings } = await import('./listings');
const { lookupOldAddress } = await import('./oldAddress');

describe('hidden listings', () => {
  it('the function keeps Available and In Escrow and leaves out Closed and Withdrawn', () => {
    const ids = shownListingsFrom([...realFiles, ...hiddenFiles]).map((l) => l.id);
    expect(ids).toHaveLength(shownListingsFrom(realFiles).length + 1);
    expect(ids).toContain('escrow-one');
    expect(ids).not.toContain('closed-one');
    expect(ids).not.toContain('withdrawn-one');
  });

  it('the real listings module is built by that function and nothing else', () => {
    const source = readFileSync(join(DIR, 'index.ts'), 'utf8');
    expect(source).toMatch(/export const staticListings[^=]*=\s*shownListingsFrom\(/);
  });

  it('are not in the list, and not found by id; their address goes to /properties (302)', () => {
    expect(shownListings().map((l) => l.id)).not.toContain('closed-one');
    expect(shownListing('closed-one')).toBeNull();
    expect(shownListing('withdrawn-one')).toBeNull();
    expect(lookupOldAddress('/properties/closed-one')).toEqual({ answer: 'redirect', status: 302, location: '/properties' });
  });

  it('nothing of a hidden file is in what the site reads: not its title, its sale price or its reason', () => {
    const read = JSON.stringify(shownListings());
    for (const marker of ['Closedmarker', 'Withdrawnmarker', '2512345', 'Owner pulled it']) expect(read).not.toContain(marker);
  });
});

import { execFileSync } from 'node:child_process';

import { rawListing, withStatus } from './__fixtures__/listingFiles';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { highlightRuns, isShownStatus, listingFromFile, parseListingFile, splitHighlights } from './listingFile';

const DIR = join(process.cwd(), 'src', 'data', 'listings');
const NORWALK = 'ca-norwalk-shoeteria-nnn-lease';
const norwalk = () => withStatus(rawListing(NORWALK));
const check = (raw: unknown, name = `${NORWALK}.json`) => () => parseListingFile(name, raw);

describe('a listing file', () => {
  it('every file passes the schema, the 17 first among them', () => {
    const names = readdirSync(DIR).filter((name) => name.endsWith('.json'));
    expect(names.length).toBeGreaterThanOrEqual(17);
    for (const name of names) expect(check(JSON.parse(readFileSync(join(DIR, name), 'utf8')), name), name).not.toThrow();
  });

  it.each([
    ['a status not on the list', { status: 'Sold' }, 'status'],
    ['a key the schema does not know', { capRateCurrent: 5 }, 'capRateCurrent'],
    ['a title with two "|"', { title: 'A | B | C' }, 'title'],
    ['a price as text', { price: '$2,720,000' }, 'price'],
    ['bold marks that do not pair', { highlights: ['Leased **Through 2045'] }, 'highlights'],
    ['a heading with nothing under it', { highlights: ['One', '## Heading'] }, 'highlights'],
    ['an agent not on the team page', { agents: ['Someone Else'] }, 'agents'],
    ['no photos', { photos: [] }, 'photos'],
    ['a PDF name that is not a content hash', { pdf: { file: 'om.pdf', date: '2026-01-01' } }, 'pdf.file'],
    ['two figures after Price', { figures: ['capRate', 'gla'] }, 'figures'],
    ['Price as a figure after Price', { figures: ['price', 'gla', 'yearBuilt'] }, 'figures'],
    ['Closed with no close date', { status: 'Closed' }, 'closed'],
    ['Withdrawn with no date', { status: 'Withdrawn' }, 'withdrawn'],
    ['a cap rate above 20 (55 for 5.5)', { capRate: 55 }, 'capRate'],
    ['a pro forma cap rate above 20', { capRateProForma: 20.5 }, 'capRateProForma'],
    ['a cap rate below 1 (0.055 for 5.5)', { capRate: 0.055 }, 'capRate'],
    ['a pro forma cap rate below 1', { capRateProForma: 0.9 }, 'capRateProForma'],
    ['a figure labelled Cap Rate', { figures: [{ label: 'Cap Rate', value: '5.75%' }, 'gla', 'yearBuilt'] }, 'figures'],
    ['a figure labelled GLA', { figures: ['capRate', { label: 'GLA', value: '2,400 SF' }, 'yearBuilt'] }, 'figures'],
    ['a figure labelled Year Built', { figures: ['capRate', 'gla', { label: 'Year Built', value: '1999' }] }, 'figures'],
    ['the same figure by key and by label', { figures: ['capRate', { label: 'Cap Rate', value: '5.75%' }, 'gla'] }, 'figures'],
    ['a figure labelled Price', { figures: [{ label: 'Price', value: '$1' }, 'gla', 'yearBuilt'] }, 'figures'],
    ['a figure with no value on the listing', { figures: ['capRateProForma', 'gla', 'yearBuilt'] }, 'figures.0'],
    ['three stars in a row', { highlights: ['***a***', 'Two', 'Three'] }, 'highlights'],
    ['bold with a space at its edge', { highlights: ['Leased ** Through 2045**', 'Two', 'Three'] }, 'highlights'],
    ['bold in a heading', { highlights: ['## **Heading**', 'One', 'Two', 'Three'] }, 'highlights'],
    ['fewer than three highlights', { highlights: ['One', 'Two'] }, 'highlights'],
    ['two hero highlights before the first heading', { highlights: ['One', 'Two', '## Heading', 'Three'] }, 'highlights'],
    ['a heading as the first line (no hero highlights)', { highlights: ['## First Heading', 'One', 'Two', 'Three'] }, 'highlights'],
    ['six hero highlights', { highlights: ['1', '2', '3', '4', '5', '6', '## Heading', '7'] }, 'highlights'],
    ['the same agent twice', { agents: ['Ron Duong', 'Ron Duong'] }, 'agents'],
  ])('refuses %s', (_, change, field) => {
    expect(check({ ...norwalk(), ...change })).toThrow(new RegExp(String.raw`${NORWALK}\.json[\s\S]*${field}`));
  });

  it('refuses a file not named for its id', () => {
    expect(check(norwalk(), 'norwalk.json')).toThrow(/named for its id/);
  });

  it('refuses a missing field', () => {
    const { brokerOfRecord, ...rest } = norwalk();
    expect(brokerOfRecord).toBeTruthy();
    expect(check(rest)).toThrow(/brokerOfRecord/);
  });

  it('takes a file with no lease type, lease end date or renewal options', () => {
    const { leaseType, leaseEndDate, renewalOptions, ...rest } = norwalk();
    expect([leaseType, leaseEndDate, renewalOptions].some((v) => v !== undefined)).toBe(true);
    const listing = listingFromFile(parseListingFile(`${NORWALK}.json`, rest), 'https://files.example.com');
    expect([listing.leaseType, listing.leaseEndDate, listing.renewalOptions]).toEqual(['', null, '']);
  });

  it('takes the fields: featured, three figures, bold, a closed record', () => {
    const file = parseListingFile(`${NORWALK}.json`, {
      ...norwalk(),
      status: 'Closed',
      featured: true,
      figures: ['capRate', { label: 'Lot Size', value: '±0.63 AC' }, 'yearBuilt'],
      highlights: ['Leased **Through 2045**', 'Two', 'Three', '## Heading', 'Plain'],
      closed: { date: '2026-12-01', salePrice: null },
    });
    const listing = listingFromFile(file, 'https://files.example.com');
    expect(listing.featured).toBe(true);
    expect(listing.headlineFigures).toEqual(['price', 'capRate', { label: 'Lot Size', value: '±0.63 AC' }, 'yearBuilt']);
    expect(isShownStatus(listing.status)).toBe(false);
  });

  it('draws photos and the PDF from their R2 names', () => {
    const listing = listingFromFile(parseListingFile(`${NORWALK}.json`, norwalk()), 'https://files.example.com/');
    expect(listing.image).toBe(`https://files.example.com/listings/${NORWALK}/photos/01.jpg`);
    expect(listing.pdfUrl).toMatch(new RegExp(String.raw`^https://files\.example\.com/listings/${NORWALK}/om/offering-memorandum-[0-9a-f]{12}\.pdf$`));
    expect(listing.agentNames[0]).toBe('Ron Duong');
    expect(listing.headlineFigures).toBeNull();
  });

  it('only Available and In Escrow are shown', () => {
    expect(['Available', 'In Escrow', 'Closed', 'Withdrawn'].map((s) => isShownStatus(s as never))).toEqual([true, true, false, false]);
  });
});

describe('takes what it should', () => {
  it.each([
    ['three heroes and no heading', ['1', '2', '3']],
    ['four heroes, then a section', ['1', '2', '3', '4', '## Heading', '5']],
    ['five heroes, then two sections', ['1', '2', '3', '4', '5', '## One', '6', '## Two', '7']],
  ])('%s', (_, highlights) => {
    expect(check({ ...norwalk(), highlights })).not.toThrow();
  });

  it('a custom figure the site has no key for, and the 17 cap rates', () => {
    expect(
      check({
        ...norwalk(),
        figures: ['capRate', { label: 'Lot Size', value: '±0.63 AC' }, 'yearBuilt'],
      }),
    ).not.toThrow();
    expect(check({ ...norwalk(), capRate: 20 })).not.toThrow();
    expect(check({ ...norwalk(), capRate: 1, capRateProForma: 1 })).not.toThrow();
  });

  it.each(['Lease', 'Land', 'Year'])('a custom figure labelled %s (the start of a known name, not the whole of one)', (label) => {
    expect(check({ ...norwalk(), figures: ['capRate', { label, value: 'As written' }, 'gla'] })).not.toThrow();
  });
});

describe('bold in a highlight', () => {
  it('splits into plain and bold runs', () => {
    expect(highlightRuns('Leased **Through 2045**, Corporate')).toEqual([
      { text: 'Leased ', bold: false },
      { text: 'Through 2045', bold: true },
      { text: ', Corporate', bold: false },
    ]);
    expect(highlightRuns('**All bold**')).toEqual([{ text: 'All bold', bold: true }]);
    expect(highlightRuns('No bold')).toEqual([{ text: 'No bold', bold: false }]);
  });
});

describe('the build check', () => {
  const run = (dir: string) => execFileSync(process.execPath, ['--import', 'tsx', 'scripts/check-listings.ts', dir], { encoding: 'utf8', stdio: 'pipe' });

  it('passes the repo\'s files and stops on a bad one, naming it', () => {
    const count = readdirSync(DIR).filter((name) => name.endsWith('.json')).length;
    expect(run(DIR)).toContain(`${count} listing files are valid`);
    const dir = mkdtempSync(join(tmpdir(), 'listings-'));
    try {
      writeFileSync(join(dir, `${NORWALK}.json`), JSON.stringify({ ...norwalk(), status: 'Sold' }));
      let failure: { status?: number; stderr?: string } = {};
      try {
        run(dir);
      } catch (err) {
        failure = err as typeof failure;
      }
      expect(failure.status).toBe(1);
      expect(failure.stderr).toMatch(new RegExp(String.raw`${NORWALK}\.json[\s\S]*status`));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});

describe('splitHighlights -- heroes, then the OM sections', () => {
  it('the lines before the first heading are the heroes; each heading holds the lines after it', () => {
    expect(splitHighlights(['A', 'B', 'C', 'D', '## One', 'E', '## Two', 'F', 'G'])).toEqual({
      heroes: ['A', 'B', 'C', 'D'],
      sections: [
        { heading: 'One', bullets: ['E'] },
        { heading: 'Two', bullets: ['F', 'G'] },
      ],
    });
  });

  it('every one of the 17 files has three to five heroes', () => {
    for (const name of readdirSync(DIR).filter((n) => n.endsWith('.json'))) {
      const { heroes } = splitHighlights(JSON.parse(readFileSync(join(DIR, name), 'utf8')).highlights);
      expect(heroes.length, name).toBeGreaterThanOrEqual(3);
      expect(heroes.length, name).toBeLessThanOrEqual(5);
    }
  });
});


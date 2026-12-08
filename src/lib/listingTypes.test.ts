import { describe, it, expect } from 'vitest';
import { headlineCells, isLongPrice, shortYearBuiltNote, type FigureEntry, type Listing } from './listingTypes';

const full = {
  price: 1234567,
  capRate: 5.5,
  capRateProForma: 6.16,
  pricePerSF: 498.54,
  gla: 12900,
  glaApprox: true,
  landAreaSf: 66205,
  landAreaApprox: true,
  yearBuilt: 2015,
  leaseTerm: '10 Years NNN',
  type: 'Multi-Tenant',
} as Listing;

const withPick = (pick: FigureEntry[], record: Listing = full): Listing =>
  ({ ...record, headlineFigures: pick }) as Listing;

describe("headlineCells -- a listing never given a pick renders its type's four, in order", () => {
  const noProForma = { ...full, capRateProForma: null } as Listing;

  it('a Multi-Tenant listing: Price, Cap Rate, Price per SF, GLA', () => {
    expect(headlineCells(noProForma).map((s) => s.label)).toEqual(['Price', 'Cap Rate', 'Price per SF', 'GLA']);
  });

  it('a Single-Tenant and an Industrial listing: Price, Cap Rate, Lease Remaining, GLA', () => {
    for (const type of ['Single-Tenant', 'Industrial']) {
      expect(headlineCells({ ...noProForma, type } as Listing).map((s) => s.label), type).toEqual([
        'Price',
        'Cap Rate',
        'Lease Remaining',
        'GLA',
      ]);
    }
  });

  it('a pro forma cap rate takes the place of GLA, in every type', () => {
    expect(headlineCells(full).map((s) => s.label)).toEqual(['Price', 'Cap Rate', 'Price per SF', 'Cap Rate (Pro Forma)']);
    for (const type of ['Single-Tenant', 'Industrial']) {
      expect(headlineCells({ ...full, type } as Listing).map((s) => s.label), type).toEqual([
        'Price',
        'Cap Rate',
        'Lease Remaining',
        'Cap Rate (Pro Forma)',
      ]);
    }
  });

  it('a pick in the file wins over the default, pro forma or not', () => {
    expect(headlineCells(withPick(['price', 'capRate', 'gla', 'yearBuilt'])).map((s) => s.label)).toEqual([
      'Price',
      'Cap Rate',
      'GLA',
      'Year Built',
    ]);
  });

  it('leaves Land Area and Year Built OFF the four (pickable, not default)', () => {
    const labels = [...headlineCells(full), ...headlineCells(noProForma)].map((s) => s.label);
    for (const off of ['Land Area', 'Year Built']) expect(labels).not.toContain(off);
  });

  it('formats each cell to the exact string', () => {
    expect(headlineCells(full)).toEqual([
      { label: 'Price', head: '$1,234,567' },
      { label: 'Cap Rate', head: '5.50%' },
      { label: 'Price per SF', head: '$498.54' },
      { label: 'Cap Rate (Pro Forma)', head: '6.16%' },
    ]);
  });

  it('a null pick (never made) shows the four; an empty pick shows none; a type off the list with no pick shows none', () => {
    expect(headlineCells({ ...full, headlineFigures: null } as Listing)).toEqual(headlineCells(full));
    expect(headlineCells(withPick([]))).toEqual([]);
    expect(headlineCells({ ...full, type: 'Retail' } as unknown as Listing)).toEqual([]);
    expect(headlineCells({ ...full, type: undefined } as Listing)).toEqual([]);
  });
});

describe("headlineCells -- a stored pick renders AS PICKED, in the order picked", () => {
  it('honours the stored order, including metrics outside the default', () => {
    expect(headlineCells(withPick(['yearBuilt', 'leaseTerm', 'gla']))).toEqual([
      { label: 'Year Built', head: '2015' },
      { label: 'Lease Remaining', head: '10 Years NNN' },
      { label: 'GLA', head: '±12,900 SF' },
    ]);
  });

  it('prints a custom entry exactly as written, in place', () => {
    expect(headlineCells(withPick(['price', { label: 'NOI', value: '$412,000' }]))).toEqual([
      { label: 'Price', head: '$1,234,567' },
      { label: 'NOI', head: '$412,000', custom: true },
    ]);
  });

  it('a year is NEVER grouped (2015, not 2,015)', () => {
    expect(headlineCells(withPick(['yearBuilt']))[0].head).toBe('2015');
  });
});

describe('headlineCells -- land area and the ± flag', () => {
  it('heads with square feet and derives acres as the qualifier', () => {
    expect(headlineCells(withPick(['landAreaSf']))).toEqual([
      { label: 'Land Area', head: '±66,205 SF', sub: '±1.52 AC' },
    ]);
  });

  it('drops the ± when the measurement is not flagged approximate', () => {
    const exact = { ...full, glaApprox: false, landAreaApprox: false } as Listing;
    expect(headlineCells(withPick(['gla', 'landAreaSf'], exact))).toEqual([
      { label: 'GLA', head: '12,900 SF' },
      { label: 'Land Area', head: '66,205 SF', sub: '1.52 AC' },
    ]);
  });

  it('NEVER renders the retired compound "5.50% Current | 6.16% Pro Forma" string', () => {
    const rendered = headlineCells(full)
      .flatMap((s) => [s.head, s.sub ?? ''])
      .join(' ');
    expect(rendered).not.toContain('|');
    expect(rendered).not.toContain('Current');
    expect(rendered).not.toContain('Pro Forma');
  });
});

describe('headlineCells -- sparse until authored', () => {
  it('a picked pro forma cell is ABSENT when capRateProForma is null (three cells, not a blank)', () => {
    const stats = headlineCells(withPick(['price', 'capRate', 'capRateProForma', 'gla'], { ...full, capRateProForma: null } as Listing));
    expect(stats).toHaveLength(3);
    expect(stats.map((s) => s.label)).not.toContain('Cap Rate (Pro Forma)');
    expect(stats.map((s) => s.label)).toContain('Cap Rate');
  });

  it('DROPS every cell whose value is null (no empty cells)', () => {
    const sparse = {
      price: 1234567,
      capRate: null,
      capRateProForma: null,
      pricePerSF: null,
      gla: 12900,
      glaApprox: true,
      landAreaSf: null,
      landAreaApprox: false,
      yearBuilt: null,
      type: 'Multi-Tenant',
    } as Listing;
    const stats = headlineCells(sparse);
    expect(stats.map((s) => s.label)).toEqual(['Price', 'GLA']);
    expect(stats.every((s) => s.head)).toBe(true);
  });

  it('drops the derived acres qualifier along with a null land area', () => {
    expect(headlineCells({ ...full, landAreaSf: null } as Listing).map((s) => s.label)).not.toContain(
      'Land Area',
    );
  });

  it('an all-empty record yields no cells (never a row of blank labels)', () => {
    expect(headlineCells({} as Listing)).toEqual([]);
  });
});

describe('the year-built note', () => {
  it('shortens any form of renovated to Ren and keeps the rest', () => {
    for (const note of ['Renovated', 'renovated', 'Renovation', 'Renov.', 'Reno', 'Ren', ' RENOVATED ']) {
      expect(shortYearBuiltNote(note)).toBe('Ren');
    }
    expect(shortYearBuiltNote('Renovated 2019')).toBe('Ren 2019');
  });

  it('leaves other notes as written', () => {
    expect(shortYearBuiltNote('Expanded')).toBe('Expanded');
    expect(shortYearBuiltNote('Rented')).toBe('Rented');
  });
});

describe('isLongPrice -- $10,000,000 and up may shrink in a narrow cell', () => {
  it('a price of 11 characters or more, and nothing else', () => {
    const price = (value: number) => headlineCells({ ...full, price: value })[0];
    expect(isLongPrice(price(12_500_000))).toBe(true);
    expect(isLongPrice(price(10_000_000))).toBe(true);
    expect(isLongPrice(price(9_999_999))).toBe(false);
    expect(isLongPrice({ label: 'GLA', head: '±12,500,000 SF' })).toBe(false);
    expect(isLongPrice({ label: 'Price', head: '$12,500,000', custom: true })).toBe(false);
  });
});


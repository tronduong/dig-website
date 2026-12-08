import { describe, it, expect } from 'vitest';
import { propertyListingCardFromProperty } from './propertyListingCardModel';
import type { Listing } from './listingTypes';

const record = (over: Partial<Listing>): Listing =>
  ({
    id: 'x',
    title: 'X',
    image: '/images/x.webp',
    location: 'Irvine, CA',
    leaseType: 'NNN',
    price: 10240000,
    capRate: 5.5,
    ...over,
  }) as Listing;

describe('propertyListingCardFromProperty -- typed stats through formatStat', () => {
  it('formats an authored price and CURRENT cap rate (one rate, no compound string)', () => {
    const card = propertyListingCardFromProperty(record({ capRateProForma: 6.16 }));
    expect(card.price).toBe('$10,240,000');
    expect(card.capRate).toBe('5.50%');
    expect(card.capRate).not.toContain('|');
    expect(card.capRate).not.toContain('Pro Forma');
  });

  it("an unauthored (null) stat is the EMPTY STRING -- the view's drop-cell signal", () => {
    const card = propertyListingCardFromProperty(record({ price: null, capRate: null }));
    expect(card.price).toBe('');
    expect(card.capRate).toBe('');
  });

  it('an undefined stat behaves like null', () => {
    const r = record({});
    delete (r as Partial<Listing>).price;
    delete (r as Partial<Listing>).capRate;
    const card = propertyListingCardFromProperty(r);
    expect(card.price).toBe('');
    expect(card.capRate).toBe('');
  });
});

describe('propertyListingCardFromProperty -- what the card shows', () => {
  it('the full title with its "|" part, and no type tag', () => {
    const card = propertyListingCardFromProperty(record({ title: 'Shoeteria | NNN Lease' }));
    expect(card.title).toBe('Shoeteria | NNN Lease');
    expect(Object.keys(card)).not.toContain('displayPropertyType');
  });

  it('the In Escrow tag only for a listing in escrow', () => {
    expect(propertyListingCardFromProperty(record({ status: 'In Escrow' })).inEscrow).toBe(true);
    expect(propertyListingCardFromProperty(record({ status: 'Available' })).inEscrow).toBe(false);
  });
});

import { describe, it, expect } from 'vitest';
import { realEstateListingSchema, type ListingSchemaInput } from './schema';

const base: Omit<ListingSchemaInput, 'price' | 'status'> = {
  description: 'A single-tenant net lease asset.',
  image: '/images/x.webp',
  address: '1 Main St',
  location: 'Irvine, CA',
};

const offer = (input: ListingSchemaInput) =>
  (realEstateListingSchema(input, '/properties/x', 'X') as { offers: Record<string, unknown> }).offers;

describe('realEstateListingSchema -- Offer.price and availability', () => {
  it('emits a numeric v7 price as-is', () => {
    expect(offer({ ...base, price: 10240000, status: 'Available' }).price).toBe(10240000);
  });

  it('emits a string price (a closing) as-is', () => {
    expect(offer({ ...base, price: '$3,915,000', status: 'Sold' }).price).toBe('$3,915,000');
  });

  it('OMITS the price key for an unauthored (null) price -- never "price": null', () => {
    const o = offer({ ...base, price: null, status: 'Available' });
    expect('price' in o).toBe(false);
    expect(JSON.stringify(o)).not.toContain('"price":null');
    expect(o.priceCurrency).toBe('USD');
  });

  it('maps every status to an availability, including the legacy Sold', () => {
    expect(offer({ ...base, price: 1, status: 'Available' }).availability).toBe('https://schema.org/InStock');
    expect(offer({ ...base, price: 1, status: 'In Escrow' }).availability).toBe('https://schema.org/LimitedAvailability');
    expect(offer({ ...base, price: 1, status: 'Closed' }).availability).toBe('https://schema.org/SoldOut');
    expect(offer({ ...base, price: 1, status: 'Sold' }).availability).toBe('https://schema.org/SoldOut');
  });
});

describe('listingPostalAddress', () => {
  it('splits a full address into street, city, state and ZIP', async () => {
    const { listingPostalAddress } = await import('./schema');
    expect(listingPostalAddress('901 E. Imperial Highway, La Habra, CA 90631', 'La Habra, CA')).toEqual({
      '@type': 'PostalAddress',
      streetAddress: '901 E. Imperial Highway',
      addressLocality: 'La Habra',
      addressRegion: 'CA',
      postalCode: '90631',
      addressCountry: 'US',
    });
  });

  it('keeps a street that has its own comma-free number range', async () => {
    const { listingPostalAddress } = await import('./schema');
    expect(listingPostalAddress('13316-24 San Antonio Drive, Norwalk, CA 90650', 'Norwalk, CA').streetAddress).toBe('13316-24 San Antonio Drive');
  });

  it('leaves the address as it was when it cannot be split cleanly or the city disagrees', async () => {
    const { listingPostalAddress } = await import('./schema');
    expect(listingPostalAddress('Somewhere without a ZIP', 'Nowhere, CA')).toMatchObject({ streetAddress: 'Somewhere without a ZIP', addressLocality: 'Nowhere, CA' });
    expect(listingPostalAddress('1 Main St, Irvine, CA 92612', 'Tustin, CA')).toMatchObject({ streetAddress: '1 Main St, Irvine, CA 92612', addressLocality: 'Tustin, CA' });
  });
});

describe('realEstateListingSchema extra facts', () => {
  it('adds listed date, floor size and property type only when the listing has them', () => {
    const full = realEstateListingSchema({ ...base, price: 1, status: 'Available', listed: '2026-11-30', gla: 31348, type: 'Single-Tenant' }, '/properties/x', 'X') as Record<string, unknown>;
    expect(full.datePosted).toBe('2026-11-30');
    expect(full.floorSize).toEqual({ '@type': 'QuantitativeValue', value: 31348, unitCode: 'FTK' });
    expect(full.additionalType).toBe('Single-Tenant');
    const bare = realEstateListingSchema({ ...base, price: 1, status: 'Available', gla: null }, '/properties/x', 'X') as Record<string, unknown>;
    expect('datePosted' in bare).toBe(false);
    expect('floorSize' in bare).toBe(false);
    expect('additionalType' in bare).toBe(false);
  });
});

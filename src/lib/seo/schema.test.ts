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

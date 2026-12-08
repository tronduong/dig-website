import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { shownListing, shownListings } from './listings';
import { filesUrl } from './filesUrl';
import { listingAs, shownFileCount } from './__fixtures__/listingFiles';

const NORWALK = 'ca-norwalk-shoeteria-nnn-lease';
const first = () => shownListings()[0].id;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('listings read from the files in the repo', () => {
  let hub: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    hub = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no other service is called'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it('reads a listing by its address with no network call', () => {
    expect(shownListing(first())?.id).toBe(first());
    expect(hub).not.toHaveBeenCalled();
  });

  it('reads the list with no network call', () => {
    expect(shownListings().length).toBe(shownFileCount());
    expect(hub).not.toHaveBeenCalled();
  });

  it('an address with no file is not found, so the old-address path runs', () => {
    expect(shownListing('no-such-listing')).toBeNull();
  });

  it("Norwalk's figures are the OM's Offering Summary", () => {
    expect(listingAs(NORWALK)).toMatchObject({
      price: 2_720_000,
      capRate: 5.75,
      pricePerSF: 377.78,
      gla: 7_200,
      glaApprox: true,
      landAreaSf: 11_901,
      landAreaApprox: true,
      yearBuilt: 1923,
      leaseType: 'NNN',
      leaseEndDate: '2035-07-31',
      status: 'Available',
    });
  });

  it('every listing file names photos and an OM that are in public/listings/<id>/', () => {
    const dir = join(process.cwd(), 'src', 'data', 'listings');
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const file = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      const at = (rest: string) => join(process.cwd(), 'public', 'listings', file.id, rest);
      for (const photo of file.photos) expect(existsSync(at(`photos/${photo}`)), `${file.id} ${photo}`).toBe(true);
      expect(existsSync(at(`om/${file.pdf.file}`)), `${file.id} OM`).toBe(true);
    }
  });

  it('every listing has photos and an OM, each at its own R2 name under the files address', () => {
    const listings = shownListings();
    expect(listings.length).toBe(shownFileCount());
    const base = filesUrl('');
    for (const listing of listings) {
      expect(listing.images.length, listing.id).toBeGreaterThan(0);
      expect(listing.images, listing.id).toContain(listing.image);
      for (const image of listing.images) {
        expect(image, listing.id).toMatch(new RegExp(`^${escape(base)}listings/${listing.id}/photos/\\d{2}\\.jpg$`));
      }
      expect(listing.pdfUrl, listing.id).toMatch(
        new RegExp(`^${escape(base)}listings/${listing.id}/om/offering-memorandum-[0-9a-f]{12}\\.pdf$`),
      );
    }
  });

  it('the files address comes from one setting, with or without a trailing slash', () => {
    expect(filesUrl('listings/x/photos/01.jpg', 'https://files.example.com/')).toBe('https://files.example.com/listings/x/photos/01.jpg');
    expect(filesUrl('/listings/x/om/a.pdf', ' https://files.example.com ')).toBe('https://files.example.com/listings/x/om/a.pdf');
  });
});

describe('the order of the shown listings', () => {
  it('is Available newest first, then In Escrow, with ties by id', () => {
    const list = shownListings();
    const firstEscrow = list.findIndex((l) => l.status === 'In Escrow');
    if (firstEscrow >= 0) expect(list.slice(firstEscrow).every((l) => l.status === 'In Escrow')).toBe(true);
    const available = list.filter((l) => l.status !== 'In Escrow');
    for (let i = 1; i < available.length; i++) {
      const [a, b] = [available[i - 1], available[i]];
      expect(a.listed > b.listed || (a.listed === b.listed && a.id < b.id), `${a.id} before ${b.id}`).toBe(true);
    }
  });

  it('leads with the newest Available listings, the three Home shows', () => {
    const list = shownListings();
    const lead = list.slice(0, 3);
    expect(lead.every((l) => l.status === 'Available')).toBe(true);
    const newestLed = Math.min(...lead.map((l) => Date.parse(l.listed)));
    expect(list.slice(3).filter((l) => l.status === 'Available' && Date.parse(l.listed) > newestLed)).toEqual([]);
  });
});

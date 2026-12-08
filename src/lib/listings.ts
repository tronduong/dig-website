
import { staticListings } from '../data/listings';
import type { Listing } from './listingTypes';

export const LISTINGS_CACHE_CONTROL = 's-maxage=30, stale-while-revalidate=30, stale-if-error=86400';

export function shownListings(): Listing[] {
  return staticListings;
}

export function shownListing(id: string): Listing | null {
  return staticListings.find((listing) => listing.id === id) ?? null;
}

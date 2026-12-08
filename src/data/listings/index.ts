import { shownListingsFrom } from '../../lib/listingFile';
import type { Listing } from '../../lib/listingTypes';

const files = import.meta.glob('./*.json', { eager: true, import: 'default' });

export const staticListings: Listing[] = shownListingsFrom(
  Object.entries(files).map(([path, raw]) => [path.slice(2), raw] as const),
);

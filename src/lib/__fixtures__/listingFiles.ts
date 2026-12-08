import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { isShownStatus, listingFromFile, parseListingFile } from '../listingFile';
import type { Listing, ListingStatus } from '../listingTypes';

export const LISTINGS_DIR = join(process.cwd(), 'src', 'data', 'listings');

export const rawListing = (id: string): Record<string, unknown> => JSON.parse(readFileSync(join(LISTINGS_DIR, `${id}.json`), 'utf8'));

export function withStatus(raw: Record<string, unknown>, status: ListingStatus = 'Available'): Record<string, unknown> {
  const { closed: _closed, withdrawn: _withdrawn, ...rest } = raw;
  return { ...rest, status };
}

export const listingAs = (id: string, status: ListingStatus = 'Available'): Listing =>
  listingFromFile(parseListingFile(`${id}.json`, withStatus(rawListing(id), status)));

export const shownFileCount = () =>
  readdirSync(LISTINGS_DIR)
    .filter((name) => name.endsWith('.json'))
    .filter((name) => isShownStatus(JSON.parse(readFileSync(join(LISTINGS_DIR, name), 'utf8')).status)).length;

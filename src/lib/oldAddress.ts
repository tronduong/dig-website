import { OLD_LISTING_PDFS, OLD_LISTING_SLUGS, OLD_NEWS_POSTS } from '../data/oldAddresses';
import { LISTINGS_CACHE_CONTROL, shownListing } from './listings';

export type OldAddressAnswer =
  | { answer: 'redirect'; status: 301 | 302; location: string }
  | { answer: 'not-found' };

const PROPERTIES_PATH = '/properties';

export function cleanPath(rawPath: string): string | null {
  if (typeof rawPath !== 'string') return null;
  let rest = rawPath.trim();
  const origin = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i.exec(rest);
  if (origin) rest = rest.slice(origin[0].length) || '/';
  const cut = rest.search(/[?#]/);
  if (cut >= 0) rest = rest.slice(0, cut);
  if (!rest.startsWith('/')) return null;
  if (/%2f/i.test(rest)) return null;
  const trimmed = rest.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return null;
  }
  const path = decoded === '' ? '/' : decoded;
  if (path.split('/').includes('..')) return null;
  return path;
}

export function normalizePath(rawPath: string): string | null {
  const path = cleanPath(rawPath);
  return path === null ? null : path.toLowerCase();
}

export function pathOfRequest(request: Request): string {
  try {
    return new URL(request.url).pathname;
  } catch {
    return '';
  }
}

export function carryVisitorKeys(address: string, search: string): string {
  const kept = search
    .replace(/^\?/, '')
    .split('&')
    .filter((piece) => piece.length > 0)
    .map(percentEncodeUnsafe);
  if (kept.length === 0) return address;
  return `${address}${address.includes('?') ? '&' : '?'}${kept.join('&')}`;
}

function percentEncodeUnsafe(text: string): string {
  return text.replace(/[^\x21-\x7e]/gu, (ch) =>
    [...new TextEncoder().encode(ch)].map((b) => `%${b.toString(16).toUpperCase().padStart(2, '0')}`).join(''),
  );
}

const lower = (table: Readonly<Record<string, string>>) =>
  new Map(Object.entries(table).map(([from, to]) => [from.toLowerCase(), to]));
const SLUGS = lower(OLD_LISTING_SLUGS);
const PDFS = lower(OLD_LISTING_PDFS);
const NEWS = new Set(OLD_NEWS_POSTS.map((path) => path.toLowerCase()));

const NOT_FOUND: OldAddressAnswer = { answer: 'not-found' };

export function lookupOldAddress(rawPath: string, search = ''): OldAddressAnswer {
  const asWritten = cleanPath(rawPath);
  const key = normalizePath(rawPath);
  if (key === null || asWritten === null) return NOT_FOUND;
  const go = (status: 301 | 302, address: string): OldAddressAnswer =>
    address === asWritten ? NOT_FOUND : { answer: 'redirect', status, location: carryVisitorKeys(address, search) };
  const toListing = (id: string) =>
    shownListing(id) ? go(301, `${PROPERTIES_PATH}/${encodeURIComponent(id)}`) : go(302, PROPERTIES_PATH);

  if (key === PROPERTIES_PATH) return go(301, PROPERTIES_PATH);
  const segments = key.split('/').slice(1);
  if (segments[0] === 'properties' && segments.length === 2) {
    if (shownListing(segments[1])) return toListing(segments[1]);
    const id = SLUGS.get(segments[1]);
    if (id) return toListing(id);
  }
  const pdfListing = PDFS.get(key);
  if (pdfListing) return toListing(pdfListing);
  if (NEWS.has(key)) return go(301, '/about');
  if (segments[0] === 'properties' && segments.length > 1) return go(302, PROPERTIES_PATH);
  if (key.startsWith('/wp-content/uploads/') && key.endsWith('.pdf')) return go(302, PROPERTIES_PATH);
  return NOT_FOUND;
}

export function redirectResponse(answer: Extract<OldAddressAnswer, { answer: 'redirect' }>): Response {
  return new Response(null, {
    status: answer.status,
    headers: { Location: answer.location, 'Cache-Control': LISTINGS_CACHE_CONTROL },
  });
}

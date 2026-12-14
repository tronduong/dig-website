import { isEmailShape, toOneLine } from './forms/formChecks';

export const OM_EMAIL_KEY = 'dig_om_email';
export const OM_ROUTE = '/api/om-download';
export const OM_EMAIL_MAX = 200;
export const OM_HONEYPOT_FIELD = 'website';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function cleanEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = toOneLine(raw);
  if (!value || value.length > OM_EMAIL_MAX) return null;
  return isEmailShape(value) ? value : null;
}

export function readSavedEmail(storage: StorageLike | null | undefined): string | null {
  try {
    return cleanEmail(storage?.getItem(OM_EMAIL_KEY));
  } catch {
    return null;
  }
}

export function saveEmail(storage: StorageLike | null | undefined, email: string): boolean {
  try {
    if (!storage) return false;
    storage.setItem(OM_EMAIL_KEY, email);
    return true;
  } catch {
    return false;
  }
}

export interface OmLead {
  email: string;
  listingId: string;
  firstTime: boolean;
}

export async function sendOmLead(lead: OmLead, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const body = new FormData();
    body.set('email', lead.email);
    body.set('listing_id', lead.listingId);
    body.set('first_time', lead.firstTime ? 'yes' : 'no');
    body.set(OM_HONEYPOT_FIELD, '');
    const res = await fetchImpl(OM_ROUTE, { method: 'POST', body, keepalive: true });
    return res.ok;
  } catch {
    return false;
  }
}

export type OmRead =
  | { kind: 'ok'; lead: OmLead }
  | { kind: 'bot' }
  | { kind: 'invalid'; field: 'email' | 'listing_id' };

export function readOmRequest(formData: FormData): OmRead {
  const trap = formData.get(OM_HONEYPOT_FIELD);
  if (typeof trap === 'string' && trap.trim() !== '') return { kind: 'bot' };
  const email = cleanEmail(formData.get('email'));
  if (!email) return { kind: 'invalid', field: 'email' };
  const id = formData.get('listing_id');
  const listingId = typeof id === 'string' ? id.trim() : '';
  if (!/^[a-z0-9-]{1,100}$/.test(listingId)) return { kind: 'invalid', field: 'listing_id' };
  return { kind: 'ok', lead: { email, listingId, firstTime: formData.get('first_time') === 'yes' } };
}

export function omSubject(listingName: string): string {
  return toOneLine(`OM download: ${listingName}`);
}

export function composeOmText(
  lead: OmLead,
  listing: { name: string; address: string; pageUrl: string },
  when: string,
): string {
  return [
    'Someone downloaded an OM. Reply to this email to reach them directly.',
    '',
    `Email: ${lead.email}`,
    `Listing: ${listing.name}`,
    `Address: ${listing.address}`,
    `Page: ${listing.pageUrl}`,
    `Entered email on this download: ${lead.firstTime ? 'yes, first time on this device' : 'no, returning visitor'}`,
    '',
    `Downloaded at ${when}`,
  ].join('\n');
}

export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return {
    allow(key: string): boolean {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((at) => t - at < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 5000) {
        for (const [k, list] of hits) if (list.every((at) => t - at >= windowMs)) hits.delete(k);
      }
      return true;
    },
  };
}

// Where a visitor came from (UTM tags, landing page, referring site), kept for the browser tab's session.
// The values ride along with form submissions as hidden fields, so no form looks any different.

export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
export const ATTRIBUTION_KEYS = [...UTM_KEYS, 'landing_page', 'referrer'] as const;
export type AttributionKey = (typeof ATTRIBUTION_KEYS)[number];
export type Attribution = Record<AttributionKey, string>;

export const ATTRIBUTION_STORAGE_KEY = 'dig_attribution';
export const PAGE_URL_FIELD = 'page_url';
export const UTM_MAX = 200;
export const URL_MAX = 500;

const CONTROLS = new RegExp('[\\u0000-\\u001f\\u007f\\u2028\\u2029]+', 'g');

export function emptyAttribution(): Attribution {
  return { utm_source: '', utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '', landing_page: '', referrer: '' };
}

export function cleanAttributionValue(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROLS, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max).trim();
}

function maxOf(key: AttributionKey): number {
  return key === 'landing_page' || key === 'referrer' ? URL_MAX : UTM_MAX;
}

export function sanitizeAttribution(raw: Partial<Record<string, unknown>> | null | undefined): Attribution {
  const out = emptyAttribution();
  if (!raw) return out;
  for (const key of ATTRIBUTION_KEYS) out[key] = cleanAttributionValue(raw[key], maxOf(key));
  return out;
}

export function hasAttribution(a: Attribution): boolean {
  return ATTRIBUTION_KEYS.some((key) => a[key] !== '');
}

function utmsFrom(search: string): Partial<Attribution> | null {
  const params = new URLSearchParams(search);
  const found: Partial<Attribution> = {};
  let any = false;
  for (const key of UTM_KEYS) {
    const value = cleanAttributionValue(params.get(key), UTM_MAX);
    found[key] = value;
    if (value) any = true;
  }
  return any ? found : null;
}

function externalReferrer(referrer: string, pageUrl: string): string {
  if (!referrer) return '';
  try {
    const from = new URL(referrer);
    if (from.protocol !== 'http:' && from.protocol !== 'https:') return '';
    if (from.host === new URL(pageUrl).host) return '';
    return cleanAttributionValue(referrer, URL_MAX);
  } catch {
    return '';
  }
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readStoredAttribution(storage: StorageLike | null | undefined): Attribution | null {
  try {
    const raw = storage?.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeAttribution(parsed as Record<string, unknown>);
  } catch {
    return null;
  }
}

// First page of the tab session: remember landing page, outside referrer and any UTM tags.
// A later page in the same session with fresh UTM tags replaces the UTM tags only.
export function updateAttribution(
  stored: Attribution | null,
  visit: { url: string; referrer: string },
): Attribution {
  const url = new URL(visit.url);
  const fresh = utmsFrom(url.search);
  if (!stored) {
    return sanitizeAttribution({
      ...(fresh ?? {}),
      landing_page: url.pathname + url.search,
      referrer: externalReferrer(visit.referrer, visit.url),
    });
  }
  return fresh ? sanitizeAttribution({ ...stored, ...fresh }) : stored;
}

export function captureVisit(
  storage: StorageLike | null | undefined,
  visit: { url: string; referrer: string },
): Attribution {
  const next = updateAttribution(readStoredAttribution(storage), visit);
  try {
    storage?.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Attribution is a bonus. The page and its forms still work.
  }
  return next;
}

function browserStorage(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function captureVisitInBrowser(): void {
  if (typeof window === 'undefined') return;
  try {
    captureVisit(browserStorage(), { url: window.location.href, referrer: document.referrer });
  } catch {
    // Never let attribution break a page.
  }
}

export function currentAttribution(): Attribution {
  if (typeof window === 'undefined') return emptyAttribution();
  const storage = browserStorage();
  const stored = readStoredAttribution(storage);
  if (stored) return stored;
  try {
    return updateAttribution(null, { url: window.location.href, referrer: document.referrer });
  } catch {
    return emptyAttribution();
  }
}

// Adds the hidden attribution fields (and the page address) to a submission. Adds nothing when there is nothing to send.
export function addAttributionFields(body: FormData, attribution: Attribution = currentAttribution()): void {
  try {
    for (const key of ATTRIBUTION_KEYS) {
      if (attribution[key]) body.set(key, attribution[key]);
    }
    if (typeof window !== 'undefined' && !body.has(PAGE_URL_FIELD)) {
      const page = cleanAttributionValue(window.location.href, URL_MAX);
      if (page) body.set(PAGE_URL_FIELD, page);
    }
  } catch {
    // Never block a submission.
  }
}

export function readAttributionFields(formData: FormData): Attribution {
  const raw: Record<string, unknown> = {};
  for (const key of ATTRIBUTION_KEYS) raw[key] = formData.get(key);
  return sanitizeAttribution(raw);
}

export function readPageUrl(formData: FormData): string {
  return cleanAttributionValue(formData.get(PAGE_URL_FIELD), URL_MAX);
}

const EMAIL_LABELS: Record<AttributionKey, string> = {
  utm_source: 'Campaign source',
  utm_medium: 'Campaign medium',
  utm_campaign: 'Campaign name',
  utm_term: 'Campaign term',
  utm_content: 'Campaign content',
  landing_page: 'Landing page',
  referrer: 'Referring site',
};

// Lines for the lead email. Empty when the visitor arrived with nothing to report, so the email stays as it was.
export function attributionEmailLines(a: Attribution): string[] {
  const rows = ATTRIBUTION_KEYS.filter((key) => a[key] !== '').map((key) => `${EMAIL_LABELS[key]}: ${a[key]}`);
  return rows.length === 0 ? [] : ['', 'Where this visitor came from:', ...rows];
}

export function withAttributionLines(text: string, a: Attribution): string {
  const lines = attributionEmailLines(a);
  return lines.length === 0 ? text : [text, ...lines].join('\n');
}

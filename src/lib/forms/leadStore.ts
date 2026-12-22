import { sanitizeAttribution, emptyAttribution, type Attribution } from '../attribution';
import { writeFormLog } from './formLog';

// Saves one JSON record per accepted lead to a PRIVATE Vercel Blob store, so the lead pipeline can read it later.
// The store is set by LEADS_BLOB_READ_WRITE_TOKEN. It must never be the public listing-files store.
// Saving is a bonus: any problem here is logged and never changes the visitor's answer or the lead email.

export const LEADS_TOKEN_ENV = 'LEADS_BLOB_READ_WRITE_TOKEN';
export const PUBLIC_LISTING_STORE_ID = '7kiydjgmy8s6uukz';
export const BLOB_API_URL = 'https://vercel.com/api/blob/';
export const BLOB_API_VERSION = '13';
export const LEAD_STORE_TIMEOUT_MS = 5000;

export type LeadFormType = 'om_download' | 'contact' | 'valuation' | 'signup';
export type LeadRole = 'Principal' | 'Broker' | '';

export interface LeadRecord {
  id: string;
  submittedAt: string;
  formType: LeadFormType;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  role: LeadRole;
  listingId: string;
  listingName: string;
  propertyAddress: string;
  topic: string;
  pageUrl: string;
  attribution: Attribution;
}

export type LeadInput = Omit<LeadRecord, 'id' | 'submittedAt' | 'attribution'> & { attribution?: Attribution };

export function splitFullName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export function leadRole(raw: unknown): LeadRole {
  if (typeof raw !== 'string') return '';
  const value = raw.trim().toLowerCase();
  if (value === 'principal') return 'Principal';
  if (value === 'broker') return 'Broker';
  return '';
}

export function buildLeadRecord(input: LeadInput, requestId: string, now: Date = new Date()): LeadRecord {
  return {
    id: requestId,
    submittedAt: now.toISOString(),
    formType: input.formType,
    firstName: input.firstName,
    lastName: input.lastName,
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
    role: input.role,
    listingId: input.listingId,
    listingName: input.listingName,
    propertyAddress: input.propertyAddress,
    topic: input.topic,
    pageUrl: input.pageUrl,
    attribution: sanitizeAttribution(input.attribution ?? emptyAttribution()),
  };
}

export function serializeLeadRecord(record: LeadRecord): string {
  return JSON.stringify(record, null, 2) + '\n';
}

// leads/YYYY-MM-DD/<timestamp>-<formType>-<requestId>.json, with the UTC date and a file-name-safe timestamp.
export function leadPathname(record: LeadRecord): string {
  const day = record.submittedAt.slice(0, 10);
  const stamp = record.submittedAt.replace(/[:.]/g, '-');
  const id = record.id.replace(/[^A-Za-z0-9-]/g, '');
  return `leads/${day}/${stamp}-${record.formType}-${id}.json`;
}

export function storeIdFromToken(token: string): string {
  const parts = token.split('_');
  return (parts[3] ?? '').replace(/^store_/, '').toLowerCase();
}

export type LeadStoreOutcome = 'stored' | 'skipped' | 'failed';

export interface LeadStoreContext {
  route: string;
  requestId: string;
}

let warnedMissingToken = false;

export function resetLeadStoreWarning(): void {
  warnedMissingToken = false;
}

export async function storeLead(
  record: LeadRecord,
  context: LeadStoreContext,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<LeadStoreOutcome> {
  const log = { route: context.route, requestId: context.requestId };
  try {
    const token = typeof env[LEADS_TOKEN_ENV] === 'string' ? env[LEADS_TOKEN_ENV]!.trim() : '';
    if (!token) {
      if (!warnedMissingToken) {
        warnedMissingToken = true;
        writeFormLog('info', { ...log, event: 'error', outcome: 'lead_store_not_configured' });
      }
      return 'skipped';
    }
    const storeId = storeIdFromToken(token);
    if (!storeId || storeId === PUBLIC_LISTING_STORE_ID) {
      writeFormLog('error', { ...log, event: 'error', outcome: 'lead_store_refused_public_store' });
      return 'failed';
    }

    const pathname = leadPathname(record);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LEAD_STORE_TIMEOUT_MS);
    let status = 0;
    try {
      const res = await fetchImpl(`${BLOB_API_URL}?${new URLSearchParams({ pathname }).toString()}`, {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${token}`,
          'x-api-version': BLOB_API_VERSION,
          'x-vercel-blob-store-id': storeId,
          'x-vercel-blob-access': 'private',
          'x-content-type': 'application/json',
          'x-add-random-suffix': '0',
          'x-allow-overwrite': '0',
        },
        body: serializeLeadRecord(record),
        signal: controller.signal,
      });
      status = res.status;
      if (res.ok) {
        const saved = (await res.json().catch(() => null)) as { url?: unknown } | null;
        const url = saved && typeof saved.url === 'string' ? saved.url : '';
        if (url.includes('.public.blob.vercel-storage.com')) {
          writeFormLog('error', { ...log, event: 'error', outcome: 'lead_store_saved_public', vendorStatus: status });
          return 'failed';
        }
        return 'stored';
      }
    } finally {
      clearTimeout(timer);
    }
    writeFormLog('error', { ...log, event: 'error', outcome: 'lead_store_failed', vendorStatus: status });
    return 'failed';
  } catch {
    writeFormLog('error', { ...log, event: 'error', outcome: 'lead_store_failed', vendorStatus: 0 });
    return 'failed';
  }
}

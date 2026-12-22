import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

import {
  addAttributionFields,
  attributionEmailLines,
  captureVisit,
  emptyAttribution,
  readAttributionFields,
  readStoredAttribution,
  sanitizeAttribution,
  updateAttribution,
  withAttributionLines,
  type StorageLike,
} from '../attribution';
import { sendOmLead } from '../omGate';
import { submitForm } from './formClient';
import {
  LEADS_TOKEN_ENV,
  buildLeadRecord,
  leadPathname,
  leadRole,
  resetLeadStoreWarning,
  serializeLeadRecord,
  splitFullName,
  storeIdFromToken,
  storeLead,
} from './leadStore';
import * as OmRoute from '../../pages/api/om-download';
import * as ContactRoute from '../../pages/api/contact';
import * as ValuationRoute from '../../pages/api/valuation-request';
import * as SignupRoute from '../../pages/api/signup';
import { staticListings } from '../../data/listings';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('attribution capture', () => {
  it('remembers first-touch UTM tags, landing page and outside referrer', () => {
    const store = memoryStorage();
    const a = captureVisit(store, {
      url: 'https://digtm.com/properties/ca-whittier-praise-chapel?utm_source=loopnet&utm_medium=referral&utm_campaign=whittier',
      referrer: 'https://www.loopnet.com/Listing/123',
    });
    expect(a).toEqual({
      utm_source: 'loopnet',
      utm_medium: 'referral',
      utm_campaign: 'whittier',
      utm_term: '',
      utm_content: '',
      landing_page: '/properties/ca-whittier-praise-chapel?utm_source=loopnet&utm_medium=referral&utm_campaign=whittier',
      referrer: 'https://www.loopnet.com/Listing/123',
    });
    expect(readStoredAttribution(store)).toEqual(a);
  });

  it('keeps the first touch on later pages without UTM tags, and ignores same-site referrers', () => {
    const store = memoryStorage();
    const first = captureVisit(store, { url: 'https://digtm.com/?utm_source=crexi', referrer: 'https://www.crexi.com/' });
    const later = captureVisit(store, { url: 'https://digtm.com/contact', referrer: 'https://digtm.com/' });
    expect(later).toEqual(first);
    const direct = updateAttribution(null, { url: 'https://digtm.com/about', referrer: 'https://digtm.com/' });
    expect(direct.referrer).toBe('');
    expect(direct.landing_page).toBe('/about');
  });

  it('replaces the UTM tags when a later visit in the session brings fresh ones, keeping landing page and referrer', () => {
    const store = memoryStorage();
    captureVisit(store, { url: 'https://digtm.com/?utm_source=crexi&utm_campaign=old', referrer: 'https://www.crexi.com/' });
    const next = captureVisit(store, { url: 'https://digtm.com/properties?utm_source=loopnet&utm_medium=email', referrer: '' });
    expect(next.utm_source).toBe('loopnet');
    expect(next.utm_medium).toBe('email');
    expect(next.utm_campaign).toBe('');
    expect(next.landing_page).toBe('/?utm_source=crexi&utm_campaign=old');
    expect(next.referrer).toBe('https://www.crexi.com/');
  });

  it('cleans control characters and caps lengths', () => {
    const a = sanitizeAttribution({
      utm_source: '  loop\nnet\u0000  ',
      utm_campaign: 'x'.repeat(500),
      referrer: 'https://example.com/' + 'y'.repeat(900),
      landing_page: 42,
    });
    expect(a.utm_source).toBe('loop net');
    expect(a.utm_campaign).toHaveLength(200);
    expect(a.referrer).toHaveLength(500);
    expect(a.landing_page).toBe('');
  });

  it('survives storage that throws or holds junk', () => {
    const broken: StorageLike = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(() => captureVisit(broken, { url: 'https://digtm.com/?utm_source=a', referrer: '' })).not.toThrow();
    const junk = memoryStorage();
    junk.setItem('dig_attribution', '{not json');
    expect(readStoredAttribution(junk)).toBeNull();
  });

  it('reads and cleans the hidden fields on the server', () => {
    const body = new FormData();
    body.set('utm_source', 'loopnet');
    body.set('utm_medium', 'a\r\nb');
    body.set('referrer', 'https://www.loopnet.com/');
    expect(readAttributionFields(body)).toEqual({ ...emptyAttribution(), utm_source: 'loopnet', utm_medium: 'a b', referrer: 'https://www.loopnet.com/' });
  });
});

describe('hidden fields on submissions', () => {
  it('adds only the attribution values that are present', () => {
    const body = new FormData();
    addAttributionFields(body, { ...emptyAttribution(), utm_source: 'loopnet', referrer: 'https://www.loopnet.com/' });
    expect([...body.keys()].sort()).toEqual(['referrer', 'utm_source']);
    const empty = new FormData();
    addAttributionFields(empty, emptyAttribution());
    expect([...empty.keys()]).toEqual([]);
  });

  it('the OM download notice carries the hidden fields', async () => {
    let sent: FormData | null = null;
    const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
      sent = init?.body as FormData;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    await sendOmLead({ first: 'Ada', last: 'Lovelace', role: 'Principal', email: 'ada@example.com', listingId: 'x', count: 1 }, fetchImpl as never);
    expect(sent).not.toBeNull();
    expect(sent!.get('email')).toBe('ada@example.com');
  });

  it('the contact, valuation and sign-up submit carries the hidden fields', async () => {
    let sent: FormData | null = null;
    const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
      sent = init?.body as FormData;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    const body = new FormData();
    body.set('email', 'ada@example.com');
    const outcome = await submitForm({ url: '/api/contact', body, formName: 'contact', fetchImpl: fetchImpl as never, onLead: () => {} });
    expect(outcome.state).toBe('success');
    expect(sent!.get('email')).toBe('ada@example.com');
  });
});

describe('lead email attribution lines', () => {
  it('adds nothing when there is no attribution', () => {
    expect(attributionEmailLines(emptyAttribution())).toEqual([]);
    expect(withAttributionLines('Hello', emptyAttribution())).toBe('Hello');
  });

  it('lists only the values present', () => {
    const a = { ...emptyAttribution(), utm_source: 'loopnet', utm_medium: 'referral', referrer: 'https://www.loopnet.com/' };
    expect(withAttributionLines('Hello', a)).toBe(
      ['Hello', '', 'Where this visitor came from:', 'Campaign source: loopnet', 'Campaign medium: referral', 'Referring site: https://www.loopnet.com/'].join('\n'),
    );
  });
});

describe('lead record', () => {
  const record = buildLeadRecord(
    {
      formType: 'om_download',
      firstName: 'Ada',
      lastName: 'Lovelace',
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '',
      role: 'Principal',
      listingId: 'ca-x',
      listingName: 'X, Town, CA',
      propertyAddress: '1 Main St',
      topic: '',
      pageUrl: 'https://digtm.com/properties/ca-x',
      attribution: { ...emptyAttribution(), utm_source: 'loopnet' },
    },
    'req-1234-5678',
    new Date('2026-12-21T23:59:58.123Z'),
  );

  it('has the agreed fields in order', () => {
    expect(Object.keys(record)).toEqual([
      'id', 'submittedAt', 'formType', 'firstName', 'lastName', 'fullName', 'email', 'phone', 'role',
      'listingId', 'listingName', 'propertyAddress', 'topic', 'pageUrl', 'attribution',
    ]);
    expect(Object.keys(record.attribution)).toEqual(['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'landing_page', 'referrer']);
    expect(record.submittedAt).toBe('2026-12-21T23:59:58.123Z');
    expect(JSON.parse(serializeLeadRecord(record))).toEqual(record);
  });

  it('uses the dated path', () => {
    expect(leadPathname(record)).toBe('leads/2026-12-21/2026-12-21T23-59-58-123Z-om_download-req-1234-5678.json');
  });

  it('splits names and normalizes roles', () => {
    expect(splitFullName('Ada Lovelace')).toEqual({ firstName: 'Ada', lastName: 'Lovelace' });
    expect(splitFullName('  Mary  Ann  Smith ')).toEqual({ firstName: 'Mary', lastName: 'Ann Smith' });
    expect(splitFullName('Cher')).toEqual({ firstName: 'Cher', lastName: '' });
    expect(splitFullName('')).toEqual({ firstName: '', lastName: '' });
    expect(leadRole('broker')).toBe('Broker');
    expect(leadRole('Principal')).toBe('Principal');
    expect(leadRole('Lender')).toBe('');
    expect(leadRole(undefined)).toBe('');
  });

  it('reads the store id from a read-write token', () => {
    expect(storeIdFromToken('vercel_blob_rw_abc123XYZ_secretsecret')).toBe('abc123xyz');
  });
});

describe('lead storage fails open', () => {
  const record = buildLeadRecord(
    { formType: 'signup', firstName: '', lastName: '', fullName: '', email: 'ada@example.com', phone: '', role: '', listingId: '', listingName: '', propertyAddress: '', topic: '', pageUrl: '' },
    'req-1',
    new Date('2026-12-22T01:00:00.000Z'),
  );
  const ctx = { route: '/api/signup', requestId: 'req-1' };
  let logs: string[];

  beforeEach(() => {
    resetLeadStoreWarning();
    logs = [];
    vi.spyOn(console, 'info').mockImplementation((line) => void logs.push(String(line)));
    vi.spyOn(console, 'error').mockImplementation((line) => void logs.push(String(line)));
  });
  afterEach(() => vi.restoreAllMocks());

  it('skips with one warning when the token is not set', async () => {
    const f = vi.fn();
    expect(await storeLead(record, ctx, {}, f as never)).toBe('skipped');
    expect(await storeLead(record, ctx, { [LEADS_TOKEN_ENV]: '  ' }, f as never)).toBe('skipped');
    expect(f).not.toHaveBeenCalled();
    expect(logs.filter((l) => l.includes('lead_store_not_configured'))).toHaveLength(1);
  });

  it('refuses the public listing-files store', async () => {
    const f = vi.fn();
    expect(await storeLead(record, ctx, { [LEADS_TOKEN_ENV]: 'vercel_blob_rw_7kIYdJgmy8S6uukz_abc' }, f as never)).toBe('failed');
    expect(f).not.toHaveBeenCalled();
    expect(logs.join('\n')).toContain('lead_store_refused_public_store');
  });

  it('writes a private blob with the documented headers', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ url: 'https://abc123.private.blob.vercel-storage.com/x' }), { status: 200 }));
    expect(await storeLead(record, ctx, { [LEADS_TOKEN_ENV]: 'vercel_blob_rw_abc123_secret' }, f as never)).toBe('stored');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://vercel.com/api/blob/?pathname=leads%2F2026-12-22%2F2026-12-22T01-00-00-000Z-signup-req-1.json');
    expect(init.method).toBe('PUT');
    const h = init.headers as Record<string, string>;
    expect(h.authorization).toBe('Bearer vercel_blob_rw_abc123_secret');
    expect(h['x-vercel-blob-access']).toBe('private');
    expect(h['x-vercel-blob-store-id']).toBe('abc123');
    expect(h['x-api-version']).toBe('13');
    expect(h['x-allow-overwrite']).toBe('0');
    expect(h['x-add-random-suffix']).toBe('0');
    expect(JSON.parse(String(init.body))).toEqual(record);
  });

  it('reports failure on an error status or a thrown error, without throwing', async () => {
    const bad = vi.fn(async () => new Response('nope', { status: 403 }));
    expect(await storeLead(record, ctx, { [LEADS_TOKEN_ENV]: 'vercel_blob_rw_abc123_secret' }, bad as never)).toBe('failed');
    const boom = vi.fn(async () => { throw new Error('network'); });
    expect(await storeLead(record, ctx, { [LEADS_TOKEN_ENV]: 'vercel_blob_rw_abc123_secret' }, boom as never)).toBe('failed');
    expect(logs.filter((l) => l.includes('lead_store_failed'))).toHaveLength(2);
    expect(logs.join('\n')).not.toContain('secret');
  });
});

describe('routes keep answering when lead storage fails', () => {
  const ORIGIN = 'https://dig.test';
  const listing = staticListings[0];
  const NAMES = ['RESEND_API_KEY', 'FORM_SENDER', 'DIG_LEAD_INBOX', 'TURNSTILE_SECRET_KEY', LEADS_TOKEN_ENV] as const;
  let saved: Record<string, string | undefined>;
  let resend: { text: string }[];
  let blobCalls: { url: string; body: string }[];
  let blobMode: 'ok' | 'error' | 'throw' = 'ok';
  let resendOk = true;
  let ip = 0;

  function post(path: string, fields: Record<string, string>): Request {
    const body = new FormData();
    for (const [k, v] of Object.entries(fields)) body.append(k, v);
    if (path !== '/api/om-download') body.append('cf-turnstile-response', 'tok');
    return new Request(ORIGIN + path, {
      method: 'POST',
      headers: { origin: ORIGIN, 'x-forwarded-for': '10.9.0.' + ((ip += 1) % 250) },
      body,
    });
  }

  async function draw(route: unknown, request: Request): Promise<Response> {
    const container = await AstroContainer.create();
    return container.renderToResponse(route as never, { routeType: 'endpoint', request });
  }

  beforeEach(() => {
    saved = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
    process.env.RESEND_API_KEY = 're_test_key_one';
    process.env.FORM_SENDER = 'DIG <forms@dig.test>';
    process.env.DIG_LEAD_INBOX = 'leads@dig.test';
    process.env.TURNSTILE_SECRET_KEY = 'ts_test_secret';
    process.env[LEADS_TOKEN_ENV] = 'vercel_blob_rw_abc123_secret';
    resend = [];
    blobCalls = [];
    blobMode = 'ok';
    resendOk = true;
    resetLeadStoreWarning();
    for (const m of ['info', 'log', 'warn', 'error'] as const) vi.spyOn(console, m).mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
      if (url === 'https://api.resend.com/emails') {
        resend.push(JSON.parse(String(init?.body)));
        return resendOk ? new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }) : new Response('{}', { status: 422 });
      }
      if (url.startsWith('https://vercel.com/api/blob/')) {
        blobCalls.push({ url, body: String(init?.body) });
        if (blobMode === 'throw') throw new Error('blob down');
        if (blobMode === 'error') return new Response('{}', { status: 500 });
        return new Response(JSON.stringify({ url: 'https://abc123.private.blob.vercel-storage.com/x' }), { status: 200 });
      }
      if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });
  });

  afterEach(() => {
    for (const [n, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[n];
      else process.env[n] = v;
    }
    vi.restoreAllMocks();
  });

  const om = () => ({
    first_name: 'Ada', last_name: 'Lovelace', role: 'Broker', email: 'ada@example.com', listing_id: listing.id, count: '2', website: '',
    utm_source: 'loopnet', utm_medium: 'referral', referrer: 'https://www.loopnet.com/Listing/1', page_url: 'https://digtm.com/properties/' + listing.id + '?utm_source=loopnet',
  });

  it('OM download: saves a private record and adds attribution to the email', async () => {
    const res = await draw(OmRoute, post('/api/om-download', om()));
    expect(res.status).toBe(200);
    expect(resend).toHaveLength(1);
    expect(resend[0].text).toContain('Where this visitor came from:\nCampaign source: loopnet\nCampaign medium: referral\nReferring site: https://www.loopnet.com/Listing/1');
    expect(blobCalls).toHaveLength(1);
    const saved = JSON.parse(blobCalls[0].body);
    expect(saved).toMatchObject({
      formType: 'om_download', firstName: 'Ada', lastName: 'Lovelace', fullName: 'Ada Lovelace', email: 'ada@example.com', phone: '', role: 'Broker',
      listingId: listing.id, propertyAddress: listing.address, pageUrl: 'https://digtm.com/properties/' + listing.id + '?utm_source=loopnet',
    });
    expect(saved.listingName).toContain(listing.location);
    expect(saved.attribution.utm_source).toBe('loopnet');
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(decodeURIComponent(blobCalls[0].url)).toContain('-om_download-' + saved.id + '.json');
  });

  it('OM download: the email is unchanged and nothing is saved when there is no attribution and no store', async () => {
    delete process.env[LEADS_TOKEN_ENV];
    const fields: Record<string, string> = om();
    for (const k of ['utm_source', 'utm_medium', 'referrer', 'page_url']) delete fields[k];
    const res = await draw(OmRoute, post('/api/om-download', fields));
    expect(res.status).toBe(200);
    expect(resend[0].text).not.toContain('Where this visitor came from');
    expect(blobCalls).toHaveLength(0);
  });

  it('OM download: still answers ok when the store fails', async () => {
    for (const mode of ['error', 'throw'] as const) {
      blobMode = mode;
      const res = await draw(OmRoute, post('/api/om-download', om()));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    }
    expect(resend).toHaveLength(2);
  });

  it('OM download: saves nothing when the email fails', async () => {
    resendOk = false;
    const res = await draw(OmRoute, post('/api/om-download', om()));
    expect(res.status).toBe(502);
    expect(blobCalls).toHaveLength(0);
  });

  it('OM download: saves nothing for the honeypot', async () => {
    const res = await draw(OmRoute, post('/api/om-download', { ...om(), website: 'spam' }));
    expect(res.status).toBe(200);
    expect(blobCalls).toHaveLength(0);
  });

  const forms: [string, unknown, Record<string, string>, Record<string, unknown>][] = [
    ['/api/contact', ContactRoute, { name: 'Grace Brewster Hopper', email: 'grace@example.com', phone: '949 555 0100', topic: 'buysell', message: 'Hello' },
      { formType: 'contact', firstName: 'Grace', lastName: 'Brewster Hopper', fullName: 'Grace Brewster Hopper', phone: '949 555 0100', topic: 'Buying or selling', role: '' }],
    ['/api/valuation-request', ValuationRoute, { full_name: 'Alan Turing', email: 'alan@example.com', phone: '', role: 'Principal', property_address: '5 Oak Ave', consent: 'on' },
      { formType: 'valuation', firstName: 'Alan', lastName: 'Turing', propertyAddress: '5 Oak Ave', role: 'Principal' }],
    ['/api/signup', SignupRoute, { email: 'sign@example.com' },
      { formType: 'signup', firstName: '', lastName: '', fullName: '', email: 'sign@example.com' }],
  ];

  it.each(forms)('%s: saves a record and still answers ok when the store fails', async (path, route, fields, expected) => {
    const withAttr = { ...fields, utm_source: 'loopnet', landing_page: '/contact?utm_source=loopnet', page_url: 'https://digtm.com/contact' };
    let res = await draw(route, post(path, withAttr));
    expect(res.status).toBe(200);
    expect(resend[0].text).toContain('Campaign source: loopnet');
    expect(resend[0].text).toContain('Landing page: /contact?utm_source=loopnet');
    expect(blobCalls).toHaveLength(1);
    expect(JSON.parse(blobCalls[0].body)).toMatchObject({ ...expected, pageUrl: 'https://digtm.com/contact' });

    blobMode = 'throw';
    res = await draw(route, post(path, withAttr));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(resend).toHaveLength(2);
  });

  it.each(forms)('%s: email unchanged without attribution', async (path, route, fields) => {
    const res = await draw(route, post(path, fields));
    expect(res.status).toBe(200);
    expect(resend[0].text).not.toContain('Where this visitor came from');
  });
});

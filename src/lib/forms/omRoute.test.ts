import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import * as OmRoute from '../../pages/api/om-download';
import { staticListings } from '../../data/listings';
import { splitListingTitle } from '../../lib/listingTitle';

const ORIGIN = 'https://dig.test';
const listing = staticListings[0];
const NAMES = ['RESEND_API_KEY', 'FORM_SENDER', 'DIG_LEAD_INBOX', 'TURNSTILE_SECRET_KEY'] as const;
let saved: Record<string, string | undefined>;
let resend: { subject: string; text: string; reply_to: string; to: string[] }[];
let ip = 0;

function post(fields: Record<string, string>, opts: { origin?: string | null; ipAddress?: string } = {}): Request {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.append(k, v);
  const headers: Record<string, string> = { 'x-forwarded-for': opts.ipAddress ?? `10.0.0.${(ip += 1)}` };
  const origin = opts.origin === undefined ? ORIGIN : opts.origin;
  if (origin !== null) headers.origin = origin;
  return new Request(`${ORIGIN}/api/om-download`, { method: 'POST', headers, body });
}

async function draw(request: Request): Promise<Response> {
  const container = await AstroContainer.create();
  return container.renderToResponse(OmRoute as never, { routeType: 'endpoint', request });
}

const good = () => ({ first_name: 'Ada', last_name: 'Lovelace', role: 'Principal', email: 'ada@example.com', listing_id: listing.id, count: '1', website: '' });

beforeEach(() => {
  saved = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
  process.env.RESEND_API_KEY = 're_test_key_one';
  process.env.FORM_SENDER = 'DIG <forms@dig.test>';
  process.env.DIG_LEAD_INBOX = 'leads@dig.test';
  delete process.env.TURNSTILE_SECRET_KEY;
  resend = [];
  for (const m of ['info', 'log', 'warn', 'error'] as const) vi.spyOn(console, m).mockImplementation(() => {});
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
    if (url === 'https://api.resend.com/emails') {
      resend.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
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

describe('POST /api/om-download', () => {
  it('sends one lead email and answers ok, without needing a Turnstile key', async () => {
    const res = await draw(post(good()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(resend).toHaveLength(1);
    expect(resend[0].subject).toBe(`OM download: Ada Lovelace (Principal), ada@example.com, ${splitListingTitle(listing.title).head}, ${listing.location}`);
    expect(resend[0].text).toContain('Downloads of this OM from this device: 1 (1st download)');
    expect(resend[0].to).toEqual(['leads@dig.test']);
    expect(resend[0].reply_to).toBe('ada@example.com');
    expect(resend[0].text).toContain('Name: Ada Lovelace');
    expect(resend[0].text).toContain('Email: ada@example.com');
    expect(resend[0].text).toContain('Role: Principal');
    expect(resend[0].text).toContain(`/properties/${listing.id}`);
  });

  it('refuses a bad email, an unknown listing, and a wrong origin without sending', async () => {
    expect((await draw(post({ ...good(), email: 'nope' }))).status).toBe(400);
    expect((await draw(post({ ...good(), listing_id: 'no-such-listing' }))).status).toBe(400);
    expect((await draw(post(good(), { origin: 'https://evil.test' }))).status).toBe(403);
    expect((await draw(post(good(), { origin: null }))).status).toBe(403);
    expect(resend).toHaveLength(0);
  });

  it('quietly drops a filled honeypot', async () => {
    const res = await draw(post({ ...good(), website: 'http://spam.test' }));
    expect(res.status).toBe(200);
    expect(resend).toHaveLength(0);
  });

  it('answers 503 and sends nothing when the email settings are missing', async () => {
    delete process.env.RESEND_API_KEY;
    const res = await draw(post(good()));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, error: 'not_configured' });
    expect(resend).toHaveLength(0);
  });

  it('answers 502 when the email service fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}', { status: 500 }));
    const res = await draw(post(good()));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: 'send_failed' });
  });

  it('slows down one visitor who keeps posting', async () => {
    const ipAddress = '203.0.113.9';
    let last = 0;
    for (let i = 0; i < 31; i += 1) last = (await draw(post(good(), { ipAddress }))).status;
    expect(last).toBe(429);
    expect(resend).toHaveLength(30);
  });

  it('rejects other methods', async () => {
    const container = await AstroContainer.create();
    const res = await container.renderToResponse(OmRoute as never, {
      routeType: 'endpoint',
      request: new Request(`${ORIGIN}/api/om-download`, { method: 'GET' }),
    });
    expect(res.status).toBe(405);
  });

  it('sends a notice on a repeat download and names the count', async () => {
    await draw(post({ ...good(), count: '3' }));
    expect(resend).toHaveLength(1);
    expect(resend[0].text).toContain('Downloads of this OM from this device: 3 (3rd download)');
  });

  it('refuses a missing or bad count without sending', async () => {
    const { count, ...noCount } = good();
    expect((await draw(post(noCount))).status).toBe(400);
    expect((await draw(post({ ...good(), count: '0' }))).status).toBe(400);
    expect((await draw(post({ ...good(), count: 'lots' }))).status).toBe(400);
    expect(resend).toHaveLength(0);
  });

  it('refuses a missing or unknown role without sending', async () => {
    const { role, ...noRole } = good();
    expect((await draw(post(noRole))).status).toBe(400);
    expect((await draw(post({ ...good(), role: 'Agent' }))).status).toBe(400);
    expect(resend).toHaveLength(0);
  });

  it('refuses a missing first or last name, or one over 50 characters, without sending', async () => {
    const { first_name, last_name, ...noNames } = good();
    expect((await draw(post(noNames))).status).toBe(400);
    expect((await draw(post({ ...good(), first_name: '  ' }))).status).toBe(400);
    expect((await draw(post({ ...good(), last_name: '' }))).status).toBe(400);
    expect((await draw(post({ ...good(), last_name: 'a'.repeat(51) }))).status).toBe(400);
    expect(resend).toHaveLength(0);
  });

  it('accepts a one-word first name and keeps First Last in the subject', async () => {
    await draw(post({ ...good(), first_name: 'Ada', last_name: 'King Lovelace' }));
    expect(resend[0].subject.startsWith('OM download: Ada King Lovelace (Principal), ada@example.com, ')).toBe(true);
    expect(resend[0].text).toContain('Name: Ada King Lovelace');
  });

  it('never writes the visitor email into the logs', async () => {
    const logged: string[] = [];
    for (const m of ['info', 'error'] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logged.push(a.join(' ')));
    await draw(post(good()));
    expect(logged.join('\n')).not.toContain('ada@example.com');
  });
});

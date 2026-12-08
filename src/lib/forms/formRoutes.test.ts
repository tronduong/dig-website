import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

import { CONTACT_FORM, SIGNUP_FORM, VALUATION_FORM, capOf } from './formDefs';
import * as ContactRoute from '../../pages/api/contact';
import * as ValuationRoute from '../../pages/api/valuation-request';
import * as SignupRoute from '../../pages/api/signup';

const ORIGIN = 'https://dig.test';

interface RouteCase {
  name: string;
  path: string;
  route: object;
  good: Record<string, string>;
  subject: string;
}

const ROUTES: RouteCase[] = [
  {
    name: 'contact',
    path: '/api/contact',
    route: ContactRoute,
    good: { name: 'Ada Lovelace', email: 'ada@example.com', message: 'I would like to talk about a sale.' },
    subject: 'DIG website: enquiry from Ada Lovelace',
  },
  {
    name: 'valuation',
    path: '/api/valuation-request',
    route: ValuationRoute,
    good: { full_name: 'Ada Lovelace', email: 'ada@example.com', property_address: '1 Main St, Irvine, CA', consent: 'on' },
    subject: 'DIG website: valuation request for 1 Main St, Irvine, CA',
  },
  {
    name: 'signup',
    path: '/api/signup',
    route: SignupRoute,
    good: { email: 'ada@example.com' },
    subject: 'DIG website: new-listings sign-up',
  },
];


type ResendMode = 'ok' | 'error' | 'no_id' | 'hang';
type VerifyMode = 'pass' | 'refuse' | 'down' | 'not_a_verdict' | 'hang';

interface ResendCall {
  authorization: string | null;
  idempotencyKey: string | null;
  body: Record<string, any>;
}
const calls = { resend: [] as ResendCall[], verify: [] as { secret: string; response: string }[], other: [] as string[] };

function hangUntilAborted(init: RequestInit | undefined): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  });
}

function vendors(modes: { resend?: ResendMode; verify?: VerifyMode } = {}) {
  const resend = modes.resend ?? 'ok';
  const verify = modes.verify ?? 'pass';
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

    if (url === 'https://api.resend.com/emails') {
      const headers = new Headers(init?.headers);
      calls.resend.push({
        authorization: headers.get('authorization'),
        idempotencyKey: headers.get('idempotency-key'),
        body: JSON.parse(String(init?.body)),
      });
      if (resend === 'hang') return hangUntilAborted(init);
      if (resend === 'error') return json({ name: 'validation_error', message: 'ada@example.com is not allowed' }, 422);
      if (resend === 'no_id') return json({});
      return json({ id: 'msg_test_123' });
    }
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      const form = new URLSearchParams(String(init?.body));
      calls.verify.push({ secret: form.get('secret') ?? '', response: form.get('response') ?? '' });
      if (verify === 'hang') return hangUntilAborted(init);
      if (verify === 'down') return json({}, 503);
      if (verify === 'not_a_verdict') return json({ hello: 'there' });
      return json({ success: verify === 'pass' });
    }
    calls.other.push(url);
    return json({}, 404);
  });
}


const SETTING_NAMES = ['RESEND_API_KEY', 'FORM_SENDER', 'DIG_LEAD_INBOX', 'TURNSTILE_SECRET_KEY'] as const;
let saved: Record<string, string | undefined>;
let logged: string[];

beforeEach(() => {
  saved = Object.fromEntries(SETTING_NAMES.map((name) => [name, process.env[name]]));
  process.env.RESEND_API_KEY = 're_test_key_one';
  process.env.FORM_SENDER = 'DIG <forms@dig.test>';
  process.env.DIG_LEAD_INBOX = 'leads@dig.test';
  process.env.TURNSTILE_SECRET_KEY = 'ts_test_secret';
  calls.resend = [];
  calls.verify = [];
  calls.other = [];
  logged = [];
  for (const method of ['info', 'log', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
    });
  }
  vendors();
});

afterEach(() => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});


function formData(fields: Record<string, string>, token: string | null = 'good-token'): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  if (token !== null) data.append('cf-turnstile-response', token);
  return data;
}

function postRequest(path: string, body: FormData, origin: string | null = ORIGIN): Request {
  const headers: Record<string, string> = {};
  if (origin !== null) headers.origin = origin;
  return new Request(`${ORIGIN}${path}`, { method: 'POST', headers, body });
}

async function draw(route: object, request: Request): Promise<Response> {
  const container = await AstroContainer.create();
  return container.renderToResponse(route as never, { routeType: 'endpoint', request });
}

async function answerOf(res: Response): Promise<{ ok: boolean; error?: string }> {
  return (await res.json()) as { ok: boolean; error?: string };
}

async function finishWithTimers<T>(pending: Promise<T>): Promise<T> {
  let done = false;
  void pending.then(
    () => (done = true),
    () => (done = true),
  );
  for (let i = 0; i < 60 && !done; i += 1) {
    await vi.advanceTimersByTimeAsync(500);
    await new Promise((resolve) => setImmediate(resolve));
  }
  return pending;
}

const sentOnce = () => expect(calls.resend).toHaveLength(1);
const sentNothing = () => expect(calls.resend).toHaveLength(0);


describe.each(ROUTES)('$name route: it answers ok only when Resend returned an id', (rc) => {
  it('an id: 200 { ok: true }, one send', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    expect(res.status).toBe(200);
    expect(await answerOf(res)).toEqual({ ok: true });
    sentOnce();
    expect(calls.resend[0].body.subject).toBe(rc.subject);
  });

  it('a vendor error: 502 send_failed, and never an ok', async () => {
    vendors({ resend: 'error' });
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    expect(res.status).toBe(502);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'send_failed' });
  });

  it('a 200 with no id: 502, never an ok', async () => {
    vendors({ resend: 'no_id' });
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    expect(res.status).toBe(502);
    expect((await answerOf(res)).ok).toBe(false);
  });

  it('no answer within the timeout: 502', async () => {
    vendors({ resend: 'hang' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const res = await finishWithTimers(draw(rc.route, postRequest(rc.path, formData(rc.good))));
    expect(res.status).toBe(502);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'send_failed' });
  });

  it.each(SETTING_NAMES)('%s unset: 503 not_configured, and neither Resend nor Cloudflare is called', async (name) => {
    delete process.env[name];
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    expect(res.status).toBe(503);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'not_configured' });
    sentNothing();
    expect(calls.verify).toHaveLength(0);
  });

  it('a setting changed after the module loaded is the one used (settings are read per request)', async () => {
    await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    process.env.RESEND_API_KEY = 're_test_key_two';
    process.env.DIG_LEAD_INBOX = 'other@dig.test';
    await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    expect(calls.resend.map((call) => call.authorization)).toEqual(['Bearer re_test_key_one', 'Bearer re_test_key_two']);
    expect(calls.resend.map((call) => call.body.to)).toEqual([['leads@dig.test'], ['other@dig.test']]);
  });

  it('a route that is not POST answers 405', async () => {
    const res = await draw(rc.route, new Request(`${ORIGIN}${rc.path}`, { method: 'GET' }));
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('POST');
    sentNothing();
  });
});


describe('no personal data in the logs', () => {
  const MARK = 'zq7k';
  const marked: Record<string, Record<string, string>> = {
    contact: {
      name: `${MARK}-Name`,
      email: `${MARK}-person@example.com`,
      phone: `${MARK}-555-0100`,
      topic: 'other',
      message: `${MARK} message text`,
    },
    valuation: {
      full_name: `${MARK}-Name`,
      email: `${MARK}-person@example.com`,
      phone: `${MARK}-555-0100`,
      property_address: `${MARK} 1 Main St`,
      risk_notes: `${MARK} risk notes`,
      capex_24m: `${MARK} capex`,
      consent: 'on',
    },
    signup: { email: `${MARK}-person@example.com` },
  };

  function withFile(rc: RouteCase): FormData {
    const data = formData(marked[rc.name]);
    if (rc.name === 'valuation') data.append('supporting_files', new File(['rent roll'], `${MARK}-rent-roll.pdf`, { type: 'application/pdf' }));
    return data;
  }

  describe.each(ROUTES)('$name route', (rc) => {
    const everything = () => logged.join('\n').toLowerCase();

    it('on a send: start and end lines, no marker', async () => {
      const res = await draw(rc.route, postRequest(rc.path, withFile(rc)));
      expect(res.status).toBe(200);
      expect(logged.length).toBeGreaterThanOrEqual(2);
      expect(everything()).not.toContain(MARK);
      expect(everything()).toContain('"event":"start"');
      expect(everything()).toContain('"event":"end"');
    });

    it('on a vendor error (whose message echoes the address): no marker', async () => {
      vendors({ resend: 'error' });
      await draw(rc.route, postRequest(rc.path, withFile(rc)));
      expect(everything()).toContain('"vendorstatus":422');
      expect(everything()).not.toContain(MARK);
      expect(everything()).not.toContain('not allowed');
    });

    it('on a refused bot token, a bad origin, a missing setting and a bad post: no marker', async () => {
      vendors({ verify: 'refuse' });
      await draw(rc.route, postRequest(rc.path, withFile(rc)));
      vendors();
      await draw(rc.route, postRequest(rc.path, withFile(rc), 'https://elsewhere.test'));
      await draw(rc.route, postRequest(rc.path, formData({ ...marked[rc.name], email: `${MARK}@nodot` })));
      delete process.env.RESEND_API_KEY;
      await draw(rc.route, postRequest(rc.path, withFile(rc)));
      expect(everything()).not.toContain(MARK);
    });
  });
});


describe('what reaches DIG is answerable', () => {
  describe.each(ROUTES)('$name route', (rc) => {
    it('is from the sender setting, to the inbox setting, Reply-To the person, plain text, no cc or bcc', async () => {
      await draw(rc.route, postRequest(rc.path, formData(rc.good)));
      sentOnce();
      const body = calls.resend[0].body;
      expect(body.from).toBe('DIG <forms@dig.test>');
      expect(body.to).toEqual(['leads@dig.test']);
      expect(body.reply_to).toBe('ada@example.com');
      expect(body.subject).toBe(rc.subject);
      expect(Object.keys(body)).not.toEqual(expect.arrayContaining(['html']));
      for (const forbidden of ['cc', 'bcc', 'html']) expect(body).not.toHaveProperty(forbidden);
      expect(body.to).not.toContain('ada@example.com');
      expect(body.text.split('\n')[0]).toMatch(/^Reply to this email to answer .+ directly\.$/);
      expect(body.text).toMatch(/\nSent from dig\.test\/api\/[a-z-]+ at .+ Pacific$/);
    });

    it('splits the inbox setting on commas into several addresses', async () => {
      process.env.DIG_LEAD_INBOX = 'a@dig.test, b@dig.test ,c@dig.test';
      await draw(rc.route, postRequest(rc.path, formData(rc.good)));
      expect(calls.resend[0].body.to).toEqual(['a@dig.test', 'b@dig.test', 'c@dig.test']);
    });
  });

  it('a name holding a line break and a Bcc header makes a one-line subject and no bcc', async () => {
    const evil = 'Ada\r\nBcc: someone@example.com';
    const res = await draw(ContactRoute, postRequest('/api/contact', formData({ ...ROUTES[0].good, name: evil })));
    expect(res.status).toBe(200);
    const body = calls.resend[0].body;
    expect(body.subject).not.toMatch(/[\r\n]/);
    expect(body.subject.startsWith('DIG website: enquiry from Ada')).toBe(true);
    expect(body.reply_to).toBe('ada@example.com');
    expect(body).not.toHaveProperty('bcc');
    expect(body.text).not.toMatch(/^Bcc:/m);
  });

  it('the contact email carries each filled field with its label, the topic as the page shows it, and leaves empty ones out', async () => {
    const data = formData({ ...ROUTES[0].good, phone: '949-555-0100', topic: 'buysell' });
    data.append('propertyTypes', 'Industrial');
    data.append('propertyTypes', 'Land');
    await draw(ContactRoute, postRequest('/api/contact', data));
    const text: string = calls.resend[0].body.text;
    expect(text).toContain('Name: Ada Lovelace');
    expect(text).toContain('Email: ada@example.com');
    expect(text).toContain('Phone number: 949-555-0100');
    expect(text).toContain("What's this about?: Buying or selling");
    expect(text).toContain('Property type: Industrial, Land');
    expect(text).toContain('Message: I would like to talk about a sale.');
    const bare = formData(ROUTES[0].good);
    calls.resend = [];
    await draw(ContactRoute, postRequest('/api/contact', bare));
    expect(calls.resend[0].body.text).not.toContain('Phone number');
    expect(calls.resend[0].body.text).not.toContain('Property type');
  });

  it('the valuation email shows the property type by its page label, not its code', async () => {
    await draw(ValuationRoute, postRequest('/api/valuation-request', formData({ ...ROUTES[1].good, asset_type: 'multi_tenant', building_sf: '12000' })));
    const text: string = calls.resend[0].body.text;
    expect(text).toContain('Property Type: Multi-Tenant Center');
    expect(text).not.toContain('multi_tenant');
    expect(text).toContain('Building Size (SF): 12000');
  });

  it('the valuation files arrive byte for byte in Base64, and an empty file part is skipped', async () => {
    const bytes = new Uint8Array(1024).map((_, i) => (i * 7) % 256);
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File([bytes], 'rent-roll.pdf', { type: 'application/pdf' }));
    data.append('supporting_files', new File([], '', { type: 'application/octet-stream' }));
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    expect(res.status).toBe(200);
    const attachments = calls.resend[0].body.attachments;
    expect(attachments).toHaveLength(1);
    expect(attachments[0].filename).toBe('rent-roll.pdf');
    expect(Buffer.from(attachments[0].content, 'base64').equals(Buffer.from(bytes))).toBe(true);
  });

  it('a file whose name carries a path or a line break is sent under a clean name', async () => {
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File(['x'], '..\\..\\evil\r\nname.pdf', { type: 'application/pdf' }));
    await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    const [attachment] = calls.resend[0].body.attachments;
    expect(attachment.filename).toBe('evil name.pdf');
  });

  it('a valuation with no file part sends no attachments field', async () => {
    await draw(ValuationRoute, postRequest('/api/valuation-request', formData(ROUTES[1].good)));
    expect(calls.resend[0].body).not.toHaveProperty('attachments');
  });
});


describe.each(ROUTES)('$name route: a request from elsewhere sends nothing', (rc) => {
  it('another origin: 403 forbidden', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good), 'https://evil.test'));
    expect(res.status).toBe(403);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'forbidden' });
    sentNothing();
  });

  it('no origin: 403 forbidden', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good), null));
    expect(res.status).toBe(403);
    sentNothing();
  });

  it('a field over its cap: 400 invalid', async () => {
    const field = Object.keys(rc.good).find((key) => key !== 'email' && key !== 'consent') ?? 'email';
    const fields = field === 'email' ? { email: `${'a'.repeat(201)}@example.com` } : { ...rc.good, [field]: 'x'.repeat(5001) };
    const res = await draw(rc.route, postRequest(rc.path, formData(fields)));
    expect(res.status).toBe(400);
    expect(await answerOf(res)).toMatchObject({ ok: false, error: 'invalid', field, reason: 'too_long' });
    sentNothing();
  });

  it('an email with no dot in its domain (a@b): 400 invalid', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, email: 'a@b' })));
    expect(res.status).toBe(400);
    sentNothing();
  });

  it('a missing required field: 400 invalid', async () => {
    for (const field of Object.keys(rc.good)) {
      const { [field]: _left, ...rest } = rc.good;
      const res = await draw(rc.route, postRequest(rc.path, formData(rest)));
      expect(res.status, `without ${field}`).toBe(400);
    }
    sentNothing();
  });

  it('no bot token: 400 blocked, and Cloudflare is not asked', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good, null)));
    expect(res.status).toBe(400);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'blocked' });
    expect(calls.verify).toHaveLength(0);
    sentNothing();
  });

  it('a token Cloudflare refuses: 400 blocked', async () => {
    vendors({ verify: 'refuse' });
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good, 'used-token')));
    expect(res.status).toBe(400);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'blocked' });
    expect(calls.verify).toEqual([{ secret: 'ts_test_secret', response: 'used-token' }]);
    sentNothing();
  });

  it.each(['down', 'not_a_verdict'] as const)('Cloudflare unreachable (%s): the send goes ahead and an error line is written', async (verify) => {
    vendors({ verify });
    const res = await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    expect(res.status).toBe(200);
    sentOnce();
    expect(logged.join('\n')).toContain('bot_check_unreachable');
  });

  it('Cloudflare not answering within 4 seconds: the send goes ahead', async () => {
    vendors({ verify: 'hang' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const res = await finishWithTimers(draw(rc.route, postRequest(rc.path, formData(rc.good))));
    expect(res.status).toBe(200);
    sentOnce();
    expect(logged.join('\n')).toContain('bot_check_unreachable');
  });
});

describe('valuation route: files', () => {
  it('files over 4,000,000 bytes in total: 413 too_large, nothing sent', async () => {
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File([new Uint8Array(2_500_000)], 'a.pdf', { type: 'application/pdf' }));
    data.append('supporting_files', new File([new Uint8Array(1_600_000)], 'b.pdf', { type: 'application/pdf' }));
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    expect(res.status).toBe(413);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'too_large' });
    sentNothing();
  });

  it('files just under the limit are sent', async () => {
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File([new Uint8Array(3_900_000)], 'a.pdf', { type: 'application/pdf' }));
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    expect(res.status).toBe(200);
    sentOnce();
  });

  it.each([
    ['a program', 'setup.exe', 'application/x-msdownload'],
    ['a page', 'index.html', 'text/html'],
    ['a name that hides its type', 'rent-roll.pdf.exe', 'application/pdf'],
    ['a name that is allowed with a type that is not', 'rent-roll.pdf', 'text/html'],
    ['a name with no extension', 'rentroll', 'application/pdf'],
    ['no type at all', 'rent-roll.pdf', ''],
    ['a generic binary type', 'rent-roll.pdf', 'application/octet-stream'],
    ['plain text', 'export.csv', 'text/plain'],
  ])('%s (%s, %s): 400 invalid_file, nothing sent', async (_label, name, type) => {
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File(['x'], name, { type }));
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    expect(res.status).toBe(400);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'invalid_file' });
    sentNothing();
  });

  it.each([
    ['rent-roll.pdf', 'application/pdf'],
    ['terms.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['old.doc', 'application/msword'],
    ['books.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['books.xls', 'application/vnd.ms-excel'],
    ['export.csv', 'text/csv'],
    ['export.csv', 'application/vnd.ms-excel'],
    ['photo.jpg', 'image/jpeg'],
    ['photo.jpeg', 'image/jpeg'],
    ['site.png', 'image/png'],
  ])('%s as %s is allowed', async (name, type) => {
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File(['x'], name, { type }));
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    expect(res.status).toBe(200);
  });

  it('a valuation without its consent box: 400 invalid, nothing sent', async () => {
    const { consent: _consent, ...rest } = ROUTES[1].good;
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', formData(rest)));
    expect(res.status).toBe(400);
    sentNothing();
  });
});


describe.each([
  { rc: ROUTES[0], def: CONTACT_FORM },
  { rc: ROUTES[1], def: VALUATION_FORM },
  { rc: ROUTES[2], def: SIGNUP_FORM },
])('$rc.name route: a refused field is named in the answer', ({ rc, def }) => {
  const textFields = def.fields.filter((f) => f.kind !== 'checkbox' && f.kind !== 'multi');

  it.each(textFields.map((f) => [f.name, f] as const))('%s over its cap: 400 naming it with "too_long", nothing sent', async (name, spec) => {
    const value = spec.kind === 'email' ? `${'a'.repeat(capOf(spec))}@example.com` : 'x'.repeat(capOf(spec) + 1);
    const res = await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, [name]: value })));
    expect(res.status).toBe(400);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'invalid', field: name, reason: 'too_long' });
    sentNothing();
  });

  it('a field at exactly its cap is accepted', async () => {
    const spec = textFields.find((f) => !f.required && f.kind !== 'email') ?? textFields[0];
    const value = spec.kind === 'email' ? `${'y'.repeat(capOf(spec) - '@example.com'.length)}@example.com` : 'y'.repeat(capOf(spec));
    const res = await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, [spec.name]: value })));
    expect(res.status).toBe(200);
  });

  it('a bad email shape names the email field', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, email: 'a@b' })));
    expect(await answerOf(res)).toEqual({ ok: false, error: 'invalid', field: 'email', reason: 'bad_email' });
  });

  it.each(def.fields.filter((f) => f.required).map((f) => f.name))('%s missing names it with "required"', async (name) => {
    const { [name]: _gone, ...rest } = rc.good;
    const res = await draw(rc.route, postRequest(rc.path, formData(rest)));
    expect(await answerOf(res)).toEqual({ ok: false, error: 'invalid', field: name, reason: 'required' });
  });

  it('the answer holds the field\'s name, never what was typed', async () => {
    const res = await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, email: 'zq7k not an email' })));
    expect(JSON.stringify(await answerOf(res))).not.toContain('zq7k');
  });
});


describe('an unexpected error', () => {
  it('answers 500, and writes an error line and an end line, with no personal data', async () => {
    vi.spyOn(File.prototype, 'arrayBuffer').mockRejectedValue(new Error('zq7k boom ada@example.com'));
    const data = formData(ROUTES[1].good);
    data.append('supporting_files', new File(['x'], 'zq7k-roll.pdf', { type: 'application/pdf' }));
    const res = await draw(ValuationRoute, postRequest('/api/valuation-request', data));
    expect(res.status).toBe(500);
    expect(await answerOf(res)).toEqual({ ok: false, error: 'server_error' });
    const text = logged.join('\n');
    expect(text).toContain('"event":"error"');
    expect(text).toContain('"event":"end"');
    expect(text).toContain('"outcome":"unexpected"');
    expect(text.toLowerCase()).not.toContain('zq7k');
    expect(text).not.toContain('ada@example.com');
    sentNothing();
  });
});


describe.each(ROUTES)('$name route: the idempotency key', (rc) => {
  it('carries an Idempotency-Key built from the page\'s submission id; the same post gives the same key', async () => {
    const fields = { ...rc.good, submission_id: 'sub-1234-abcd' };
    await draw(rc.route, postRequest(rc.path, formData(fields)));
    await draw(rc.route, postRequest(rc.path, formData(fields)));
    const [first, second] = calls.resend.map((call) => call.idempotencyKey);
    expect(first).toMatch(/^sub-1234-abcd-[0-9a-f]{16}$/);
    expect(second).toBe(first);
  });

  it('a different post under the same id gets a different key (an edited message is a new email)', async () => {
    const edit = rc.name === 'contact' ? { message: 'a different message' } : rc.name === 'valuation' ? { property_address: '2 Other St' } : { email: 'other@example.com' };
    await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, submission_id: 'sub-1234-abcd' })));
    await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, ...edit, submission_id: 'sub-1234-abcd' })));
    const [first, second] = calls.resend.map((call) => call.idempotencyKey);
    expect(second).not.toBe(first);
  });

  it('a post with no id, or an id of a bad shape, sends no key', async () => {
    await draw(rc.route, postRequest(rc.path, formData(rc.good)));
    await draw(rc.route, postRequest(rc.path, formData({ ...rc.good, submission_id: 'bad id\r\nX: y' })));
    expect(calls.resend.map((call) => call.idempotencyKey)).toEqual([null, null]);
  });
});

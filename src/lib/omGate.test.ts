import { describe, it, expect, vi } from 'vitest';
import {
  OM_EMAIL_KEY,
  cleanEmail,
  composeOmText,
  createRateLimiter,
  omSubject,
  readOmRequest,
  readSavedEmail,
  saveEmail,
  sendOmLead,
} from './omGate';

function memoryStore(start: Record<string, string> = {}) {
  const data = { ...start };
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
}

describe('cleanEmail', () => {
  it('accepts a normal address and trims it', () => {
    expect(cleanEmail('  ada@example.com ')).toBe('ada@example.com');
  });
  it.each(['', 'ada', 'ada@', '@example.com', 'ada@example', 'a b@example.com', 'ada@example.com, bob@example.com', 'ada@example.com>'])(
    'rejects %j',
    (value) => expect(cleanEmail(value)).toBeNull(),
  );
  it('rejects non-strings and very long values', () => {
    expect(cleanEmail(null)).toBeNull();
    expect(cleanEmail(42)).toBeNull();
    expect(cleanEmail('a'.repeat(200) + '@example.com')).toBeNull();
  });
});

describe('saved email', () => {
  it('remembers a saved address and reads it back', () => {
    const store = memoryStore();
    expect(readSavedEmail(store)).toBeNull();
    expect(saveEmail(store, 'ada@example.com')).toBe(true);
    expect(store.data[OM_EMAIL_KEY]).toBe('ada@example.com');
    expect(readSavedEmail(store)).toBe('ada@example.com');
  });
  it('ignores a saved value that is not an email', () => {
    expect(readSavedEmail(memoryStore({ [OM_EMAIL_KEY]: 'garbage' }))).toBeNull();
  });
  it('survives storage that is missing or throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readSavedEmail(broken)).toBeNull();
    expect(saveEmail(broken, 'ada@example.com')).toBe(false);
    expect(readSavedEmail(null)).toBeNull();
    expect(saveEmail(undefined, 'ada@example.com')).toBe(false);
  });
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, v);
  return data;
}

describe('readOmRequest', () => {
  it('reads a good request', () => {
    expect(readOmRequest(form({ email: 'ada@example.com', listing_id: 'whittier-ca', first_time: 'yes', website: '' }))).toEqual({
      kind: 'ok',
      lead: { email: 'ada@example.com', listingId: 'whittier-ca', firstTime: true },
    });
  });
  it('treats a filled honeypot as a bot', () => {
    expect(readOmRequest(form({ email: 'ada@example.com', listing_id: 'x', website: 'http://spam' }))).toEqual({ kind: 'bot' });
  });
  it('flags a bad email and a bad listing id', () => {
    expect(readOmRequest(form({ email: 'nope', listing_id: 'x' }))).toEqual({ kind: 'invalid', field: 'email' });
    expect(readOmRequest(form({ listing_id: 'x' }))).toEqual({ kind: 'invalid', field: 'email' });
    expect(readOmRequest(form({ email: 'ada@example.com', listing_id: '../etc' }))).toEqual({ kind: 'invalid', field: 'listing_id' });
    expect(readOmRequest(form({ email: 'ada@example.com' }))).toEqual({ kind: 'invalid', field: 'listing_id' });
  });
});

describe('email text', () => {
  it('names the listing in the subject and lists who, what, where and when', () => {
    expect(omSubject('Praise Chapel, Whittier, CA')).toBe('OM download: Praise Chapel, Whittier, CA');
    const text = composeOmText(
      { email: 'ada@example.com', listingId: 'a', firstTime: false },
      { name: 'Praise Chapel, Whittier, CA', address: '1 Main St', pageUrl: 'https://digtm.com/properties/a' },
      'Dec 14, 2026, 9:00 AM Pacific',
    );
    expect(text).toContain('Email: ada@example.com');
    expect(text).toContain('Listing: Praise Chapel, Whittier, CA');
    expect(text).toContain('Address: 1 Main St');
    expect(text).toContain('Page: https://digtm.com/properties/a');
    expect(text).toContain('returning visitor');
    expect(text).toContain('Downloaded at Dec 14, 2026, 9:00 AM Pacific');
  });
});

describe('sendOmLead', () => {
  it('posts the lead and reports success', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    expect(await sendOmLead({ email: 'ada@example.com', listingId: 'a', firstTime: true }, fetchImpl as never)).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/om-download');
    const body = init.body as FormData;
    expect(body.get('email')).toBe('ada@example.com');
    expect(body.get('listing_id')).toBe('a');
    expect(body.get('first_time')).toBe('yes');
  });
  it('never throws when the send fails', async () => {
    const down = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await sendOmLead({ email: 'ada@example.com', listingId: 'a', firstTime: false }, down as never)).toBe(false);
    const bad = vi.fn(async () => new Response('{}', { status: 502 }));
    expect(await sendOmLead({ email: 'ada@example.com', listingId: 'a', firstTime: false }, bad as never)).toBe(false);
  });
});

describe('createRateLimiter', () => {
  it('allows up to the limit, then refuses until the window passes', () => {
    let now = 0;
    const limiter = createRateLimiter(2, 1000, () => now);
    expect(limiter.allow('a')).toBe(true);
    expect(limiter.allow('a')).toBe(true);
    expect(limiter.allow('a')).toBe(false);
    expect(limiter.allow('b')).toBe(true);
    now = 1001;
    expect(limiter.allow('a')).toBe(true);
  });
});

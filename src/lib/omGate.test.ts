import { describe, it, expect, vi } from 'vitest';
import {
  OM_EMAIL_KEY,
  cleanEmail,
  composeOmText,
  createRateLimiter,
  nextDownloadCount,
  omSubject,
  ordinal,
  parseCount,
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
    expect(readOmRequest(form({ email: 'ada@example.com', listing_id: 'whittier-ca', count: '2', website: '' }))).toEqual({
      kind: 'ok',
      lead: { email: 'ada@example.com', listingId: 'whittier-ca', count: 2 },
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
  it('needs a positive whole number for the count, and caps it at 999', () => {
    const base = { email: 'ada@example.com', listing_id: 'x' };
    for (const bad of ['0', '-1', '2.5', 'abc', '', '1e3']) {
      expect(readOmRequest(form({ ...base, count: bad }))).toEqual({ kind: 'invalid', field: 'count' });
    }
    expect(readOmRequest(form(base))).toEqual({ kind: 'invalid', field: 'count' });
    expect(readOmRequest(form({ ...base, count: '3' }))).toMatchObject({ kind: 'ok', lead: { count: 3 } });
    expect(readOmRequest(form({ ...base, count: '5000' }))).toMatchObject({ kind: 'ok', lead: { count: 999 } });
  });
});

describe('email text', () => {
  it('puts the visitor email and listing in the subject so repeat downloads thread together', () => {
    expect(omSubject('ada@example.com', 'Praise Chapel', 'Whittier, CA')).toBe('OM download: ada@example.com, Praise Chapel, Whittier, CA');
  });
  it('lists who, what, where, how many times and when', () => {
    const text = composeOmText(
      { email: 'ada@example.com', listingId: 'a', count: 3 },
      { name: 'Praise Chapel, Whittier, CA', address: '1 Main St', pageUrl: 'https://digtm.com/properties/a' },
      'Dec 14, 2026, 9:00 AM Pacific',
    );
    expect(text).toContain('Email: ada@example.com');
    expect(text).toContain('Listing: Praise Chapel, Whittier, CA');
    expect(text).toContain('Address: 1 Main St');
    expect(text).toContain('Page: https://digtm.com/properties/a');
    expect(text).toContain('Downloads of this OM from this device: 3 (3rd download)');
    expect(text).toContain('Downloaded at Dec 14, 2026, 9:00 AM Pacific');
  });
  it('says 1st download the first time', () => {
    const text = composeOmText({ email: 'ada@example.com', listingId: 'a', count: 1 }, { name: 'n', address: 'a', pageUrl: 'p' }, 't');
    expect(text).toContain('Downloads of this OM from this device: 1 (1st download)');
  });
});

describe('download count', () => {
  it('counts each listing separately in storage', () => {
    const store = memoryStore();
    expect(nextDownloadCount(store, 'a')).toBe(1);
    expect(nextDownloadCount(store, 'a')).toBe(2);
    expect(nextDownloadCount(store, 'b')).toBe(1);
    expect(nextDownloadCount(store, 'a')).toBe(3);
    expect(store.data['dig_om_count:a']).toBe('3');
  });
  it('starts over from 1 if the saved count is junk, and survives storage that is missing or throws', () => {
    expect(nextDownloadCount(memoryStore({ 'dig_om_count:a': 'junk' }), 'a')).toBe(1);
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(nextDownloadCount(broken, 'a')).toBe(1);
    expect(nextDownloadCount(null, 'a')).toBe(1);
  });
  it('never goes above 999', () => {
    expect(nextDownloadCount(memoryStore({ 'dig_om_count:a': '999' }), 'a')).toBe(999);
  });
  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd']);
  });
  it('parses the count strictly', () => {
    expect(parseCount('1')).toBe(1);
    expect(parseCount(' 12 ')).toBe(12);
    expect(parseCount('1000')).toBe(999);
    expect(parseCount('0')).toBeNull();
    expect(parseCount(3)).toBeNull();
    expect(parseCount(null)).toBeNull();
  });
});

describe('sendOmLead', () => {
  it('posts the lead and reports success', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    expect(await sendOmLead({ email: 'ada@example.com', listingId: 'a', count: 1 }, fetchImpl as never)).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/om-download');
    const body = init.body as FormData;
    expect(body.get('email')).toBe('ada@example.com');
    expect(body.get('listing_id')).toBe('a');
    expect(body.get('count')).toBe('1');
  });
  it('never throws when the send fails', async () => {
    const down = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await sendOmLead({ email: 'ada@example.com', listingId: 'a', count: 2 }, down as never)).toBe(false);
    const bad = vi.fn(async () => new Response('{}', { status: 502 }));
    expect(await sendOmLead({ email: 'ada@example.com', listingId: 'a', count: 2 }, bad as never)).toBe(false);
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

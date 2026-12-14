import { describe, it, expect, vi } from 'vitest';
import {
  OM_EMAIL_KEY,
  cleanEmail,
  composeOmText,
  createRateLimiter,
  nextDownloadCount,
  cleanNamePart,
  readSavedNameParts,
  saveNameParts,
  cleanRole,
  readSavedRole,
  saveRole,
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
    expect(readOmRequest(form({ first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com', listing_id: 'whittier-ca', count: '2', role: 'Principal', website: '' }))).toEqual({
      kind: 'ok',
      lead: { name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace', email: 'ada@example.com', listingId: 'whittier-ca', count: 2, role: 'Principal' },
    });
  });
  it('treats a filled honeypot as a bot', () => {
    expect(readOmRequest(form({ first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com', listing_id: 'x', website: 'http://spam' }))).toEqual({ kind: 'bot' });
  });
  it('flags a bad email and a bad listing id', () => {
    expect(readOmRequest(form({ first_name: 'Ada', last_name: 'Lovelace', email: 'nope', listing_id: 'x' }))).toEqual({ kind: 'invalid', field: 'email' });
    expect(readOmRequest(form({ first_name: 'Ada', last_name: 'Lovelace', listing_id: 'x' }))).toEqual({ kind: 'invalid', field: 'email' });
    expect(readOmRequest(form({ first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com', listing_id: '../etc', role: 'Principal' }))).toEqual({ kind: 'invalid', field: 'listing_id' });
    expect(readOmRequest(form({ first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com', role: 'Principal' }))).toEqual({ kind: 'invalid', field: 'listing_id' });
  });
  it('needs a positive whole number for the count, and caps it at 999', () => {
    const base = { first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com', listing_id: 'x', role: 'Principal' };
    for (const bad of ['0', '-1', '2.5', 'abc', '', '1e3']) {
      expect(readOmRequest(form({ ...base, count: bad }))).toEqual({ kind: 'invalid', field: 'count' });
    }
    expect(readOmRequest(form(base))).toEqual({ kind: 'invalid', field: 'count' });
    expect(readOmRequest(form({ ...base, count: '3', role: 'Principal' }))).toMatchObject({ kind: 'ok', lead: { count: 3, role: 'Principal' } });
    expect(readOmRequest(form({ ...base, count: '5000', role: 'Principal' }))).toMatchObject({ kind: 'ok', lead: { count: 999, role: 'Principal' } });
  });
});

describe('email text', () => {
  it('puts the visitor email and listing in the subject so repeat downloads thread together', () => {
    expect(omSubject('Ada Lovelace', 'Broker', 'ada@example.com', 'Praise Chapel', 'Whittier, CA')).toBe('OM download: Ada Lovelace (Broker), ada@example.com, Praise Chapel, Whittier, CA');
  });
  it('lists who, what, where, how many times and when', () => {
    const text = composeOmText(
      { name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace', email: 'ada@example.com', listingId: 'a', count: 3, role: 'Principal' },
      { name: 'Praise Chapel, Whittier, CA', address: '1 Main St', pageUrl: 'https://digtm.com/properties/a' },
      'Dec 14, 2026, 9:00 AM Pacific',
    );
    expect(text).toContain('Name: Ada Lovelace');
    expect(text).toContain('Email: ada@example.com');
    expect(text).toContain('Role: Principal');
    expect(text.indexOf('Name: ')).toBeLessThan(text.indexOf('Email: '));
    expect(text).toContain('Listing: Praise Chapel, Whittier, CA');
    expect(text).toContain('Address: 1 Main St');
    expect(text).toContain('Page: https://digtm.com/properties/a');
    expect(text).toContain('Downloads of this OM from this device: 3 (3rd download)');
    expect(text).toContain('Downloaded at Dec 14, 2026, 9:00 AM Pacific');
  });
  it('says 1st download the first time', () => {
    const text = composeOmText({ name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace', email: 'ada@example.com', listingId: 'a', count: 1, role: 'Principal' }, { name: 'n', address: 'a', pageUrl: 'p' }, 't');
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
    expect(await sendOmLead({ name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace', email: 'ada@example.com', listingId: 'a', count: 1, role: 'Principal' }, fetchImpl as never)).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/om-download');
    const body = init.body as FormData;
    expect(body.get('first_name')).toBe('Ada');
    expect(body.get('last_name')).toBe('Lovelace');
    expect(body.get('role')).toBe('Principal');
    expect(body.get('email')).toBe('ada@example.com');
    expect(body.get('listing_id')).toBe('a');
    expect(body.get('count')).toBe('1');
  });
  it('never throws when the send fails', async () => {
    const down = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await sendOmLead({ name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace', email: 'ada@example.com', listingId: 'a', count: 2, role: 'Principal' }, down as never)).toBe(false);
    const bad = vi.fn(async () => new Response('{}', { status: 502 }));
    expect(await sendOmLead({ name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace', email: 'ada@example.com', listingId: 'a', count: 2, role: 'Principal' }, bad as never)).toBe(false);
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

describe('first and last name', () => {
  it('trims, squeezes spaces and strips control characters', () => {
    expect(cleanNamePart('  Ada  ')).toBe('Ada');
    expect(cleanNamePart('Mary\nJane')).toBe('Mary Jane');
    expect(cleanNamePart('Ada')).toBe('Ada');
  });
  it('rejects empty, non-string and parts over 50 characters', () => {
    expect(cleanNamePart('')).toBeNull();
    expect(cleanNamePart('   ')).toBeNull();
    expect(cleanNamePart(null)).toBeNull();
    expect(cleanNamePart(7)).toBeNull();
    expect(cleanNamePart('a'.repeat(51))).toBeNull();
    expect(cleanNamePart('a'.repeat(50))).toBe('a'.repeat(50));
  });
  it('is required by the request reader, and the notice name is First Last', () => {
    const base = { email: 'ada@example.com', listing_id: 'x', count: '1', role: 'Principal' };
    expect(readOmRequest(form(base))).toEqual({ kind: 'invalid', field: 'name' });
    expect(readOmRequest(form({ ...base, first_name: 'Ada' }))).toEqual({ kind: 'invalid', field: 'name' });
    expect(readOmRequest(form({ ...base, last_name: 'Lovelace' }))).toEqual({ kind: 'invalid', field: 'name' });
    expect(readOmRequest(form({ ...base, first_name: 'Ada', last_name: 'a'.repeat(51) }))).toEqual({ kind: 'invalid', field: 'name' });
    expect(readOmRequest(form({ ...base, first_name: ' Ada ', last_name: 'Lovelace' }))).toMatchObject({
      kind: 'ok',
      lead: { name: 'Ada Lovelace', first: 'Ada', last: 'Lovelace' },
    });
  });
  it('saves and reads first and last next to the email', () => {
    const store = memoryStore();
    expect(readSavedNameParts(store)).toEqual({ first: '', last: '' });
    expect(saveNameParts(store, 'Ada', 'Lovelace')).toBe(true);
    expect(store.data['dig_om_first']).toBe('Ada');
    expect(store.data['dig_om_last']).toBe('Lovelace');
    expect(readSavedNameParts(store)).toEqual({ first: 'Ada', last: 'Lovelace' });
  });
  it('splits an old saved full name on the first space', () => {
    expect(readSavedNameParts(memoryStore({ dig_om_name: 'Ada Lovelace' }))).toEqual({ first: 'Ada', last: 'Lovelace' });
    expect(readSavedNameParts(memoryStore({ dig_om_name: 'Ada King Lovelace' }))).toEqual({ first: 'Ada', last: 'King Lovelace' });
    expect(readSavedNameParts(memoryStore({ dig_om_name: 'Ada' }))).toEqual({ first: 'Ada', last: '' });
  });
  it('prefers the new first and last keys over the old full name', () => {
    expect(readSavedNameParts(memoryStore({ dig_om_name: 'Old Name', dig_om_first: 'Ada', dig_om_last: 'Lovelace' }))).toEqual({
      first: 'Ada',
      last: 'Lovelace',
    });
  });
});

describe('role', () => {
  it('accepts only Principal or Broker', () => {
    expect(cleanRole('Principal')).toBe('Principal');
    expect(cleanRole('Broker')).toBe('Broker');
    for (const bad of ['principal', 'broker', 'Agent', '', ' Principal', null, 1]) expect(cleanRole(bad)).toBeNull();
  });
  it('is required by the request reader', () => {
    const base = { first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com', listing_id: 'x', count: '1' };
    const noRole = new FormData();
    for (const [k, v] of Object.entries(base)) noRole.append(k, v);
    expect(readOmRequest(noRole)).toEqual({ kind: 'invalid', field: 'role' });
    expect(readOmRequest(form({ ...base, role: 'Agent' }))).toEqual({ kind: 'invalid', field: 'role' });
    expect(readOmRequest(form({ ...base, role: 'Broker' }))).toMatchObject({ kind: 'ok', lead: { role: 'Broker' } });
  });
  it('saves and reads the role', () => {
    const store = memoryStore();
    expect(readSavedRole(store)).toBeNull();
    expect(saveRole(store, 'Broker')).toBe(true);
    expect(store.data['dig_om_role']).toBe('Broker');
    expect(readSavedRole(store)).toBe('Broker');
    expect(readSavedRole(memoryStore({ dig_om_role: 'Agent' }))).toBeNull();
  });
});

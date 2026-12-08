import { describe, it, expect, vi } from 'vitest';

import {
  BOT_TOKEN_FIELD,
  FAILURE_WORDS,
  INVALID_FILE_WORDS,
  SIGNUP_THANKS,
  SUBMISSION_FIELD,
  TOO_LARGE_WORDS,
  filesTooLarge,
  fireLeadEvent,
  problemWords,
  submitForm,
  type FormName,
} from './formClient';
import { CONTACT_FORM, VALUATION_FORM } from './formDefs';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function setup(answer: () => Promise<Response>) {
  const fetchImpl = vi.fn(async () => answer());
  const leads: FormName[] = [];
  const run = (formName: FormName = 'contact', extra: { getToken?: () => Promise<string> } = {}) =>
    submitForm({ url: '/api/contact', body: new FormData(), formName, fetchImpl: fetchImpl as never, onLead: (name) => leads.push(name), ...extra });
  return { fetchImpl, leads, run };
}

describe('the page-side submit', () => {
  it('{ ok: true }: success, and one lead event naming the form', async () => {
    const { leads, run } = setup(async () => json({ ok: true }));
    expect((await run('valuation')).state).toBe('success');
    expect(leads).toEqual(['valuation']);
  });

  it('a 413 with a body that is not JSON (the platform\'s): the too-large state and no event', async () => {
    const { leads, run } = setup(async () => new Response('FUNCTION_PAYLOAD_TOO_LARGE', { status: 413 }));
    expect((await run('valuation')).state).toBe('too_large');
    expect(leads).toEqual([]);
  });

  it('a 413 from the route itself: the too-large state and no event', async () => {
    const { leads, run } = setup(async () => json({ ok: false, error: 'too_large' }, 413));
    expect((await run('valuation')).state).toBe('too_large');
    expect(leads).toEqual([]);
  });

  it.each([400, 403, 500, 502, 503])('status %i: the failure state and no event', async (status) => {
    const { leads, run } = setup(async () => json({ ok: false, error: 'x' }, status));
    expect((await run()).state).toBe('failed');
    expect(leads).toEqual([]);
  });

  it('a 400 that names a field: the invalid state with the field and why, no event', async () => {
    const { leads, run } = setup(async () => json({ ok: false, error: 'invalid', field: 'capex_24m', reason: 'too_long' }, 400));
    expect(await run('valuation')).toEqual({ state: 'invalid', field: 'capex_24m', reason: 'too_long' });
    expect(leads).toEqual([]);
  });

  it('a 400 invalid_file: its own state, no event', async () => {
    const { leads, run } = setup(async () => json({ ok: false, error: 'invalid_file' }, 400));
    expect((await run('valuation')).state).toBe('invalid_file');
    expect(leads).toEqual([]);
  });

  it('a network failure: the failure state and no event', async () => {
    const { leads, run } = setup(async () => {
      throw new TypeError('network down');
    });
    expect((await run()).state).toBe('failed');
    expect(leads).toEqual([]);
  });

  it('a 200 that does not say ok: the failure state, never a success', async () => {
    const notOk = setup(async () => json({ ok: false }));
    expect((await notOk.run()).state).toBe('failed');
    const noJson = setup(async () => new Response('<html>hello</html>', { status: 200 }));
    expect((await noJson.run()).state).toBe('failed');
    const empty = setup(async () => json({}));
    expect((await empty.run()).state).toBe('failed');
    expect([...notOk.leads, ...noJson.leads, ...empty.leads]).toEqual([]);
  });

  it('posts the bot check\'s token and the submission id with the form, and a bot check that cannot run is a failure with nothing sent', async () => {
    const { fetchImpl } = setup(async () => json({ ok: true }));
    const body = new FormData();
    await submitForm({ url: '/api/signup', body, formName: 'signup', fetchImpl: fetchImpl as never, onLead: () => {}, getToken: async () => 'tok-1', submissionId: 'sub-1' });
    expect(BOT_TOKEN_FIELD).toBe('cf-turnstile-response');
    expect(SUBMISSION_FIELD).toBe('submission_id');
    expect(body.get(BOT_TOKEN_FIELD)).toBe('tok-1');
    expect(body.get(SUBMISSION_FIELD)).toBe('sub-1');
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const failing = setup(async () => json({ ok: true }));
    expect(
      (
        await failing.run('contact', {
          getToken: async () => {
            throw new Error('blocked');
          },
        })
      ).state,
    ).toBe('failed');
    expect(failing.fetchImpl).not.toHaveBeenCalled();
    expect(failing.leads).toEqual([]);
  });
});

describe('the words for each outcome', () => {
  it('say what the forms spec pins, and name the field that is wrong', () => {
    expect(FAILURE_WORDS).toBe("We couldn't send this. Please try again, or email Ron directly at ron.duong@marcusmillichap.com.");
    expect(TOO_LARGE_WORDS).toBe('These files are more than this form can carry. Send without them, and attach them when we reply.');
    expect(SIGNUP_THANKS).toBe("Thanks. We'll add you to the list.");
    expect(problemWords(VALUATION_FORM, { state: 'failed' })).toBe(FAILURE_WORDS);
    expect(problemWords(VALUATION_FORM, { state: 'too_large' })).toBe(TOO_LARGE_WORDS);
    expect(problemWords(VALUATION_FORM, { state: 'invalid_file' })).toBe(INVALID_FILE_WORDS);
    expect(problemWords(VALUATION_FORM, { state: 'invalid', field: 'capex_24m', reason: 'too_long' })).toBe(
      '"Recent CapEx (24 Months)" is too long (200 characters at most). Please shorten it.',
    );
    expect(problemWords(CONTACT_FORM, { state: 'invalid', field: 'message', reason: 'too_long' })).toContain('5,000 characters');
    expect(problemWords(CONTACT_FORM, { state: 'invalid', field: 'email', reason: 'bad_email' })).toContain('name@example.com');
    expect(problemWords(CONTACT_FORM, { state: 'invalid', field: 'name', reason: 'required' })).toBe('Please fill in "Name".');
    expect(problemWords(VALUATION_FORM, { state: 'invalid', field: 'consent', reason: 'required' })).toBe('Please tick the box to agree before sending.');
  });
});

describe('the lead event', () => {
  it('goes to window.gtag with the form name when gtag exists, and does nothing when it does not', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    fireLeadEvent('signup');
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith('event', 'submit', expect.objectContaining({ event_category: 'lead', event_label: 'form_submission', form_name: 'signup' }));
    vi.stubGlobal('window', {});
    expect(() => fireLeadEvent('signup')).not.toThrow();
    vi.unstubAllGlobals();
    expect(() => fireLeadEvent('signup')).not.toThrow();
  });
});

describe('the valuation page\'s check before sending', () => {
  it('adds up the chosen files and refuses past 4,000,000 bytes', () => {
    expect(filesTooLarge([{ size: 2_000_000 }, { size: 1_999_999 }])).toBe(false);
    expect(filesTooLarge([{ size: 2_000_000 }, { size: 2_000_001 }])).toBe(true);
    expect(filesTooLarge([])).toBe(false);
  });
});

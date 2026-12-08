import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { loadRenderers } from 'astro:container';

import ContactPage from '../../pages/contact.astro';
import { FooterSignup, signupView, type SignupState } from '../../components/layout/FooterSignup';
import { wireContactPage, type ContactParts } from './contactWiring';
import { wireValuationSubmit, type ValuationParts } from './valuationWiring';
import { createSender } from './sendFlow';
import { CONTACT_FORM, SIGNUP_FORM, VALUATION_FORM, capOf, type FormDef } from './formDefs';
import { FAILURE_WORDS, INVALID_FILE_WORDS, SIGNUP_THANKS, TOO_LARGE_WORDS } from './formClient';


type Handler = (event: { preventDefault(): void }) => unknown;

function el(extra: Record<string, unknown> = {}) {
  const listeners: Record<string, Handler[]> = {};
  const events: string[] = [];
  const node = {
    hidden: false,
    disabled: false,
    textContent: '',
    dataset: {} as Record<string, string>,
    focused: false,
    events,
    attrs: {} as Record<string, string>,
    addEventListener(type: string, handler: Handler) {
      (listeners[type] ??= []).push(handler);
    },
    async fire(type: string) {
      const event = { prevented: false, preventDefault() { this.prevented = true; } };
      for (const handler of listeners[type] ?? []) await handler(event);
      return event;
    },
    setAttribute(name: string, value: string) {
      node.attrs[name] = value;
    },
    removeAttribute(name: string) {
      delete node.attrs[name];
    },
    focus() {
      node.focused = true;
    },
    dispatchEvent(event: Event) {
      events.push(event.type);
      return true;
    },
    scrollIntoView: vi.fn(),
    ...extra,
  };
  return node;
}

function fakeForm(controls: string[] = []) {
  const button = el({ disabled: true });
  const named: Record<string, ReturnType<typeof el>> = Object.fromEntries(controls.map((name) => [name, el()]));
  const reset = vi.fn();
  const form = el({
    reset,
    reportValidity: () => true,
    querySelector: (selector: string) => (selector.includes('submit') ? button : controls.length ? named[controls[0]] : null),
    elements: { namedItem: (name: string) => named[name] ?? null },
  });
  return { form, button, named, reset };
}

function body(fields: Record<string, string>): () => FormData {
  return () => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.append(name, value);
    return data;
  };
}

const json = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });

const ROUTE_OK = () => json({ ok: true });
const ROUTE_FAILS = () => json({ ok: false, error: 'send_failed' }, 502);
const PLATFORM_TOO_LARGE = () => new Response('FUNCTION_PAYLOAD_TOO_LARGE', { status: 413 });

function deps(answer: () => Response | Promise<Response>, fields: Record<string, string>) {
  const fetchImpl = vi.fn(async () => answer());
  const leads: string[] = [];
  return {
    fetchImpl,
    leads,
    wiring: {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      getToken: async () => 'tok',
      makeBody: body(fields),
      onLead: (name: string) => leads.push(name),
    },
  };
}

const CONTACT_FIELDS = { name: 'Ada Lovelace', email: 'ada@example.com', message: 'Hello DIG' };
const VALUATION_FIELDS = { full_name: 'Ada Lovelace', email: 'ada@example.com', property_address: '1 Main St', consent: 'on' };


function contactParts(withSignup = true) {
  const { form, button, reset } = fakeForm(['name', 'email', 'message']);
  const received = el({ hidden: true });
  const problem = el({ hidden: true });
  const topic = el();
  const box = el();
  const signupForm = fakeForm(['email']);
  const toggle = el();
  const message = el({ hidden: true });
  const parts = {
    form,
    received,
    problem,
    topic,
    propertyTypeBoxes: [box],
    signup: withSignup ? { toggle, form: signupForm.form, message } : null,
  } as unknown as ContactParts;
  return { parts, form, button, reset, received, problem, topic, box, signupForm, toggle, message };
}

describe('the contact page: "Received" only after a confirmed send', () => {
  it('Send says "Sending..." while it waits, then its own word again', async () => {
    const c = contactParts();
    c.button.textContent = 'Send';
    let during = '';
    let busy: string | undefined;
    const d = deps(async () => {
      during = c.button.textContent;
      busy = c.button.attrs['aria-busy'];
      return json({ ok: true });
    }, CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(during).toBe('Sending...');
    expect(busy).toBe('true');
    expect(c.button.textContent).toBe('Send');
    expect(c.button.attrs['aria-busy']).toBeUndefined();
  });

  it('Send is disabled in the markup and the wiring is what enables it', () => {
    const c = contactParts();
    expect(c.button.disabled).toBe(true);
    wireContactPage(c.parts, deps(ROUTE_OK, CONTACT_FIELDS).wiring);
    expect(c.button.disabled).toBe(false);
  });

  it('a confirmed send: Received shows, the form is cleared, the labels refresh, one lead event', async () => {
    const c = contactParts();
    const d = deps(ROUTE_OK, CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    const event = await c.form.fire('submit');
    expect(event.prevented).toBe(true);
    expect(c.received.hidden).toBe(false);
    expect(c.reset).toHaveBeenCalledTimes(1);
    expect(c.topic.events).toEqual(['change']);
    expect(c.box.events).toEqual(['change']);
    expect(d.leads).toEqual(['contact']);
    expect(c.button.disabled).toBe(false);
  });

  it.each([
    ['the route says the send failed (502)', ROUTE_FAILS],
    ['the route says not configured (503)', () => json({ ok: false, error: 'not_configured' }, 503)],
    ['the platform answers with something that is not the route\'s', () => new Response('<html>Bad gateway</html>', { status: 502 })],
    ['a 200 that is not the route\'s answer', () => new Response('<html>ok?</html>', { status: 200 })],
    ['a 200 whose JSON does not say ok', () => json({ ok: false })],
  ])('%s: the failure words show, Received stays hidden, nothing is cleared, no lead event', async (_name, answer) => {
    const c = contactParts();
    const d = deps(answer, CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(c.received.hidden).toBe(true);
    expect(c.problem.hidden).toBe(false);
    expect(c.problem.textContent).toBe(FAILURE_WORDS);
    expect(c.reset).not.toHaveBeenCalled();
    expect(d.leads).toEqual([]);
    expect(c.button.disabled).toBe(false);
  });

  it('a network failure: the failure words, not Received', async () => {
    const c = contactParts();
    const d = deps(async () => {
      throw new TypeError('network down');
    }, CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(c.received.hidden).toBe(true);
    expect(c.problem.textContent).toBe(FAILURE_WORDS);
  });

  it('the bot check cannot run: the failure words, nothing posted, not Received', async () => {
    const c = contactParts();
    const d = deps(ROUTE_OK, CONTACT_FIELDS);
    wireContactPage(c.parts, {
      ...d.wiring,
      getToken: async () => {
        throw new Error('blocked');
      },
    });
    await c.form.fire('submit');
    expect(d.fetchImpl).not.toHaveBeenCalled();
    expect(c.received.hidden).toBe(true);
    expect(c.problem.textContent).toBe(FAILURE_WORDS);
  });

  it('a failure after a success hides the old Received', async () => {
    const c = contactParts();
    let answer = ROUTE_OK;
    const d = deps(() => answer(), CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(c.received.hidden).toBe(false);
    answer = ROUTE_FAILS;
    await c.form.fire('submit');
    expect(c.received.hidden).toBe(true);
    expect(c.problem.hidden).toBe(false);
  });

  it('the route refuses a field (400 naming it): the page says which and focuses it; not Received', async () => {
    const c = contactParts();
    const d = deps(() => json({ ok: false, error: 'invalid', field: 'message', reason: 'too_long' }, 400), CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(c.problem.textContent).toBe('"Message" is too long (5,000 characters at most). Please shorten it.');
    expect(c.received.hidden).toBe(true);
  });

  it('a@b is refused ON THE PAGE with the email field named, before anything is sent (N-1)', async () => {
    const c = contactParts();
    const d = deps(ROUTE_OK, { ...CONTACT_FIELDS, email: 'a@b' });
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(d.fetchImpl).not.toHaveBeenCalled();
    expect(c.problem.textContent).toContain('check your email address');
    expect(c.received.hidden).toBe(true);
  });

  it('an over-long field is refused on the page, naming it, before anything is sent (W-1)', async () => {
    const c = contactParts();
    const d = deps(ROUTE_OK, { ...CONTACT_FIELDS, phone: 'x'.repeat(201) });
    wireContactPage(c.parts, d.wiring);
    await c.form.fire('submit');
    expect(d.fetchImpl).not.toHaveBeenCalled();
    expect(c.problem.textContent).toBe('"Phone number" is too long (200 characters at most). Please shorten it.');
  });

  it('pressing Send twice while one send is in flight posts once', async () => {
    const c = contactParts();
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const d = deps(async () => {
      await gate;
      return ROUTE_OK();
    }, CONTACT_FIELDS);
    wireContactPage(c.parts, d.wiring);
    const first = c.form.fire('submit');
    const second = c.form.fire('submit');
    await Promise.resolve();
    release();
    await Promise.all([first, second]);
    expect(d.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('a retry after a failed send carries the same submission id; after a success, a new one (N-7)', async () => {
    const c = contactParts();
    let answer = ROUTE_FAILS;
    const ids: string[] = [];
    const d = deps(() => answer(), CONTACT_FIELDS);
    const makeBody = body(CONTACT_FIELDS);
    wireContactPage(c.parts, {
      ...d.wiring,
      makeBody: () => {
        const data = makeBody();
        return data;
      },
      fetchImpl: (async (_url: string, init: RequestInit) => {
        ids.push(String((init.body as FormData).get('submission_id')));
        return answer();
      }) as unknown as typeof fetch,
    });
    await c.form.fire('submit');
    await c.form.fire('submit');
    answer = ROUTE_OK;
    await c.form.fire('submit');
    await c.form.fire('submit');
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).toBe(ids[0]);
    expect(ids[3]).not.toBe(ids[2]);
  });
});

describe('the contact page: the mailing-list sign-up under "Join Our Mailing List"', () => {
  it('opens when the button is pressed, and Subscribe is enabled by the wiring', async () => {
    const c = contactParts();
    c.signupForm.form.hidden = true;
    wireContactPage(c.parts, deps(ROUTE_OK, { email: 'ada@example.com' }).wiring);
    expect(c.signupForm.button.disabled).toBe(false);
    await c.toggle.fire('click');
    expect(c.signupForm.form.hidden).toBe(false);
    expect(c.toggle.attrs['aria-expanded']).toBe('true');
  });

  it('a confirmed send shows the thanks', async () => {
    const c = contactParts();
    const d = deps(ROUTE_OK, { email: 'ada@example.com' });
    wireContactPage(c.parts, d.wiring);
    await c.signupForm.form.fire('submit');
    expect(c.message.hidden).toBe(false);
    expect(c.message.textContent).toBe(SIGNUP_THANKS);
    expect(c.message.dataset.state).toBe('ok');
    expect(d.leads).toEqual(['signup']);
  });

  it('a failed send shows the failure words, never the thanks', async () => {
    const c = contactParts();
    const d = deps(ROUTE_FAILS, { email: 'ada@example.com' });
    wireContactPage(c.parts, d.wiring);
    await c.signupForm.form.fire('submit');
    expect(c.message.textContent).toBe(FAILURE_WORDS);
    expect(c.message.textContent).not.toBe(SIGNUP_THANKS);
    expect(c.message.dataset.state).toBe('error');
    expect(d.leads).toEqual([]);
  });

  it('a@b is refused on the page, naming the email, nothing sent', async () => {
    const c = contactParts();
    const d = deps(ROUTE_OK, { email: 'a@b' });
    wireContactPage(c.parts, d.wiring);
    await c.signupForm.form.fire('submit');
    expect(d.fetchImpl).not.toHaveBeenCalled();
    expect(c.message.textContent).toContain('check your email address');
  });
});


function valuationParts(overrides: Partial<ValuationParts> = {}) {
  const { form } = fakeForm();
  const submitButton = el({ disabled: true });
  const successPanel = el({ hidden: true });
  const problem = el({ hidden: true });
  const reveal = vi.fn();
  const parts = {
    form,
    problem,
    successPanel,
    submitButton,
    fileInput: { files: [] },
    isLastStep: () => true,
    reveal,
    ...overrides,
  } as unknown as ValuationParts;
  return { parts, form, submitButton, successPanel, problem, reveal };
}

describe('the valuation page: the thank-you only after a confirmed send', () => {
  it('the last step\'s button is disabled in the markup and the wiring enables it', () => {
    const v = valuationParts();
    expect(v.submitButton.disabled).toBe(true);
    wireValuationSubmit(v.parts, deps(ROUTE_OK, VALUATION_FIELDS).wiring);
    expect(v.submitButton.disabled).toBe(false);
  });

  it('a confirmed send: the form is replaced by the thank-you, one lead event', async () => {
    const v = valuationParts();
    const d = deps(ROUTE_OK, VALUATION_FIELDS);
    wireValuationSubmit(v.parts, d.wiring);
    await v.form.fire('submit');
    expect(v.form.hidden).toBe(true);
    expect(v.successPanel.hidden).toBe(false);
    expect(d.leads).toEqual(['valuation']);
  });

  it.each([
    ['a 502', ROUTE_FAILS],
    ['a 503', () => json({ ok: false, error: 'not_configured' }, 503)],
    ['a 200 that is not the route\'s answer', () => new Response('<html>ok?</html>')],
  ])('%s: the failure words inline, the form stays, no thank-you, no event', async (_name, answer) => {
    const v = valuationParts();
    const d = deps(answer, VALUATION_FIELDS);
    wireValuationSubmit(v.parts, d.wiring);
    await v.form.fire('submit');
    expect(v.successPanel.hidden).toBe(true);
    expect(v.form.hidden).toBe(false);
    expect(v.problem.hidden).toBe(false);
    expect(v.problem.textContent).toBe(FAILURE_WORDS);
    expect(d.leads).toEqual([]);
    expect(v.submitButton.disabled).toBe(false);
  });

  it('the platform\'s 413: the too-large words, no thank-you', async () => {
    const v = valuationParts();
    wireValuationSubmit(v.parts, deps(PLATFORM_TOO_LARGE, VALUATION_FIELDS).wiring);
    await v.form.fire('submit');
    expect(v.problem.textContent).toBe(TOO_LARGE_WORDS);
    expect(v.successPanel.hidden).toBe(true);
  });

  it('the route refuses a file type: its words, no thank-you', async () => {
    const v = valuationParts();
    wireValuationSubmit(v.parts, deps(() => json({ ok: false, error: 'invalid_file' }, 400), VALUATION_FIELDS).wiring);
    await v.form.fire('submit');
    expect(v.problem.textContent).toBe(INVALID_FILE_WORDS);
    expect(v.successPanel.hidden).toBe(true);
  });

  it('the route refuses a field (400 naming it): the words name it and the page goes back to its step (W-1)', async () => {
    const v = valuationParts();
    wireValuationSubmit(v.parts, deps(() => json({ ok: false, error: 'invalid', field: 'capex_24m', reason: 'too_long' }, 400), VALUATION_FIELDS).wiring);
    await v.form.fire('submit');
    expect(v.problem.textContent).toBe('"Recent CapEx (24 Months)" is too long (200 characters at most). Please shorten it.');
    expect(v.reveal).toHaveBeenCalledWith('capex_24m');
    expect(v.successPanel.hidden).toBe(true);
  });

  it('every one-line field over its cap is refused on the page, naming it, and nothing is sent (W-1)', async () => {
    for (const field of VALUATION_FORM.fields.filter((f) => f.kind !== 'checkbox' && f.kind !== 'email' && f.kind !== 'multi')) {
      const v = valuationParts();
      const d = deps(ROUTE_OK, { ...VALUATION_FIELDS, [field.name]: 'x'.repeat(capOf(field) + 1) });
      wireValuationSubmit(v.parts, d.wiring);
      await v.form.fire('submit');
      expect(d.fetchImpl, field.name).not.toHaveBeenCalled();
      expect(v.problem.textContent, field.name).toContain(`"${field.label}" is too long`);
      expect(v.reveal).toHaveBeenCalledWith(field.name);
    }
  });

  it('a missing address, a@b and a missing consent each send nothing and name the field', async () => {
    const cases: [Record<string, string>, string, string][] = [
      [{ ...VALUATION_FIELDS, property_address: '' }, 'property_address', 'Please fill in "Property Address".'],
      [{ ...VALUATION_FIELDS, email: 'a@b' }, 'email', 'Please check your email address'],
      [{ ...VALUATION_FIELDS, consent: '' }, 'consent', 'Please tick the box to agree before sending.'],
    ];
    for (const [fields, field, words] of cases) {
      const v = valuationParts();
      const d = deps(ROUTE_OK, fields);
      wireValuationSubmit(v.parts, d.wiring);
      await v.form.fire('submit');
      expect(d.fetchImpl, field).not.toHaveBeenCalled();
      expect(v.problem.textContent, field).toContain(words);
      expect(v.reveal).toHaveBeenCalledWith(field);
    }
  });

  it('files over the limit: the too-large words and nothing sent', async () => {
    const v = valuationParts({ fileInput: { files: [{ size: 4_500_000 }] } });
    const d = deps(ROUTE_OK, VALUATION_FIELDS);
    wireValuationSubmit(v.parts, d.wiring);
    await v.form.fire('submit');
    expect(d.fetchImpl).not.toHaveBeenCalled();
    expect(v.problem.textContent).toBe(TOO_LARGE_WORDS);
  });

  it('a submit on an earlier step (Enter on step 1) sends nothing', async () => {
    const v = valuationParts({ isLastStep: () => false });
    const d = deps(ROUTE_OK, VALUATION_FIELDS);
    wireValuationSubmit(v.parts, d.wiring);
    const event = await v.form.fire('submit');
    expect(event.prevented).toBe(true);
    expect(d.fetchImpl).not.toHaveBeenCalled();
  });
});


function footerRun(answer: () => Response | Promise<Response>, fields: Record<string, string> = { email: 'ada@example.com' }) {
  const states: SignupState[] = [];
  const reset = vi.fn();
  const leads: string[] = [];
  const fetchImpl = vi.fn(async () => answer());
  const send = createSender(
    {
      def: SIGNUP_FORM,
      formName: 'signup',
      url: SIGNUP_FORM.route,
      makeBody: body(fields),
      getToken: async () => 'tok',
      fetchImpl: fetchImpl as unknown as typeof fetch,
      onLead: (name) => leads.push(name),
    },
    signupView((state) => states.push(state), reset),
  );
  return { send, states, reset, leads, fetchImpl, last: () => states[states.length - 1] };
}

describe('the footer sign-up: the thanks only after a confirmed send', () => {
  it('a confirmed send ends on success, clears the field, one lead event', async () => {
    const f = footerRun(ROUTE_OK);
    await f.send();
    expect(f.states.map((s) => s.kind)).toEqual(['sending', 'idle', 'success']);
    expect(f.reset).toHaveBeenCalledTimes(1);
    expect(f.leads).toEqual(['signup']);
  });

  it.each([
    ['a 502', ROUTE_FAILS],
    ['a 500 that is not JSON', () => new Response('oops', { status: 500 })],
    ['a 200 that is not the route\'s answer', () => new Response('<html>ok?</html>')],
    ['a network failure', async () => {
      throw new TypeError('down');
    }],
  ])('%s: ends on the failure words, never on success, keeps the field, no event', async (_name, answer) => {
    const f = footerRun(answer as () => Response);
    await f.send();
    expect(f.states.some((s) => s.kind === 'success')).toBe(false);
    expect(f.last()).toEqual({ kind: 'problem', words: FAILURE_WORDS });
    expect(f.reset).not.toHaveBeenCalled();
    expect(f.leads).toEqual([]);
  });

  it('a@b is refused with the email named, nothing sent', async () => {
    const f = footerRun(ROUTE_OK, { email: 'a@b' });
    await f.send();
    expect(f.fetchImpl).not.toHaveBeenCalled();
    expect(f.last().kind).toBe('problem');
    expect((f.last() as { words: string }).words).toContain('check your email address');
  });

  describe('what the footer draws for each state', () => {
    const draw = (state: SignupState) => renderToStaticMarkup(React.createElement(FooterSignup, { initialState: state }));

    it('the thanks only for success; the words only for a problem; neither when idle or sending', () => {
      expect(draw({ kind: 'success' })).toContain(SIGNUP_THANKS.replace("'", '&#x27;'));
      expect(draw({ kind: 'problem', words: FAILURE_WORDS })).toContain('role="alert"');
      expect(draw({ kind: 'problem', words: FAILURE_WORDS })).not.toContain('Thanks.');
      for (const state of [{ kind: 'idle' }, { kind: 'sending' }] as SignupState[]) {
        const html = draw(state);
        expect(html).not.toContain('Thanks.');
        expect(html).not.toContain('role="alert"');
        expect(html).not.toContain('role="status"');
      }
    });

    it('Subscribe is disabled while sending, the form has no action to post natively, and the email field carries the cap (W-1, N-2)', () => {
      expect(draw({ kind: 'sending' })).toMatch(/<button[^>]*disabled/);
      expect(draw({ kind: 'idle' })).not.toMatch(/<button[^>]*disabled/);
      const html = draw({ kind: 'idle' });
      expect(html).not.toMatch(/<form[^>]*\baction=/);
      expect(html).not.toMatch(/<form[^>]*\bmethod=/);
      expect(html).toMatch(new RegExp(`<input[^>]*maxLength="${capOf(SIGNUP_FORM.fields[0])}"`, 'i'));
    });
  });
});


async function renderPage(page: Parameters<AstroContainer['renderToString']>[0], url: string): Promise<string> {
  const renderers = await loadRenderers([getContainerRenderer()]);
  const container = await AstroContainer.create({ renderers });
  return container.renderToString(page, { request: new Request(url), routeType: 'page' });
}

function tagFor(html: string, name: string): string | null {
  const match = new RegExp(`<(?:input|textarea|select)\\b[^>]*\\bname="${name}"[^>]*>`).exec(html);
  return match ? match[0] : null;
}
const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

function expectCaps(html: string, def: FormDef, skip: string[] = []) {
  const problems: string[] = [];
  const nonText: string[] = [];
  for (const field of def.fields) {
    if (skip.includes(field.name)) continue;
    const tag = tagFor(html, field.name);
    if (!tag) {
      problems.push(`${field.name}: no control on the page`);
      continue;
    }
    const type = attr(tag, 'type') ?? (tag.startsWith('<textarea') ? 'textarea' : tag.startsWith('<select') ? 'select' : 'text');
    if (['text', 'tel', 'email', 'textarea'].includes(type)) {
      if (attr(tag, 'maxlength') !== String(capOf(field))) problems.push(`${field.name}: maxlength ${attr(tag, 'maxlength')} but the route takes ${capOf(field)}`);
    } else {
      nonText.push(`${field.name}:${type}`);
    }
  }
  expect(problems).toEqual([]);
  return nonText;
}

describe('the pages: every text box carries the route\'s cap (W-1)', () => {
  it('the contact page: the form, and the mailing-list sign-up', async () => {
    const html = await renderPage(ContactPage, 'http://localhost/contact');
    const rest = expectCaps(html, CONTACT_FORM, ['propertyTypes']);
    expect(rest).toEqual(['topic:select']);
    expectCaps(html, SIGNUP_FORM);
  });
});

describe('the pages: no form can post natively, and nothing sends before the script is ready (N-2)', () => {
  it.each([
    ['contact', ContactPage, 'http://localhost/contact', ['cv2-panel', 'cv2-signup'], ['cv2-send']],
  ] as const)('%s page', async (_name, page, url, formIds, buttonIds) => {
    const html = await renderPage(page, url);
    for (const id of formIds) {
      const tag = new RegExp(`<form\\b[^>]*\\bid="${id}"[^>]*>`).exec(html)?.[0] ?? '';
      expect(tag, id).not.toBe('');
      expect(tag, id).not.toMatch(/\baction=/);
      expect(tag, id).not.toMatch(/\bmethod=/);
      expect(tag, id).toContain('onsubmit="return false"');
    }
    for (const id of buttonIds) {
      const tag = new RegExp(`<button\\b[^>]*\\bid="${id}"[^>]*>`).exec(html)?.[0] ?? '';
      expect(tag, id).toMatch(/\bdisabled\b/);
    }
  });
});

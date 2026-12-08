import React from 'react';

import { getBotToken } from '../../lib/forms/botToken';
import { SIGNUP_THANKS } from '../../lib/forms/formClient';
import { SIGNUP_FORM } from '../../lib/forms/formDefs';
import { createSender, type FlowDeps, type FlowView } from '../../lib/forms/sendFlow';

export type SignupState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'success' }
  | { kind: 'problem'; words: string };

export function signupView(set: (state: SignupState) => void, reset: () => void = () => {}): FlowView {
  return {
    begin: () => set({ kind: 'sending' }),
    succeeded: () => {
      reset();
      set({ kind: 'success' });
    },
    problem: (words) => set({ kind: 'problem', words }),
    finish: () => set({ kind: 'idle' }),
  };
}

export function FooterSignup({ initialState = { kind: 'idle' } }: { initialState?: SignupState }) {
  const [state, setState] = React.useState<SignupState>(initialState);
  const formRef = React.useRef<HTMLFormElement>(null);

  const send = React.useMemo(
    () =>
      createSender(
        {
          def: SIGNUP_FORM,
          formName: 'signup',
          url: SIGNUP_FORM.route,
          makeBody: () => new FormData(formRef.current as HTMLFormElement),
          getToken: () => getBotToken(),
        } satisfies FlowDeps,
        signupView(setState, () => formRef.current?.reset()),
      ),
    [],
  );

  const sending = state.kind === 'sending';

  return (
    <>
      <form
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          if (!event.currentTarget.reportValidity()) return;
          void send();
        }}
        style={{ flex: '1 1 200px', minWidth: 0, maxWidth: '388px', display: 'flex' }}
      >
        <input
          type="email"
          name="email"
          required
          maxLength={200}
          aria-label="Email address"
          placeholder="Email address"
          autoComplete="email"
          className="site-footer-field"
          style={{ flex: 1, minWidth: 0, background: 'rgba(0,40,85,0.4)', border: '1px solid rgba(235,242,250,0.14)', borderRight: 'none', padding: '0 18px', height: '40px', color: '#ebf2fa', fontSize: '14px' }}
        />
        <button
          type="submit"
          disabled={sending}
          className="site-footer-field"
          style={{ background: '#f0c040', color: '#002855', border: '2px solid #f0c040', boxSizing: 'border-box', flexShrink: 0, padding: '0 24px', height: '40px', fontWeight: 800, fontSize: '11px', letterSpacing: '0.18em', textTransform: 'uppercase', cursor: sending ? 'wait' : 'pointer', opacity: sending ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color .2s ease, color .2s ease' }}
          onPointerEnter={(e) => { if (e.pointerType !== 'mouse') return; e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#f0c040'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = '#f0c040'; e.currentTarget.style.color = '#002855'; }}
        >
          {sending ? 'Sending...' : 'Subscribe'}
        </button>
      </form>
      {state.kind === 'success' && (
        <p role="status" style={{ flex: '1 0 100%', margin: 0, fontSize: '14px', color: '#ebf2fa' }}>{SIGNUP_THANKS}</p>
      )}
      {state.kind === 'problem' && (
        <p role="alert" style={{ flex: '1 0 100%', margin: 0, fontSize: '14px', color: '#ffb4a8' }}>{state.words}</p>
      )}
    </>
  );
}

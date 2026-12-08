import { CONTACT_FORM, SIGNUP_FORM } from './formDefs';
import { SIGNUP_THANKS } from './formClient';
import { bindSimpleForm, type BindOptions } from './bindForm';

export interface ContactParts {
  form: HTMLFormElement;
  received: HTMLElement | null;
  problem: HTMLElement | null;
  topic: Pick<HTMLElement, 'dispatchEvent'> | null;
  propertyTypeBoxes: ArrayLike<Pick<HTMLElement, 'dispatchEvent'>>;
  signup: {
    toggle: HTMLElement;
    form: HTMLFormElement;
    message: HTMLElement | null;
  } | null;
}

export function wireContactPage(parts: ContactParts, deps: BindOptions['deps'] = {}): void {
  const { form, received, problem, topic, propertyTypeBoxes, signup } = parts;

  bindSimpleForm({
    form,
    def: CONTACT_FORM,
    url: CONTACT_FORM.route,
    formName: 'contact',
    problem,
    deps,
    onStart: () => {
      if (received) received.hidden = true;
    },
    onSuccess: () => {
      form.reset();
      topic?.dispatchEvent(new Event('change'));
      for (let i = 0; i < propertyTypeBoxes.length; i += 1) propertyTypeBoxes[i].dispatchEvent(new Event('change'));
      if (received) received.hidden = false;
    },
  });

  if (!signup) return;
  const { toggle, form: signupForm, message } = signup;
  toggle.addEventListener('click', () => {
    const opening = signupForm.hidden;
    signupForm.hidden = !opening;
    toggle.setAttribute('aria-expanded', String(opening));
    if (opening) signupForm.querySelector<HTMLElement>('input')?.focus();
  });

  bindSimpleForm({
    form: signupForm,
    def: SIGNUP_FORM,
    url: SIGNUP_FORM.route,
    formName: 'signup',
    problem: message,
    deps,
    onStart: () => {
      if (message) message.hidden = true;
    },
    onSuccess: () => {
      signupForm.reset();
      if (message) {
        message.textContent = SIGNUP_THANKS;
        message.dataset.state = 'ok';
        message.hidden = false;
      }
    },
  });
}

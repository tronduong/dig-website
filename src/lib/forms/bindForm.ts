import { getBotToken } from './botToken';
import type { FormDef } from './formDefs';
import type { FormName } from './formClient';
import { createSender, type FlowDeps } from './sendFlow';

export interface BindOptions {
  form: HTMLFormElement;
  def: FormDef;
  url: string;
  formName: FormName;
  problem: HTMLElement | null;
  onSuccess: () => void;
  onStart?: () => void;
  deps?: Partial<Pick<FlowDeps, 'makeBody' | 'getToken' | 'fetchImpl' | 'onLead' | 'newSubmissionId'>>;
}

export function bindSimpleForm(options: BindOptions): void {
  const { form, def, url, formName, problem, onSuccess, onStart } = options;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  let label: string | null = null;

  const send = createSender(
    {
      def,
      formName,
      url,
      makeBody: () => new FormData(form),
      getToken: () => getBotToken(),
      ...options.deps,
    },
    {
      begin() {
        if (button) {
          label = button.textContent;
          button.textContent = 'Sending...';
          button.setAttribute('aria-busy', 'true');
          button.disabled = true;
        }
        if (problem) problem.hidden = true;
        onStart?.();
      },
      succeeded: onSuccess,
      problem(words, field) {
        onStart?.();
        if (problem) {
          problem.textContent = words;
          problem.dataset.state = 'error';
          problem.hidden = false;
        }
        if (field) {
          const control = form.elements?.namedItem(field);
          if (control && 'focus' in control) (control as HTMLElement).focus();
        }
      },
      finish() {
        if (button) {
          if (label !== null) button.textContent = label;
          button.removeAttribute('aria-busy');
          button.disabled = false;
        }
      },
    },
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    await send();
  });

  if (button) button.disabled = false;
}

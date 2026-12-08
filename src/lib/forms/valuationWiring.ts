import { getBotToken } from './botToken';
import { TOO_LARGE_WORDS, filesTooLarge } from './formClient';
import { VALUATION_FORM } from './formDefs';
import { createSender, type FlowDeps } from './sendFlow';

export interface ValuationParts {
  form: HTMLFormElement;
  problem: HTMLElement | null;
  successPanel: HTMLElement | null;
  submitButton: HTMLButtonElement | null;
  fileInput: { files: ArrayLike<{ size: number }> | null } | null;
  isLastStep(): boolean;
  reveal(field: string): void;
}

export function wireValuationSubmit(
  parts: ValuationParts,
  deps: Partial<Pick<FlowDeps, 'makeBody' | 'getToken' | 'fetchImpl' | 'onLead' | 'newSubmissionId'>> = {},
): void {
  const { form, problem, successPanel, submitButton, fileInput } = parts;

  const send = createSender(
    {
      def: VALUATION_FORM,
      formName: 'valuation',
      url: VALUATION_FORM.route,
      makeBody: () => new FormData(form),
      getToken: () => getBotToken(),
      precheck: () => (fileInput?.files && filesTooLarge(fileInput.files) ? TOO_LARGE_WORDS : null),
      ...deps,
    },
    {
      begin() {
        if (submitButton) submitButton.disabled = true;
        if (problem) problem.hidden = true;
      },
      succeeded() {
        form.hidden = true;
        if (successPanel) {
          successPanel.hidden = false;
          successPanel.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
        }
      },
      problem(words, field) {
        if (problem) {
          problem.textContent = words;
          problem.hidden = false;
        }
        if (field) parts.reveal(field);
      },
      finish() {
        if (submitButton) submitButton.disabled = false;
      },
    },
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!parts.isLastStep()) return;
    await send();
  });

  if (submitButton) submitButton.disabled = false;
}

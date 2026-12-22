import { MAX_FILE_BYTES_TOTAL } from './formChecks';
import { fieldProblemWords, type FieldReason, type FormDef } from './formDefs';
import { addAttributionFields } from '../attribution';

export const FAILURE_WORDS =
  "We couldn't send this. Please try again, or email Ron directly at ron.duong@marcusmillichap.com.";
export const TOO_LARGE_WORDS =
  'These files are more than this form can carry. Send without them, and attach them when we reply.';
export const SIGNUP_THANKS = "Thanks. We'll add you to the list.";
export const INVALID_FILE_WORDS =
  'One of the files is not a kind this form takes (PDF, Word, Excel, CSV or an image). Remove it, or send without files and attach them when we reply.';

export const BOT_TOKEN_FIELD = 'cf-turnstile-response';
export const SUBMISSION_FIELD = 'submission_id';

export type FormName = 'contact' | 'valuation' | 'signup';
export type SubmitState = 'success' | 'too_large' | 'invalid' | 'invalid_file' | 'failed';

export interface SubmitOutcome {
  state: SubmitState;
  field?: string;
  reason?: FieldReason;
}

export function fireLeadEvent(formName: FormName): void {
  const gtag = typeof window === 'undefined' ? undefined : (window as unknown as { gtag?: unknown }).gtag;
  if (typeof gtag !== 'function') return;
  gtag('event', 'submit', { event_category: 'lead', event_label: 'form_submission', value: 1, form_name: formName });
}

export interface SubmitOptions {
  url: string;
  body: FormData;
  formName: FormName;
  getToken?: () => Promise<string>;
  submissionId?: string;
  onLead?: (formName: FormName) => void;
  fetchImpl?: typeof fetch;
}

export async function submitForm(options: SubmitOptions): Promise<SubmitOutcome> {
  const { url, body, formName } = options;
  const doFetch = options.fetchImpl ?? fetch;

  if (options.submissionId) body.set(SUBMISSION_FIELD, options.submissionId);
  addAttributionFields(body);
  if (options.getToken) {
    try {
      const token = await options.getToken();
      if (token) body.set(BOT_TOKEN_FIELD, token);
    } catch {
      return { state: 'failed' };
    }
  }

  let response: Response;
  try {
    response = await doFetch(url, { method: 'POST', body });
  } catch {
    return { state: 'failed' };
  }

  if (response.status === 413) return { state: 'too_large' };

  let answer: { ok?: unknown; error?: unknown; field?: unknown; reason?: unknown } | null = null;
  try {
    answer = await response.json();
  } catch {
    answer = null;
  }

  if (!response.ok) {
    if (answer?.error === 'invalid' && typeof answer.field === 'string') {
      return { state: 'invalid', field: answer.field, reason: answer.reason as FieldReason };
    }
    if (answer?.error === 'invalid_file') return { state: 'invalid_file' };
    return { state: 'failed' };
  }
  if (answer?.ok !== true) return { state: 'failed' };

  (options.onLead ?? fireLeadEvent)(formName);
  return { state: 'success' };
}

export function problemWords(def: FormDef, outcome: SubmitOutcome): string {
  if (outcome.state === 'too_large') return TOO_LARGE_WORDS;
  if (outcome.state === 'invalid_file') return INVALID_FILE_WORDS;
  if (outcome.state === 'invalid' && outcome.field && outcome.reason) {
    return fieldProblemWords(def, outcome.field, outcome.reason);
  }
  return FAILURE_WORDS;
}

export function totalBytes(files: ArrayLike<{ size: number }>): number {
  let total = 0;
  for (let i = 0; i < files.length; i += 1) total += files[i].size;
  return total;
}

export function filesTooLarge(files: ArrayLike<{ size: number }>): boolean {
  return totalBytes(files) > MAX_FILE_BYTES_TOTAL;
}

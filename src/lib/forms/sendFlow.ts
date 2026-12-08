import { readFields, fieldProblemWords, type FormDef } from './formDefs';
import { problemWords, submitForm, type FormName, type SubmitOutcome } from './formClient';

export interface FlowView {
  begin(): void;
  succeeded(): void;
  problem(words: string, field?: string): void;
  finish(): void;
}

export interface FlowDeps {
  def: FormDef;
  formName: FormName;
  url: string;
  makeBody: () => FormData;
  getToken?: () => Promise<string>;
  precheck?: (body: FormData) => string | null;
  onLead?: (formName: FormName) => void;
  fetchImpl?: typeof fetch;
  newSubmissionId?: () => string;
}

export function createSender(deps: FlowDeps, view: FlowView): () => Promise<SubmitOutcome | null> {
  const newId = deps.newSubmissionId ?? (() => crypto.randomUUID());
  let submissionId = newId();
  let busy = false;

  return async function send() {
    if (busy) return null;
    const body = deps.makeBody();

    const read = readFields(deps.def, body);
    if (!read.values) {
      view.problem(fieldProblemWords(deps.def, read.field ?? '', read.reason ?? 'required'), read.field);
      return { state: 'invalid', field: read.field, reason: read.reason };
    }
    const own = deps.precheck?.(body);
    if (own) {
      view.problem(own);
      return { state: 'too_large' };
    }

    busy = true;
    view.begin();
    let outcome: SubmitOutcome;
    try {
      outcome = await submitForm({
        url: deps.url,
        body,
        formName: deps.formName,
        getToken: deps.getToken,
        submissionId,
        onLead: deps.onLead,
        fetchImpl: deps.fetchImpl,
      });
    } catch {
      outcome = { state: 'failed' };
    } finally {
      busy = false;
      view.finish();
    }

    if (outcome.state === 'success') {
      submissionId = newId();
      view.succeeded();
    } else {
      view.problem(problemWords(deps.def, outcome), outcome.field);
    }
    return outcome;
  };
}

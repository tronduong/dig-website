import { MAX_FILE_BYTES_TOTAL, isEmptyFilePart, isSameOrigin, judgeFiles, safeFilename, toOneLine } from './formChecks';
import { composeText, readFields, type FormDef } from './formDefs';
import { writeFormLog } from './formLog';
import { sendEmail, type OutgoingAttachment } from './formSend';
import { createHash } from 'node:crypto';
import { BOT_TOKEN_FIELD, SUBMISSION_FIELD } from './formClient';
import { readFormSettings } from './formSettings';
import { verifyBotToken } from './turnstile';
import { readAttributionFields, readPageUrl, withAttributionLines } from '../attribution';
import { buildLeadRecord, leadRole, splitFullName, storeLead } from './leadStore';

export const FILE_FIELD = 'supporting_files';

interface Answer {
  ok: boolean;
  error?: string;
  field?: string;
  reason?: string;
}

function answer(status: number, body: Answer, extra: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
  });
}

export function methodNotAllowed(): Response {
  return answer(405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
}

export async function handleFormRequest(def: FormDef, request: Request): Promise<Response> {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();
  try {
    return await run(def, request, requestId, startedAt);
  } catch {
    const fields = { route: def.route, requestId, outcome: 'unexpected', durationMs: Date.now() - startedAt };
    writeFormLog('error', { ...fields, event: 'error' });
    writeFormLog('info', { ...fields, event: 'end' });
    return answer(500, { ok: false, error: 'server_error' });
  }
}

async function run(def: FormDef, request: Request, requestId: string, startedAt: number): Promise<Response> {
  const log = { route: def.route, requestId };
  const refuse = (status: number, error: string, level: 'info' | 'error' = 'info', vendorStatus?: number, more: Partial<Answer> = {}) => {
    const fields = { ...log, outcome: error, durationMs: Date.now() - startedAt, ...(vendorStatus === undefined ? {} : { vendorStatus }) };
    if (level === 'error') writeFormLog('error', { ...fields, event: 'error' });
    writeFormLog('info', { ...fields, event: 'end' });
    return answer(status, { ok: false, error, ...more });
  };

  writeFormLog('info', { ...log, event: 'start' });

  if (!isSameOrigin(request)) return refuse(403, 'forbidden');

  const { settings, missing } = readFormSettings();
  if (missing.length > 0) return refuse(503, 'not_configured', 'error');

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return refuse(400, 'invalid');
  }
  const read = readFields(def, formData);
  if (!read.values) return refuse(400, 'invalid', 'info', undefined, { field: read.field, reason: read.reason });
  const values = read.values;

  const tokenField = formData.get(BOT_TOKEN_FIELD);
  const token = typeof tokenField === 'string' ? tokenField.trim() : '';
  const botCheck = await verifyBotToken(settings.turnstileSecret, token);
  if (botCheck === 'refused') return refuse(400, 'blocked');
  if (botCheck === 'unreachable') {
    writeFormLog('error', { ...log, event: 'error', outcome: 'bot_check_unreachable', durationMs: Date.now() - startedAt });
  }

  const attachments: OutgoingAttachment[] = [];
  let attachmentBytes = 0;
  if (def.takesFiles) {
    const files = formData
      .getAll(FILE_FIELD)
      .filter((entry): entry is File => typeof entry !== 'string')
      .filter((file) => !isEmptyFilePart(file));
    const verdict = judgeFiles(files);
    if (verdict === 'too_large') return refuse(413, 'too_large');
    if (verdict === 'invalid_file') return refuse(400, 'invalid_file');
    for (const file of files) {
      attachments.push({
        filename: safeFilename(file.name),
        content: Buffer.from(await file.arrayBuffer()).toString('base64'),
      });
      attachmentBytes += file.size;
    }
    if (attachmentBytes > MAX_FILE_BYTES_TOTAL) return refuse(413, 'too_large');
  }

  const url = new URL(request.url);
  const attribution = readAttributionFields(formData);
  const text = withAttributionLines(composeText(def, values, `${url.host}${url.pathname}`, new Date()), attribution);
  const subject = toOneLine(def.subject(values));

  const submissionField = formData.get(SUBMISSION_FIELD);
  const submissionId = typeof submissionField === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(submissionField) ? submissionField : '';
  let idempotencyKey: string | undefined;
  if (submissionId) {
    const hash = createHash('sha256').update(JSON.stringify([settings.leadInbox, subject, text]));
    for (const attachment of attachments) hash.update(attachment.filename).update(attachment.content);
    idempotencyKey = `${submissionId}-${hash.digest('hex').slice(0, 16)}`;
  }

  const sent = await sendEmail({
    apiKey: settings.resendApiKey,
    from: settings.sender,
    to: settings.leadInbox,
    replyTo: values.email,
    subject,
    text,
    attachments,
    idempotencyKey,
  });

  if (!sent.ok) return refuse(502, 'send_failed', 'error', sent.status);

  const fullName = values.full_name ?? values.name ?? '';
  const names = splitFullName(fullName);
  await storeLead(
    buildLeadRecord(
      {
        formType: def.id,
        firstName: names.firstName,
        lastName: names.lastName,
        fullName,
        email: values.email ?? '',
        phone: values.phone ?? '',
        role: leadRole(values.role),
        listingId: '',
        listingName: '',
        propertyAddress: values.property_address ?? '',
        topic: values.topic ? (def.fields.find((f) => f.name === 'topic')?.options?.[values.topic] ?? values.topic) : '',
        pageUrl: readPageUrl(formData),
        attribution,
      },
      requestId,
    ),
    { route: def.route, requestId },
  );

  writeFormLog('info', {
    ...log,
    event: 'end',
    outcome: 'ok',
    durationMs: Date.now() - startedAt,
    messageId: sent.messageId,
    attachmentCount: attachments.length,
    attachmentBytes,
  });
  return answer(200, { ok: true });
}

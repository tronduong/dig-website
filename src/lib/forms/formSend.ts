
export const SEND_TIMEOUT_MS = 8000;
const RESEND_URL = 'https://api.resend.com/emails';

export interface OutgoingAttachment {
  filename: string;
  content: string;
}

export interface OutgoingEmail {
  apiKey: string;
  from: string;
  to: string[];
  replyTo: string;
  subject: string;
  text: string;
  attachments?: OutgoingAttachment[];
  idempotencyKey?: string;
}

export interface SendResult {
  ok: boolean;
  messageId?: string;
  status: number;
}

export async function sendEmail(email: OutgoingEmail): Promise<SendResult> {
  const body: Record<string, unknown> = {
    from: email.from,
    to: email.to,
    reply_to: email.replyTo,
    subject: email.subject,
    text: email.text,
  };
  if (email.attachments && email.attachments.length > 0) body.attachments = email.attachments;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    const res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${email.apiKey}`,
        'Content-Type': 'application/json',
        ...(email.idempotencyKey ? { 'Idempotency-Key': email.idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, status: res.status };
    const parsed = (await res.json().catch(() => null)) as { id?: unknown } | null;
    if (parsed && typeof parsed.id === 'string' && parsed.id !== '') {
      return { ok: true, messageId: parsed.id, status: res.status };
    }
    return { ok: false, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

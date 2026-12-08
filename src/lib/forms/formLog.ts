
export type FormLogLevel = 'info' | 'error';

export interface FormLogFields {
  route: string;
  requestId: string;
  event: 'start' | 'end' | 'error';
  outcome?: string;
  durationMs?: number;
  messageId?: string;
  attachmentCount?: number;
  attachmentBytes?: number;
  vendorStatus?: number;
}

export function writeFormLog(level: FormLogLevel, fields: FormLogFields): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, ...fields });
  if (level === 'error') console.error(line);
  else console.info(line);
}

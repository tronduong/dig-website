
export const REQUIRED_FORM_SETTINGS = [
  'RESEND_API_KEY',
  'FORM_SENDER',
  'DIG_LEAD_INBOX',
  'PUBLIC_TURNSTILE_SITE_KEY',
  'TURNSTILE_SECRET_KEY',
] as const;

export type FormSettingName = (typeof REQUIRED_FORM_SETTINGS)[number];

type Env = Record<string, string | undefined>;

function isSet(env: Env, name: string): boolean {
  return typeof env[name] === 'string' && env[name]!.trim() !== '';
}

export function missingFormSettings(env: Env): FormSettingName[] {
  if (env.VERCEL_ENV !== 'production') return [];
  return REQUIRED_FORM_SETTINGS.filter((name) => !isSet(env, name));
}

export interface FormSettings {
  resendApiKey: string;
  sender: string;
  leadInbox: string[];
  turnstileSecret: string;
}

export function readFormSettings(env: Env = process.env): { settings: FormSettings; missing: string[] } {
  const get = (name: string) => (typeof env[name] === 'string' ? env[name]!.trim() : '');
  const leadInbox = get('DIG_LEAD_INBOX')
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean);
  const settings: FormSettings = {
    resendApiKey: get('RESEND_API_KEY'),
    sender: get('FORM_SENDER'),
    leadInbox,
    turnstileSecret: get('TURNSTILE_SECRET_KEY'),
  };
  const missing: string[] = [];
  if (!settings.resendApiKey) missing.push('RESEND_API_KEY');
  if (!settings.sender) missing.push('FORM_SENDER');
  if (settings.leadInbox.length === 0) missing.push('DIG_LEAD_INBOX');
  if (!settings.turnstileSecret) missing.push('TURNSTILE_SECRET_KEY');
  return { settings, missing };
}

import { LONG_CAP, ONE_LINE_CAP, isEmailShape, toOneLine } from './formChecks';

export type FormId = 'contact' | 'valuation' | 'signup';

export interface FieldDef {
  name: string;
  label: string;
  required?: boolean;
  kind?: 'line' | 'long' | 'email' | 'multi' | 'checkbox';
  options?: Record<string, string>;
}

export interface FormDef {
  id: FormId;
  route: string;
  fields: FieldDef[];
  takesFiles: boolean;
  subject(values: Record<string, string>): string;
  who(values: Record<string, string>): string;
}

export const CONTACT_FORM: FormDef = {
  id: 'contact',
  route: '/api/contact',
  takesFiles: false,
  fields: [
    { name: 'name', label: 'Name', required: true },
    { name: 'email', label: 'Email', required: true, kind: 'email' },
    { name: 'phone', label: 'Phone number' },
    {
      name: 'topic',
      label: "What's this about?",
      options: { valuation: 'Value my property', buysell: 'Buying or selling', other: 'Something else' },
    },
    { name: 'propertyTypes', label: 'Property type', kind: 'multi' },
    { name: 'message', label: 'Message', required: true, kind: 'long' },
  ],
  subject: (v) => `DIG website: enquiry from ${v.name}`,
  who: (v) => v.name || v.email,
};

export const VALUATION_FORM: FormDef = {
  id: 'valuation',
  route: '/api/valuation-request',
  takesFiles: true,
  fields: [
    { name: 'full_name', label: 'Full Name', required: true },
    { name: 'email', label: 'Email', required: true, kind: 'email' },
    { name: 'phone', label: 'Phone' },
    { name: 'role', label: 'Role' },
    { name: 'goal', label: 'Goal' },
    { name: 'target_timeline', label: 'Target Timeline' },
    { name: 'property_address', label: 'Property Address', required: true },
    {
      name: 'asset_type',
      label: 'Property Type',
      options: {
        stnl: 'Single-Tenant Net Lease',
        multi_tenant: 'Multi-Tenant Center',
        strip: 'Strip Retail',
        mixed_use: 'Mixed-Use Retail',
        industrial: 'Industrial / Flex Income',
      },
    },
    { name: 'building_sf', label: 'Building Size (SF)' },
    { name: 'land_sf', label: 'Land Size (SF)' },
    { name: 'year_built', label: 'Year Built / Renovated' },
    { name: 'occupancy_pct', label: 'Occupancy (%)' },
    { name: 'current_noi', label: 'Current NOI ($)' },
    { name: 'gross_income', label: 'Annual Gross Income ($)' },
    { name: 'asking_price', label: 'Expected Value ($)' },
    { name: 'walt_years', label: 'WALT (Years)' },
    { name: 'top_tenant_name', label: 'Top Tenant Name' },
    { name: 'lease_expiration', label: 'Lease Expiration' },
    { name: 'tenant_count', label: 'Number of Tenants' },
    { name: 'rollover_24m', label: 'Rollover Within 24 Months (%)' },
    { name: 'risk_notes', label: 'Risks / Issues', kind: 'long' },
    { name: 'capex_24m', label: 'Recent CapEx (24 Months)' },
    { name: 'preferred_callback', label: 'Preferred Callback Window' },
    { name: 'consent', label: 'Consent', required: true, kind: 'checkbox' },
  ],
  subject: (v) => `DIG website: valuation request for ${v.property_address}`,
  who: (v) => v.full_name || v.email,
};

export const SIGNUP_FORM: FormDef = {
  id: 'signup',
  route: '/api/signup',
  takesFiles: false,
  fields: [{ name: 'email', label: 'Email', required: true, kind: 'email' }],
  subject: () => 'DIG website: new-listings sign-up',
  who: (v) => v.email,
};

const CONSENT_LINE = 'Agreed to receive valuation communications and follow-up advisory messages.';

export type FieldReason = 'required' | 'too_long' | 'bad_email';

export function capOf(field: FieldDef): number {
  return field.kind === 'long' ? LONG_CAP : field.kind === 'multi' ? ONE_LINE_CAP * 4 : ONE_LINE_CAP;
}

export interface FieldsRead {
  values: Record<string, string> | null;
  field?: string;
  reason?: FieldReason;
}

export function readFields(def: FormDef, formData: FormData): FieldsRead {
  const values: Record<string, string> = {};
  for (const field of def.fields) {
    let value: string;
    if (field.kind === 'multi') {
      value = formData
        .getAll(field.name)
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => toOneLine(entry))
        .filter(Boolean)
        .join(', ');
    } else {
      const raw = formData.get(field.name);
      value = typeof raw === 'string' ? raw.trim() : '';
    }

    if (field.kind === 'checkbox') {
      value = value ? CONSENT_LINE : '';
    } else {
      if (value.length > capOf(field)) return { values: null, field: field.name, reason: 'too_long' };
      if (field.kind !== 'long') value = toOneLine(value);
    }

    if (field.required && !value) return { values: null, field: field.name, reason: 'required' };
    if (field.kind === 'email' && value && !isEmailShape(value)) {
      return { values: null, field: field.name, reason: 'bad_email' };
    }
    if (value) values[field.name] = value;
  }
  return { values };
}

export function fieldProblemWords(def: FormDef, field: string, reason: FieldReason): string {
  const spec = def.fields.find((f) => f.name === field);
  const label = spec?.label ?? field;
  if (reason === 'bad_email') return 'Please check your email address: it should look like name@example.com.';
  if (reason === 'required' && spec?.kind === 'checkbox') return 'Please tick the box to agree before sending.';
  if (reason === 'required') return `Please fill in "${label}".`;
  const cap = spec ? capOf(spec) : ONE_LINE_CAP;
  return `"${label}" is too long (${cap.toLocaleString('en-US')} characters at most). Please shorten it.`;
}

export function pacificTime(when: Date): string {
  const text = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(when);
  return `${text} Pacific`;
}

export function composeText(def: FormDef, values: Record<string, string>, sentFrom: string, when: Date): string {
  const lines = [`Reply to this email to answer ${toOneLine(def.who(values))} directly.`, ''];
  for (const field of def.fields) {
    const value = values[field.name];
    if (!value) continue;
    const shown = field.options?.[value] ?? value;
    lines.push(`${field.label}: ${shown}`);
  }
  lines.push('', `Sent from ${sentFrom} at ${pacificTime(when)}`);
  return lines.join('\n');
}

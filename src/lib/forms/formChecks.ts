
export const ONE_LINE_CAP = 200;
export const LONG_CAP = 5000;

export const MAX_FILE_BYTES_TOTAL = 4_000_000;

export const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'jpg', 'jpeg', 'png'] as const;
const ALLOWED_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/csv',
  'image/jpeg',
  'image/png',
]);

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

const LINE_BREAKS_AND_CONTROLS = new RegExp('[\\u0000-\\u001f\\u007f\\u2028\\u2029]+', 'g');

export function toOneLine(value: string): string {
  return value.replace(LINE_BREAKS_AND_CONTROLS, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function isEmailShape(value: string): boolean {
  return /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;.]+$/.test(value);
}

export function isEmptyFilePart(file: File): boolean {
  return file.name === '' && file.size === 0;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export type FileVerdict = 'ok' | 'too_large' | 'invalid_file';

export function judgeFiles(files: File[]): FileVerdict {
  for (const file of files) {
    const extension = extensionOf(file.name);
    if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) return 'invalid_file';
    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) return 'invalid_file';
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  return total > MAX_FILE_BYTES_TOTAL ? 'too_large' : 'ok';
}

export function safeFilename(name: string): string {
  const base = toOneLine(name.split(/[\\/]/).pop() ?? '');
  return (base || 'attachment').slice(0, 100);
}

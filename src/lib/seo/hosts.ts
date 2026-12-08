
export const INDEXABLE_HOSTS = ['duonginvestmentgroup.com', 'www.duonginvestmentgroup.com'] as const;

export const NOINDEX_HEADER = { key: 'X-Robots-Tag', value: 'noindex' } as const;

export function normalizeHost(host: string | null | undefined): string {
  return String(host ?? '')
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');
}

export function isIndexableHost(host: string | null | undefined): boolean {
  return (INDEXABLE_HOSTS as readonly string[]).includes(normalizeHost(host));
}


export const LISTINGS_SITEMAP_PATH = '/sitemap-listings.xml';

export function sitemapEntryUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  }
  return parsed.href;
}

export function sitemapSerialize<T extends { url: string }>(item: T): T {
  return { ...item, url: sitemapEntryUrl(item.url) };
}

function origin(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, '');
}

export function servicePageUrls(siteUrl: string, slugs: readonly string[]): string[] {
  return slugs.map((slug) => `${origin(siteUrl)}/services/${encodeURIComponent(slug)}`);
}

export function listingPageUrls(siteUrl: string, ids: readonly string[]): string[] {
  return ids
    .filter((id) => typeof id === 'string' && id.trim() !== '')
    .map((id) => `${origin(siteUrl)}/properties/${encodeURIComponent(id)}`);
}

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function urlsetXml(urls: readonly string[]): string {
  const entries = urls.map((url) => `  <url><loc>${xmlEscape(url)}</loc></url>`).join('\n');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    (entries ? `${entries}\n` : '') +
    '</urlset>\n'
  );
}

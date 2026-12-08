const PRODUCTION_SITE_URL = 'https://duonginvestmentgroup.com';
const LOCAL_DEV_SITE_URL = 'http://localhost:3000';

export const PRODUCTION_SITE_HOSTS = [
  'duonginvestmentgroup.com',
  'www.duonginvestmentgroup.com',
  'duong-redesign.vercel.app',
] as const;

export function resolveSiteUrl(requestOrigin?: string): string {
  const configured = import.meta.env.PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (configured) return configured;

  if (import.meta.env.DEV) {
    const origin = requestOrigin?.replace(/\/$/, '');
    if (origin) return origin;
    return LOCAL_DEV_SITE_URL;
  }

  return PRODUCTION_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();

export const SITE_NAME = 'Duong Investment Group';
export const SITE_LEGAL_NAME = 'Duong Investment Group';
export const SITE_TAGLINE =
  'National retail and industrial investment sales with Marcus & Millichap platform reach and senior-led execution.';

export const DEFAULT_DESCRIPTION =
  'Duong Investment Group represents owners selling retail and industrial investment properties nationwide—from broker opinion of value through close, with Marcus & Millichap buyer distribution.';

export const DEFAULT_OG_IMAGE_PATH = '/images/og/dig-social-card.jpg';

export function organizationForSite(siteUrl: string) {
  return {
    name: SITE_NAME,
    legalName: SITE_LEGAL_NAME,
    url: siteUrl,
    logo: `${siteUrl}/favicon.svg`,
    telephone: '+1-949-350-5431',
    email: 'ron.duong@marcusmillichap.com',
    address: {
      streetAddress: '19800 MacArthur Blvd, Suite 150',
      addressLocality: 'Irvine',
      addressRegion: 'CA',
      postalCode: '92612',
      addressCountry: 'US',
    },
    sameAs: ['https://www.marcusmillichap.com'],
    areaServed: 'United States',
  } as const;
}

export const ORGANIZATION = organizationForSite(SITE_URL);

export const GA_MEASUREMENT_ID = import.meta.env.PUBLIC_GA_MEASUREMENT_ID ?? '';

export function absoluteUrl(path: string, requestOrigin?: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = resolveSiteUrl(requestOrigin);
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function canonicalUrl(path: string, requestOrigin?: string): string {
  const url = absoluteUrl(path, requestOrigin);
  return url.endsWith('/') && path !== '/' ? url.slice(0, -1) : url;
}

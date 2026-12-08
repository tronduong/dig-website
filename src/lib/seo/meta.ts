import { careerVolumeText } from '../../data/digStats';
import { DEFAULT_DESCRIPTION, SITE_NAME } from './site';

export interface PageSeo {
  title: string;
  description: string;
  canonicalPath: string;
  ogImage?: string;
  noindex?: boolean;
}

export function pageTitle(segment: string): string {
  return `${segment} | ${SITE_NAME}`;
}

export const STATIC_PAGE_SEO: Record<string, Omit<PageSeo, 'canonicalPath'> & { canonicalPath: string }> = {
  '/': {
    title: 'Retail & Industrial Investment Sales | Duong Investment Group',
    description:
      `National retail and industrial investment sales for owners: ${careerVolumeText}+ career volume, Marcus & Millichap platform reach, and senior-led execution from broker opinion of value through close.`,
    canonicalPath: '/',
  },
  '/about': {
    title: pageTitle('About M&M'),
    description:
      'Principal-led retail and industrial investment sales with national reach. Learn how Duong Investment Group pairs Marcus & Millichap distribution with senior execution.',
    canonicalPath: '/about',
  },
  '/contact': {
    title: pageTitle('Contact'),
    description:
      'Contact Duong Investment Group in Irvine, CA for broker opinions of value, dispositions, acquisitions, and buyer-list registration on national retail and industrial assets.',
    canonicalPath: '/contact',
  },
  '/team': {
    title: pageTitle('Our Team'),
    description:
      'Meet the Duong Investment Group senior advisors, national retail and industrial investment sales specialists with Marcus & Millichap platform support.',
    canonicalPath: '/team',
  },
  '/properties': {
    title: pageTitle('Exclusive Listings'),
    description:
      'Browse current retail and industrial investment listings marketed by Duong Investment Group: net lease, multi-tenant, and shopping center assets nationwide.',
    canonicalPath: '/properties',
  },
  '/services': {
    title: pageTitle('Our Services'),
    description:
      'Investment sales services for retail owners: multi-tenant dispositions, single-tenant net lease sales, shopping center advisory, and 1031 exchange buyer representation.',
    canonicalPath: '/services',
  },
  '/faq': {
    title: pageTitle('FAQ'),
    description:
      'Answers to the questions we hear most on retail and industrial investment sales, valuation, markets, and OM access, organized by topic.',
    canonicalPath: '/faq',
  },
  '/legal': {
    title: pageTitle('Privacy Policy & Terms of Service'),
    description: 'Privacy policy, terms of use, and cookie disclosures for duonginvestmentgroup.com.',
    canonicalPath: '/legal',
    noindex: true,
  },
};

export function seoForStaticPath(path: string): PageSeo {
  const entry = STATIC_PAGE_SEO[path];
  if (entry) return entry;
  return {
    title: pageTitle('Duong Investment Group'),
    description: DEFAULT_DESCRIPTION,
    canonicalPath: path,
  };
}

import type { PageFAQItem } from '../../data/pageTopicFaqs';
import type { Listing } from '../listingTypes';
import type { Service } from '../../data/services';
import {
  ORGANIZATION,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  canonicalUrl,
} from './site';

export type JsonLd = Record<string, unknown>;

function withContext(type: string, payload: Record<string, unknown>): JsonLd {
  return { '@context': 'https://schema.org', '@type': type, ...payload };
}

export function organizationSchema(): JsonLd {
  return withContext('RealEstateAgent', {
    '@id': `${SITE_URL}/#organization`,
    name: ORGANIZATION.name,
    legalName: ORGANIZATION.legalName,
    url: ORGANIZATION.url,
    logo: ORGANIZATION.logo,
    image: ORGANIZATION.logo,
    telephone: ORGANIZATION.telephone,
    email: ORGANIZATION.email,
    address: {
      '@type': 'PostalAddress',
      ...ORGANIZATION.address,
    },
    areaServed: ORGANIZATION.areaServed,
    sameAs: ORGANIZATION.sameAs,
    parentOrganization: {
      '@type': 'Organization',
      name: 'Marcus & Millichap',
      url: 'https://www.marcusmillichap.com',
    },
    knowsAbout: [
      'Retail investment sales',
      'Single-tenant net lease dispositions',
      'Shopping center advisory',
      '1031 exchange buyer representation',
      'Commercial real estate brokerage',
    ],
  });
}

export function websiteSchema(): JsonLd {
  return withContext('WebSite', {
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    publisher: { '@id': `${SITE_URL}/#organization` },
    inLanguage: 'en-US',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/properties?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  });
}

export function webPageSchema(input: {
  name: string;
  description: string;
  path: string;
}): JsonLd {
  return withContext('WebPage', {
    '@id': `${canonicalUrl(input.path)}#webpage`,
    name: input.name,
    description: input.description,
    url: canonicalUrl(input.path),
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organization` },
    inLanguage: 'en-US',
  });
}

export function breadcrumbSchema(
  items: { name: string; path: string }[],
): JsonLd {
  return withContext('BreadcrumbList', {
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  });
}

export function faqPageSchema(faqs: PageFAQItem[]): JsonLd | null {
  if (!faqs.length) return null;
  return withContext('FAQPage', {
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  });
}

export function serviceSchema(service: Service, path: string): JsonLd {
  return withContext('Service', {
    '@id': `${canonicalUrl(path)}#service`,
    name: service.title,
    description: service.desc,
    provider: { '@id': `${SITE_URL}/#organization` },
    areaServed: 'United States',
    serviceType: service.title,
    url: canonicalUrl(path),
  });
}

export type ListingSchemaInput = Pick<Listing, 'description' | 'image' | 'address' | 'location'> &
  Partial<Pick<Listing, 'listed' | 'gla' | 'type'>> & {
  price: Listing['price'] | string;
  status: Listing['status'] | 'Sold';
};

/**
 * Splits "901 E. Imperial Highway, La Habra, CA 90631" into street, city, state and ZIP.
 * Only splits when the text has exactly that shape and the city and state match the listing's
 * location ("La Habra, CA"). Otherwise the address is left as it was.
 */
export function listingPostalAddress(address: string, location: string): Record<string, unknown> {
  const unsplit = {
    '@type': 'PostalAddress',
    streetAddress: address,
    addressLocality: location,
    addressCountry: 'US',
  };
  const m = address.match(/^(.+?),\s*([^,]+?),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
  const loc = location.match(/^([^,]+?),\s*([A-Z]{2})$/);
  if (!m || !loc) return unsplit;
  const [, street, city, state, zip] = m;
  if (city.trim() !== loc[1].trim() || state !== loc[2]) return unsplit;
  return {
    '@type': 'PostalAddress',
    streetAddress: street.trim(),
    addressLocality: city.trim(),
    addressRegion: state,
    postalCode: zip,
    addressCountry: 'US',
  };
}

export function realEstateListingSchema(
  property: ListingSchemaInput,
  path: string,
  listingTitle: string,
): JsonLd {
  const availability =
    property.status === 'Closed' || property.status === 'Sold'
      ? 'https://schema.org/SoldOut'
      : property.status === 'In Escrow'
        ? 'https://schema.org/LimitedAvailability'
        : 'https://schema.org/InStock';

  const price = property.price === null || property.price === undefined ? {} : { price: property.price };

  return withContext('RealEstateListing', {
    '@id': `${canonicalUrl(path)}#listing`,
    name: listingTitle,
    description: property.description.slice(0, 500),
    url: canonicalUrl(path),
    image: absoluteUrl(property.image),
    address: listingPostalAddress(property.address, property.location),
    ...(property.listed ? { datePosted: property.listed } : {}),
    ...(typeof property.gla === 'number'
      ? { floorSize: { '@type': 'QuantitativeValue', value: property.gla, unitCode: 'FTK' } }
      : {}),
    ...(property.type ? { additionalType: property.type } : {}),
    offers: {
      '@type': 'Offer',
      ...price,
      priceCurrency: 'USD',
      availability,
      seller: { '@id': `${SITE_URL}/#organization` },
    },
  });
}

export function itemListSchema(input: {
  name: string;
  description: string;
  path: string;
  items: { name: string; url: string }[];
}): JsonLd {
  return withContext('ItemList', {
    name: input.name,
    description: input.description,
    url: canonicalUrl(input.path),
    numberOfItems: input.items.length,
    itemListElement: input.items.slice(0, 50).map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url.startsWith('http') ? item.url : canonicalUrl(item.url),
    })),
  });
}

export function personSchema(input: {
  name: string;
  jobTitle: string;
  image: string;
  description: string;
  url: string;
}): JsonLd {
  return withContext('Person', {
    name: input.name,
    jobTitle: input.jobTitle,
    image: absoluteUrl(input.image),
    description: input.description,
    url: input.url,
    worksFor: { '@id': `${SITE_URL}/#organization` },
  });
}

export function globalSchemaGraph(): JsonLd[] {
  return [organizationSchema(), websiteSchema()];
}

export function mergeSchemaGraph(...groups: (JsonLd | JsonLd[] | null | undefined)[]): JsonLd[] {
  const flat: JsonLd[] = [];
  for (const group of groups) {
    if (!group) continue;
    if (Array.isArray(group)) flat.push(...group.filter(Boolean));
    else flat.push(group);
  }
  return flat;
}

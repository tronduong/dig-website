export const prerender = false;

import type { APIRoute } from 'astro';
import { LISTINGS_CACHE_CONTROL, shownListings } from '../lib/listings';
import { absoluteUrl } from '../lib/seo/site';
import { listingPageUrls, urlsetXml } from '../lib/sitemap';

export const GET: APIRoute = ({ url }) => {
  const headers = new Headers();
  headers.set('Cache-Control', LISTINGS_CACHE_CONTROL);

  const listings = shownListings();

  const site = absoluteUrl('/', url.origin).replace(/\/$/, '');
  headers.set('Content-Type', 'application/xml; charset=utf-8');
  return new Response(urlsetXml(listingPageUrls(site, listings.map((listing) => listing.id))), {
    status: 200,
    headers,
  });
};

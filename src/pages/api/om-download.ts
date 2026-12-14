import type { APIRoute } from 'astro';
import { loadServerEnv } from '../../lib/loadServerEnv';
import { handleOmDownload, omMethodNotAllowed } from '../../lib/forms/omRoute';

loadServerEnv();

export const prerender = false;

export const POST: APIRoute = ({ request }) => handleOmDownload(request);

export const ALL: APIRoute = () => omMethodNotAllowed();

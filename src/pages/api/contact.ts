import type { APIRoute } from 'astro';
import { loadServerEnv } from '../../lib/loadServerEnv';
import { CONTACT_FORM } from '../../lib/forms/formDefs';
import { handleFormRequest, methodNotAllowed } from '../../lib/forms/formRoute';

loadServerEnv();

export const prerender = false;

export const POST: APIRoute = ({ request }) => handleFormRequest(CONTACT_FORM, request);

export const ALL: APIRoute = () => methodNotAllowed();

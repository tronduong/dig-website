import { isSameOrigin } from './formChecks';
import { pacificTime } from './formDefs';
import { writeFormLog } from './formLog';
import { sendEmail } from './formSend';
import { readFormSettings } from './formSettings';
import { composeOmText, createRateLimiter, joinName, omSubject, readOmRequest } from '../omGate';
import { shownListing } from '../listings';
import { splitListingTitle } from '../listingTitle';
import { readAttributionFields, readPageUrl, withAttributionLines } from '../attribution';
import { buildLeadRecord, storeLead } from './leadStore';

const ROUTE = '/api/om-download';
const perVisitor = createRateLimiter(30, 10 * 60 * 1000);
const overall = createRateLimiter(300, 60 * 60 * 1000);

function answer(status: number, body: { ok: boolean; error?: string; field?: string }): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export function omMethodNotAllowed(): Response {
  return new Response(JSON.stringify({ ok: false, error: 'method_not_allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Allow: 'POST' },
  });
}

function visitorKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip') || 'unknown';
}

export async function handleOmDownload(request: Request): Promise<Response> {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  const end = (outcome: string, level: 'info' | 'error' = 'info', vendorStatus?: number) => {
    const fields = { route: ROUTE, requestId, outcome, durationMs: Date.now() - startedAt, ...(vendorStatus === undefined ? {} : { vendorStatus }) };
    if (level === 'error') writeFormLog('error', { ...fields, event: 'error' });
    writeFormLog('info', { ...fields, event: 'end' });
  };
  try {
    if (!isSameOrigin(request)) {
      end('forbidden');
      return answer(403, { ok: false, error: 'forbidden' });
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      end('invalid');
      return answer(400, { ok: false, error: 'invalid' });
    }

    const read = readOmRequest(formData);
    if (read.kind === 'bot') {
      end('honeypot');
      return answer(200, { ok: true });
    }
    if (read.kind === 'invalid') {
      end('invalid');
      return answer(400, { ok: false, error: 'invalid', field: read.field });
    }

    const listing = shownListing(read.lead.listingId);
    if (!listing) {
      end('invalid');
      return answer(400, { ok: false, error: 'invalid', field: 'listing_id' });
    }

    if (!perVisitor.allow(visitorKey(request)) || !overall.allow('all')) {
      end('rate_limited');
      return answer(429, { ok: false, error: 'rate_limited' });
    }

    const { settings, missing } = readFormSettings();
    if (missing.filter((name) => name !== 'TURNSTILE_SECRET_KEY').length > 0) {
      end('not_configured', 'error');
      return answer(503, { ok: false, error: 'not_configured' });
    }

    const url = new URL(request.url);
    const name = splitListingTitle(listing.title).head;
    const attribution = readAttributionFields(formData);
    const pageUrl = `${url.origin}/properties/${listing.id}`;
    const sent = await sendEmail({
      apiKey: settings.resendApiKey,
      from: settings.sender,
      to: settings.leadInbox,
      replyTo: read.lead.email,
      subject: omSubject(read.lead.name, read.lead.role, read.lead.email, name, listing.location),
      text: withAttributionLines(
        composeOmText(read.lead, { name: `${name}, ${listing.location}`, address: listing.address, pageUrl }, pacificTime(new Date())),
        attribution,
      ),
    });
    if (!sent.ok) {
      end('send_failed', 'error', sent.status);
      return answer(502, { ok: false, error: 'send_failed' });
    }
    await storeLead(
      buildLeadRecord(
        {
          formType: 'om_download',
          firstName: read.lead.first,
          lastName: read.lead.last,
          fullName: read.lead.name ?? joinName(read.lead.first, read.lead.last),
          email: read.lead.email,
          phone: '',
          role: read.lead.role,
          listingId: listing.id,
          listingName: `${name}, ${listing.location}`,
          propertyAddress: listing.address,
          topic: '',
          pageUrl: readPageUrl(formData) || pageUrl,
          attribution,
        },
        requestId,
      ),
      { route: ROUTE, requestId },
    );
    end('ok');
    return answer(200, { ok: true });
  } catch {
    end('unexpected', 'error');
    return answer(500, { ok: false, error: 'server_error' });
  }
}

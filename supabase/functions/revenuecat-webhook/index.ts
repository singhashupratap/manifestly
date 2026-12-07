// Supabase Edge Function: receives RevenueCat webhooks and records every purchase,
// renewal, cancellation and expiry in `subscription_events` / `subscriptions`, so revenue
// can be analysed with SQL next to the app's own data.
//
// Deploy:  npx supabase functions deploy revenuecat-webhook --no-verify-jwt
// Secret:  npx supabase secrets set REVENUECAT_WEBHOOK_SECRET=<long random string>
// RevenueCat -> Project -> Integrations -> Webhooks:
//   URL:                  https://<project-ref>.supabase.co/functions/v1/revenuecat-webhook
//   Authorization header: Bearer <the same random string>
import { createClient } from 'npm:@supabase/supabase-js@2';

interface RevenueCatEvent {
  id: string;
  type: string;
  app_user_id: string;
  original_app_user_id?: string;
  product_id?: string | null;
  period_type?: string | null;
  store?: string | null;
  environment?: string | null;
  country_code?: string | null;
  currency?: string | null;
  price?: number | null;
  price_in_purchased_currency?: number | null;
  purchased_at_ms?: number | null;
  expiration_at_ms?: number | null;
  event_timestamp_ms?: number | null;
  transferred_to?: string[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const iso = (ms: number | null | undefined) => (typeof ms === 'number' ? new Date(ms).toISOString() : null);

/** Subscription status after an event; null leaves the subscription row unchanged. */
function statusFor(e: RevenueCatEvent): string | null {
  switch (e.type) {
    case 'INITIAL_PURCHASE':
    case 'RENEWAL':
    case 'UNCANCELLATION':
    case 'PRODUCT_CHANGE':
    case 'SUBSCRIPTION_EXTENDED':
      return e.period_type === 'TRIAL' ? 'trial' : 'active';
    case 'CANCELLATION':
      return 'cancelled';
    case 'BILLING_ISSUE':
      return 'billing_issue';
    case 'EXPIRATION':
      return 'expired';
    default:
      return null; // TEST, NON_RENEWING_PURCHASE (theme packs), TRANSFER, SUBSCRIPTION_PAUSED...
  }
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  if (!secret) return new Response('Webhook secret not configured', { status: 500 });
  const header = req.headers.get('Authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '');
  if (!safeEqual(token, secret)) return new Response('Unauthorized', { status: 401 });

  let event: RevenueCatEvent;
  try {
    const body = await req.json();
    event = body.event;
    if (!event?.id || !event.type || !event.app_user_id) throw new Error('missing fields');
  } catch {
    return new Response('Bad payload', { status: 400 });
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  // Prefer the Supabase user id when the buyer purchased anonymously and signed in later.
  const appUserId = [event.app_user_id, event.original_app_user_id].find((id) => id && UUID_RE.test(id)) ?? event.app_user_id;
  const userId = UUID_RE.test(appUserId) ? appUserId : null;
  const eventAt = iso(event.event_timestamp_ms) ?? iso(event.purchased_at_ms) ?? new Date().toISOString();

  const { error: logError } = await admin.from('subscription_events').upsert(
    {
      id: event.id,
      type: event.type,
      app_user_id: appUserId,
      user_id: userId,
      product_id: event.product_id ?? null,
      period_type: event.period_type ?? null,
      store: event.store ?? null,
      environment: event.environment ?? null,
      country_code: event.country_code ?? null,
      currency: event.currency ?? null,
      price: event.price_in_purchased_currency ?? null,
      price_usd: event.price ?? null,
      event_at: eventAt,
      expires_at: iso(event.expiration_at_ms),
      raw: event,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  );
  if (logError) return new Response(logError.message, { status: 500 }); // RevenueCat retries on 5xx.

  const status = statusFor(event);
  const { data: existing } = status
    ? await admin.from('subscriptions').select('first_purchase_at, last_event_at').eq('app_user_id', appUserId).maybeSingle()
    : { data: null };
  const isStale = existing?.last_event_at != null && new Date(existing.last_event_at) > new Date(eventAt);
  if (status && !isStale) {
    const { error } = await admin.from('subscriptions').upsert(
      {
        app_user_id: appUserId,
        user_id: userId,
        product_id: event.product_id ?? null,
        store: event.store ?? null,
        status,
        period_type: event.period_type ?? null,
        environment: event.environment ?? null,
        country_code: event.country_code ?? null,
        expires_at: iso(event.expiration_at_ms),
        first_purchase_at: existing?.first_purchase_at ?? iso(event.purchased_at_ms) ?? eventAt,
        last_event_at: eventAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'app_user_id' },
    );
    if (error) return new Response(error.message, { status: 500 });
  }

  return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
});

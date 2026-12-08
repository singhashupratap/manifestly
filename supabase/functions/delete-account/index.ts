// Supabase Edge Function: permanently deletes the calling user's account.
// Deploy: supabase functions deploy delete-account
// The secret key is injected by Supabase (see secretKey()) and never ships in the app.
// Dashboard deploy: Edge Functions -> Deploy a new function -> Via Editor -> name `delete-account`.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Missing authorization' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = secretKey();
  if (!url || !serviceKey) {
    return json({ error: 'The server is missing its secret key. Add SERVICE_ROLE_KEY under Edge Functions -> Secrets.' }, 500);
  }

  // Resolve the caller from their own access token; never trust a user id from the request body.
  // Works with legacy JWT keys and the new sb_secret keys, with or without "Verify JWT".
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'Not authenticated' }, 401);
  const userId = userData.user.id;

  // Remove the user's cloud-backup files (photos, voice recordings). Database rows
  // (profile, backup) go with `on delete cascade`; analytics events keep no user id.
  const paths = await listAll(admin, 'user-media', userId);
  for (let i = 0; i < paths.length; i += 100) {
    await admin.storage.from('user-media').remove(paths.slice(i, i + 100));
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true }, 200);
});

/**
 * The project's secret (service-role) key. Supabase injects SUPABASE_SERVICE_ROLE_KEY for legacy
 * keys and SUPABASE_SECRET_KEYS (JSON) for the new sb_secret keys; SERVICE_ROLE_KEY is a manual
 * fallback you can add under Edge Functions -> Secrets.
 */
function secretKey(): string | null {
  const direct = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SERVICE_ROLE_KEY');
  if (direct) return direct;
  const many = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (many) {
    try {
      const parsed = JSON.parse(many) as Record<string, string>;
      const first = parsed.default ?? Object.values(parsed)[0];
      if (first) return first;
    } catch {
      // Not JSON: ignore.
    }
  }
  return null;
}

/** Every file path under a folder, including sub-folders (storage lists one level at a time). */
async function listAll(admin: ReturnType<typeof createClient>, bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error || !data || data.length === 0) break;
    for (const item of data) {
      const path = `${prefix}/${item.name}`;
      if (item.id === null) out.push(...(await listAll(admin, bucket, path)));
      else out.push(path);
    }
    if (data.length < 1000) break;
  }
  return out;
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

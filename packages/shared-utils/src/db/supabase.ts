// ==============================================================================
// XyraTech School ERP — Supabase Database Client Service
// Supabase PostgreSQL is the permanent source of truth for all ERP records.
// ==============================================================================

import { createClient, SupabaseClient } from '@supabase/supabase-js';

let adminClientInstance: SupabaseClient | null = null;
let publicClientInstance: SupabaseClient | null = null;

const DEFAULT_SUPABASE_URL = 'https://qimfuxzcsmynwypfwzwc.supabase.co';

/**
 * Server-only Admin Client.
 * Uses SUPABASE_SECRET_KEY (Service Role). Never expose to the browser!
 * Used for platform management, tenant provisioning, and server-side operations.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (adminClientInstance) return adminClientInstance;

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error(
      '[Supabase] SUPABASE_SECRET_KEY is missing in server environment. Cannot initialize Supabase Admin client.'
    );
  }

  adminClientInstance = createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return adminClientInstance;
}

/**
 * Public Client using VITE_SUPABASE_PUBLISHABLE_KEY.
 * Subject to Row Level Security (RLS) policies. Safe for browser/client use.
 */
export function getSupabasePublicClient(): SupabaseClient {
  if (publicClientInstance) return publicClientInstance;

  const url = process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!publishableKey) {
    throw new Error(
      '[Supabase] VITE_SUPABASE_PUBLISHABLE_KEY is missing. Cannot initialize public Supabase client.'
    );
  }

  publicClientInstance = createClient(url, publishableKey, {
    auth: {
      persistSession: true,
    },
  });

  return publicClientInstance;
}

/**
 * Creates a scoped Supabase client with the user's Bearer JWT.
 * Enforces user's tenant boundary and RLS rules automatically.
 */
export function createTenantClient(jwtToken: string): SupabaseClient {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

  return createClient(url, publishableKey, {
    global: {
      headers: {
        Authorization: `Bearer ${jwtToken}`,
      },
    },
    auth: {
      persistSession: false,
    },
  });
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PublicSitePayload } from '../src/types/cms.ts';
import { fetchPublicSiteWithClient } from '../src/lib/supabasePublic.ts';

export const SUPABASE_MEDIA_BUCKET = 'studio-media';

export function normalizeSupabaseUrl(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const resolvedUrl = normalizeSupabaseUrl(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
);
const resolvedAnonKey = String(
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
).trim();
const rawServiceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const resolvedServiceRoleKey =
  rawServiceKey && !rawServiceKey.startsWith('MY_') ? rawServiceKey : '';

export const supabaseAnon: SupabaseClient | null =
  resolvedUrl && resolvedAnonKey
    ? createClient(resolvedUrl, resolvedAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export const supabaseAdmin: SupabaseClient | null =
  resolvedUrl && resolvedServiceRoleKey
    ? createClient(resolvedUrl, resolvedServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseAnon);
}

export function hasSupabaseServiceRole(): boolean {
  return Boolean(supabaseAdmin);
}

export function getSupabaseHost(): string {
  if (!resolvedUrl) return '';
  try {
    return new URL(resolvedUrl).hostname;
  } catch {
    return '';
  }
}

export function getSupabasePublicUrl(): string {
  return resolvedUrl;
}

export async function fetchPublicSiteFromSupabase(): Promise<PublicSitePayload | null> {
  const client = supabaseAdmin || supabaseAnon;
  if (!client) return null;
  return fetchPublicSiteWithClient(client);
}

export async function uploadBufferToSupabaseStorage(
  buffer: Buffer,
  objectPath: string,
  contentType: string
): Promise<{ publicUrl: string; storagePath: string } | null> {
  if (!supabaseAdmin) return null;
  const { error } = await supabaseAdmin.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(objectPath, buffer, {
      contentType,
      upsert: true,
    });
  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }
  const { data } = supabaseAdmin.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(objectPath);
  return {
    publicUrl: data.publicUrl,
    storagePath: objectPath,
  };
}

export async function deleteFromSupabaseStorage(storagePath: string): Promise<void> {
  if (!supabaseAdmin || !storagePath) return;
  await supabaseAdmin.storage.from(SUPABASE_MEDIA_BUCKET).remove([storagePath]);
}

import { createClient } from '@supabase/supabase-js';
import { fetchPublicSiteWithClient } from '../../src/lib/supabasePublic.ts';

const DEFAULT_PUBLIC_SUPABASE_URL = 'https://qyqsaltqrpdckhewipjp.supabase.co';
const DEFAULT_PUBLIC_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5cXNhbHRxcnBkY2toZXdpcGpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NTgxMTUsImV4cCI6MjExMjIzNDExNX0.0cIH0ySQHMOVSNf8rJtyFwkzJ-78KyGZWACiePIn1BU';

function normalizeSupabaseUrl(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

interface ServerlessRequest {
  method?: string;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const url = normalizeSupabaseUrl(
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_PUBLIC_SUPABASE_URL
    );
    const key = String(
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        process.env.VITE_SUPABASE_ANON_KEY ||
        DEFAULT_PUBLIC_SUPABASE_ANON_KEY
    ).trim();

    if (!url || !key) {
      res.status(500).json({ error: 'Supabase configuration is missing' });
      return;
    }

    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const payload = await fetchPublicSiteWithClient(client);
    if (!payload) {
      res.status(404).json({ error: 'Studio site content not found' });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.status(200).json(payload);
  } catch (err) {
    console.error('Vercel /api/public/site error:', err);
    res.status(500).json({ error: 'Unable to load website content' });
  }
}

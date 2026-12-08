import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { MediaBucket } from '../src/types/cms.ts';
import {
  deleteFromSupabaseStorage,
  hasSupabaseServiceRole,
  uploadBufferToSupabaseStorage,
} from './supabase.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export const ALLOWED_BUCKETS: MediaBucket[] = [
  'brand',
  'website',
  'services',
  'gallery',
  'training',
  'thumbnails',
];

export interface StoredMediaResult {
  filename: string;
  bucket: MediaBucket;
  publicUrl: string;
  storageProvider: 'local' | 'supabase';
  storagePath: string;
}

export function ensureUploadBuckets(): void {
  for (const b of ALLOWED_BUCKETS) {
    const dir = path.join(UPLOADS_DIR, b);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function sanitizeBucket(raw?: string): MediaBucket {
  return ALLOWED_BUCKETS.includes(raw as MediaBucket) ? (raw as MediaBucket) : 'gallery';
}

export function isSupabaseStorageConfigured(): boolean {
  return hasSupabaseServiceRole();
}

/**
 * Abstraction layer for saving uploaded media buffers.
 * Uses Supabase Storage bucket `studio-media` when SUPABASE_SERVICE_ROLE_KEY is configured,
 * and falls back cleanly to local disk storage under /uploads/<bucket>/<uuid>.<ext>.
 */
export async function saveMediaBuffer(
  buffer: Buffer,
  ext: string,
  bucketInput?: string,
  contentType = 'application/octet-stream'
): Promise<StoredMediaResult> {
  const bucket = sanitizeBucket(bucketInput);
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const filename = `${crypto.randomUUID()}.${safeExt}`;
  const objectPath = `${bucket}/${filename}`;

  if (hasSupabaseServiceRole()) {
    try {
      const uploaded = await uploadBufferToSupabaseStorage(buffer, objectPath, contentType);
      if (uploaded) {
        return {
          filename,
          bucket,
          publicUrl: uploaded.publicUrl,
          storageProvider: 'supabase',
          storagePath: uploaded.storagePath,
        };
      }
    } catch (err) {
      console.warn('Supabase Storage upload unavailable, falling back to local disk:', err);
    }
  }

  ensureUploadBuckets();
  const bucketDir = path.resolve(UPLOADS_DIR, bucket);
  const resolvedDest = path.resolve(bucketDir, filename);

  if (!resolvedDest.startsWith(bucketDir + path.sep)) {
    throw new Error('Invalid upload destination path');
  }

  fs.writeFileSync(resolvedDest, buffer);

  return {
    filename,
    bucket,
    publicUrl: `/uploads/${bucket}/${filename}`,
    storageProvider: 'local',
    storagePath: objectPath,
  };
}

export function deleteLocalMediaByUrl(url: string): boolean {
  if (!url || !url.startsWith('/uploads/')) return false;
  const rel = url.slice('/uploads/'.length);
  const resolved = path.resolve(UPLOADS_DIR, rel);
  if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
    return true;
  }
  return false;
}

export async function deleteMediaAsset(
  url: string,
  storageProvider?: string,
  storagePath?: string
): Promise<void> {
  if (storageProvider === 'supabase' && storagePath && hasSupabaseServiceRole()) {
    await deleteFromSupabaseStorage(storagePath).catch(() => undefined);
  }
  deleteLocalMediaByUrl(url);
}

import React, { useEffect, useState } from 'react';
import { Copy, Trash2, Upload } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import { optimizeImageFile } from '../../../lib/imageOptimizer';
import type { MediaAsset, MediaBucket } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';

const BUCKETS: MediaBucket[] = [
  'website',
  'gallery',
  'services',
  'training',
  'thumbnails',
  'brand',
];

interface MediaLibraryPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function MediaLibraryPanel({ token, onNotify }: MediaLibraryPanelProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [bucketFilter, setBucketFilter] = useState<'all' | MediaBucket>('all');
  const [uploadBucket, setUploadBucket] = useState<MediaBucket>('website');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);

  const loadAssets = async () => {
    setLoading(true);
    try {
      const list = await adminFetch<MediaAsset[]>('/api/admin/media', token);
      setAssets(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load media library', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, [token]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      for (let i = 0; i < files.length; i++) {
        setProgress(`Optimizing & uploading ${i + 1}/${files.length}...`);
        const optimized = await optimizeImageFile(files[i]);
        await adminFetch('/api/admin/media/upload', token, {
          method: 'POST',
          body: JSON.stringify({
            ...optimized,
            bucket: uploadBucket,
            altText: files[i].name.replace(/\.[^/.]+$/, ''),
          }),
        });
      }
      await loadAssets();
      onNotify(`Uploaded ${files.length} optimized image${files.length > 1 ? 's' : ''}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Upload failed', true);
    } finally {
      setBusy(false);
      setProgress('');
      e.target.value = '';
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/media/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadAssets();
      onNotify('Media asset deleted.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onNotify('Image URL copied to clipboard.');
    } catch {
      onNotify(url);
    }
  };

  const filtered =
    bucketFilter === 'all' ? assets : assets.filter((a) => a.bucket === bucketFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">Media Library</h2>
          <p className="text-xs text-[#29292E]/60">
            Supports JPG, JPEG, PNG, and WebP with automatic image compression before upload.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={uploadBucket}
            onChange={(e) => setUploadBucket(e.target.value as MediaBucket)}
            aria-label="Target storage bucket"
            className="px-3 py-2 text-xs font-semibold border border-[#29292E]/15 rounded-md bg-white"
          >
            {BUCKETS.map((b) => (
              <option key={b} value={b}>
                Bucket: {b}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>{progress || 'Upload Images'}</span>
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={handleUpload}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-[#29292E]/10 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setBucketFilter('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
            bucketFilter === 'all' ? 'bg-[#29292E] text-white' : 'text-[#29292E]/70'
          }`}
        >
          All ({assets.length})
        </button>
        {BUCKETS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBucketFilter(b)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize ${
              bucketFilter === b ? 'bg-[#29292E] text-white' : 'text-[#29292E]/70'
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-[#29292E]/60 py-8">Loading media assets...</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#29292E]/10 rounded-xl p-10 text-center text-sm text-[#29292E]/60">
          No assets in this bucket yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((asset) => (
            <div
              key={asset.id}
              className="bg-white border border-[#29292E]/10 rounded-lg overflow-hidden flex flex-col"
            >
              <div className="aspect-square bg-[#F5F5F7] overflow-hidden relative">
                {asset.mimeType?.startsWith('video/') ? (
                  <>
                    <video
                      src={`${asset.url}#t=0.1`}
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-cover bg-[#19191E]"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[#19191E]/85 text-white rounded">
                      Video
                    </span>
                  </>
                ) : (
                  <img
                    src={asset.url}
                    alt={asset.altText || asset.originalName}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#29292E] truncate">
                    {asset.originalName}
                  </p>
                  <p className="text-[11px] text-[#29292E]/55">
                    {asset.bucket}
                    {asset.sizeBytes > 0 ? ` · ${Math.round(asset.sizeBytes / 1024)} KB` : ''}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#29292E]/8">
                  <button
                    type="button"
                    onClick={() => copyUrl(asset.url)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#29292E]/75 hover:text-[#F000A8]"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy URL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(asset)}
                    aria-label={`Delete ${asset.originalName}`}
                    className="p-1 text-[#29292E]/55 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Media Asset"
        message={`Delete "${deleteTarget?.originalName}" from media storage? Any page or gallery item referencing it will show a fallback frame until updated.`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Check, Upload, X } from 'lucide-react';
import { adminFetch } from '../../lib/api';
import { optimizeImageFile } from '../../lib/imageOptimizer';
import type { MediaAsset, MediaBucket } from '../../types/cms';

interface MediaPickerModalProps {
  open: boolean;
  token: string;
  defaultBucket?: MediaBucket;
  onSelect: (url: string) => void;
  onClose: () => void;
}

export function MediaPickerModal({
  open,
  token,
  defaultBucket = 'website',
  onSelect,
  onClose,
}: MediaPickerModalProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    adminFetch<MediaAsset[]>('/api/admin/media', token)
      .then((list) => {
        const safeList = Array.isArray(list) ? list : [];
        setAssets(safeList.filter((a) => !a.mimeType || a.mimeType.startsWith('image/')));
        setError('');
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load media'))
      .finally(() => setLoading(false));
  }, [open, token]);

  if (!open) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const optimized = await optimizeImageFile(file);
      const uploaded = await adminFetch<MediaAsset>('/api/admin/media/upload', token, {
        method: 'POST',
        body: JSON.stringify({
          ...optimized,
          bucket: defaultBucket,
          altText: file.name.replace(/\.[^/.]+$/, ''),
        }),
      });
      setAssets((prev) => [uploaded, ...prev]);
      onSelect(uploaded.url);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose or upload image"
    >
      <div className="bg-white rounded-xl border border-[#29292E]/10 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-[#29292E]/10 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#29292E]">Media Library Picker</h3>
            <p className="text-xs text-[#29292E]/60">
              Select an existing studio asset or upload a new JPG, PNG, or WebP image.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Optimizing & Uploading...' : 'Upload New Image'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploading}
                onChange={handleUpload}
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media picker"
              className="w-9 h-9 rounded-md bg-[#F5F5F7] hover:bg-[#29292E]/10 flex items-center justify-center text-[#29292E]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <p className="text-sm text-[#29292E]/60 py-10 text-center">Loading media library...</p>
          ) : assets.length === 0 ? (
            <p className="text-sm text-[#29292E]/60 py-10 text-center">
              No media assets uploaded yet. Upload your first image above.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelect(asset.url);
                    onClose();
                  }}
                  className="group text-left border border-[#29292E]/10 hover:border-[#F000A8] rounded-lg overflow-hidden bg-[#F5F5F7] transition-colors"
                >
                  <div className="aspect-square relative overflow-hidden">
                    <img
                      src={asset.url}
                      alt={asset.altText || asset.originalName}
                      className="w-full h-full object-cover"
                    />
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-black/35 flex items-center justify-center">
                      <span className="w-9 h-9 rounded-full bg-[#F000A8] text-white flex items-center justify-center">
                        <Check className="w-4 h-4" />
                      </span>
                    </span>
                  </div>
                  <div className="p-2.5 bg-white">
                    <p className="text-xs font-medium text-[#29292E] truncate">
                      {asset.originalName}
                    </p>
                    <p className="text-[11px] text-[#29292E]/55">{asset.bucket}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

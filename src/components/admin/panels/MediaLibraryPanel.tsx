import React, { useEffect, useState } from 'react';
import { Copy, ImagePlus, Info, Trash2, Upload, X } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import { optimizeImageFile } from '../../../lib/imageOptimizer';
import type { GalleryImage, MediaAsset, MediaBucket } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';

const BUCKETS: MediaBucket[] = [
  'website',
  'gallery',
  'services',
  'training',
  'thumbnails',
  'brand',
];

const GALLERY_CATEGORIES = ['Makeup', 'Hair', 'Wigs', 'Braiding', 'Nails', 'Lashes', 'Brows'];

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

  const [publishTarget, setPublishTarget] = useState<MediaAsset | null>(null);
  const [publishTitle, setPublishTitle] = useState('');
  const [publishCategory, setPublishCategory] = useState('Makeup');
  const [publishShowOnHome, setPublishShowOnHome] = useState(true);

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
      onNotify(
        `Uploaded ${files.length} image${files.length > 1 ? 's' : ''}. Click "Add to Gallery" on any image or select it inside Hero Slides / Services.`
      );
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

  const openPublishModal = (asset: MediaAsset) => {
    const fallbackTitle = (asset.altText || asset.originalName || 'Studio Look')
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    setPublishTitle(fallbackTitle || 'Studio Look');
    setPublishCategory('Makeup');
    setPublishShowOnHome(true);
    setPublishTarget(asset);
  };

  const handlePublishToGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishTarget) return;
    const cleanTitle = publishTitle.trim() || 'Studio Look';
    setBusy(true);
    try {
      const created = await adminFetch<GalleryImage>('/api/admin/gallery', token, {
        method: 'POST',
        body: JSON.stringify({
          title: cleanTitle,
          description: '',
          category: publishCategory,
          mediaType: 'image',
          imageUrl: publishTarget.url,
          isFeatured: publishShowOnHome,
          showOnHome: publishShowOnHome,
          isPublished: true,
        }),
      });

      if (publishShowOnHome && created?.id) {
        const allGallery = await adminFetch<GalleryImage[]>('/api/admin/gallery', token);
        const existingHomeIds = (Array.isArray(allGallery) ? allGallery : [])
          .filter((g) => g.mediaType !== 'video' && g.showOnHome && g.id !== created.id)
          .sort((a, b) => {
            const ao = a.homeOrder > 0 ? a.homeOrder : 9999 + a.displayOrder;
            const bo = b.homeOrder > 0 ? b.homeOrder : 9999 + b.displayOrder;
            return ao - bo || a.displayOrder - b.displayOrder;
          })
          .map((g) => g.id);

        await adminFetch('/api/admin/gallery/reorder-home', token, {
          method: 'POST',
          body: JSON.stringify({ orderedIds: [created.id, ...existingHomeIds] }),
        });
      }

      setPublishTarget(null);
      onNotify(
        publishShowOnHome
          ? `Published "${cleanTitle}" to Gallery and Homepage Preview.`
          : `Published "${cleanTitle}" to Gallery.`
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not publish image to Gallery', true);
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

      <div className="flex items-start gap-2.5 bg-[#91D8F5]/15 border border-[#91D8F5]/60 rounded-lg px-4 py-3 text-xs text-[#29292E]/85">
        <Info className="w-4 h-4 text-[#29292E]/70 shrink-0 mt-0.5" />
        <p>
          Media Library stores reusable images for your studio. To show an image on the live website,
          click <strong>Add to Gallery</strong> on any photo below, or assign it inside{' '}
          <strong>Hero Slides</strong>, <strong>Services</strong>, <strong>Pages</strong>,{' '}
          <strong>Trending Styles</strong>, or <strong>CEO Profile</strong>.
        </p>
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
          {filtered.map((asset) => {
            const isVideo = asset.mimeType?.startsWith('video/');
            return (
              <div
                key={asset.id}
                className="bg-white border border-[#29292E]/10 rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-square bg-[#F5F5F7] overflow-hidden relative">
                  {isVideo ? (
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
                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#29292E] truncate">
                      {asset.originalName}
                    </p>
                    <p className="text-[11px] text-[#29292E]/55">
                      {asset.bucket}
                      {asset.sizeBytes > 0 ? ` · ${Math.round(asset.sizeBytes / 1024)} KB` : ''}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#29292E]/8 flex flex-col gap-2">
                    {!isVideo && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openPublishModal(asset)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded transition-colors"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Add to Gallery</span>
                      </button>
                    )}
                    <div className="flex items-center justify-between">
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
              </div>
            );
          })}
        </div>
      )}

      {publishTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add image to Gallery"
          onClick={() => !busy && setPublishTarget(null)}
        >
          <form
            onSubmit={handlePublishToGallery}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl border border-[#29292E]/15 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#29292E]/10 pb-3">
              <h3 className="text-sm font-semibold text-[#29292E]">Publish Image to Gallery</h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPublishTarget(null)}
                aria-label="Close dialog"
                className="p-1 text-[#29292E]/60 hover:text-[#29292E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={publishTarget.url}
                alt={publishTarget.originalName}
                className="w-16 h-16 rounded-lg object-cover border border-[#29292E]/10 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#29292E] truncate">
                  {publishTarget.originalName}
                </p>
                <p className="text-[11px] text-[#29292E]/60 truncate">{publishTarget.bucket}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1">
                Caption / Title
              </label>
              <input
                type="text"
                required
                value={publishTitle}
                onChange={(e) => setPublishTitle(e.target.value)}
                placeholder="e.g. Sleek HD Frontal Installation"
                className="w-full px-3 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1">
                Gallery Category
              </label>
              <select
                value={publishCategory}
                onChange={(e) => setPublishCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#29292E]/15 rounded-md bg-white"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#29292E] cursor-pointer">
              <input
                type="checkbox"
                checked={publishShowOnHome}
                onChange={(e) => setPublishShowOnHome(e.target.checked)}
                className="accent-[#F000A8] w-4 h-4 mt-0.5"
              />
              <span>
                <strong>Feature on Homepage Preview (3×2)</strong>
                <span className="block text-[11px] text-[#29292E]/60">
                  Places this photo in Homepage slot #1 in addition to the main Gallery page.
                </span>
              </span>
            </label>

            <div className="pt-3 border-t border-[#29292E]/10 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPublishTarget(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#F5F5F7] rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
              >
                {busy ? 'Publishing...' : 'Publish to Website'}
              </button>
            </div>
          </form>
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

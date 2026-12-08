import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Film,
  Image as ImageIcon,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import { optimizeImageFile } from '../../../lib/imageOptimizer';
import {
  isSupabaseBackendMode,
  uploadGalleryVideoViaSupabase,
} from '../../../lib/supabaseAdmin';
import type { GalleryImage, GalleryMediaType, MediaAsset } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';
import { MediaPickerModal } from '../MediaPickerModal';

const GALLERY_CATEGORIES = ['Makeup', 'Hair', 'Wigs', 'Braiding', 'Nails', 'Lashes', 'Brows'];

interface UploadedVideoResponse extends MediaAsset {
  storageProvider?: 'local' | 'supabase';
  storagePath?: string;
}

interface GalleryPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

function isDirectVideo(url?: string): boolean {
  if (!url) return false;
  const clean = url.trim().toLowerCase();
  return clean.startsWith('/uploads/') || /\.(mp4|webm|mov|m4v)(\?.*)?$/.test(clean);
}

export function GalleryPanel({ token, onNotify }: GalleryPanelProps) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [adminFilter, setAdminFilter] = useState<'all' | GalleryMediaType>('all');
  const [featureNewOnHome, setFeatureNewOnHome] = useState(true);

  const [editing, setEditing] = useState<Partial<GalleryImage> | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GalleryImage | null>(null);

  const loadGallery = async () => {
    setLoading(true);
    try {
      const list = await adminFetch<GalleryImage[]>('/api/admin/gallery', token);
      setImages(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load gallery', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGallery();
  }, [token]);

  const uploadVideoFile = async (file: File): Promise<UploadedVideoResponse> => {
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('Video file must be 50 MB or smaller.');
    }
    if (isSupabaseBackendMode()) {
      return uploadGalleryVideoViaSupabase(file, 'gallery');
    }
    const res = await fetch('/api/admin/media/upload-video', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
        'X-Bucket': 'gallery',
      },
      body: file,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return uploadGalleryVideoViaSupabase(file, 'gallery');
    }
    const data = (await res.json().catch(() => ({}))) as { error?: string } & UploadedVideoResponse;
    if (!res.ok) {
      throw new Error(data.error || `Video upload failed (${res.status})`);
    }
    return data;
  };

  const handleMultiPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      const createdIds: number[] = [];
      for (let i = 0; i < files.length; i++) {
        setUploadProgress(`Uploading photo ${i + 1} of ${files.length}...`);
        const optimized = await optimizeImageFile(files[i]);
        const media = await adminFetch<MediaAsset>('/api/admin/media/upload', token, {
          method: 'POST',
          body: JSON.stringify({
            ...optimized,
            bucket: 'gallery',
            altText: files[i].name.replace(/\.[^/.]+$/, ''),
          }),
        });
        const created = await adminFetch<GalleryImage>('/api/admin/gallery', token, {
          method: 'POST',
          body: JSON.stringify({
            title: files[i].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
            description: '',
            category: 'Makeup',
            mediaType: 'image',
            imageUrl: media.url,
            isFeatured: featureNewOnHome,
            showOnHome: featureNewOnHome,
            isPublished: true,
          }),
        });
        if (created?.id) createdIds.push(created.id);
      }

      if (featureNewOnHome && createdIds.length > 0) {
        const latest = await adminFetch<GalleryImage[]>('/api/admin/gallery', token);
        const existingHomeIds = (Array.isArray(latest) ? latest : [])
          .filter((g) => g.mediaType !== 'video' && g.showOnHome && !createdIds.includes(g.id))
          .sort((a, b) => {
            const ao = a.homeOrder > 0 ? a.homeOrder : 9999 + a.displayOrder;
            const bo = b.homeOrder > 0 ? b.homeOrder : 9999 + b.displayOrder;
            return ao - bo || a.displayOrder - b.displayOrder;
          })
          .map((g) => g.id);

        await adminFetch('/api/admin/gallery/reorder-home', token, {
          method: 'POST',
          body: JSON.stringify({ orderedIds: [...createdIds, ...existingHomeIds] }),
        });
      }

      await loadGallery();
      onNotify(
        featureNewOnHome
          ? `Uploaded ${files.length} photo${files.length > 1 ? 's' : ''} to Gallery & Homepage Preview.`
          : `Uploaded ${files.length} photo${files.length > 1 ? 's' : ''} to Gallery.`
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Upload failed', true);
    } finally {
      setBusy(false);
      setUploadProgress('');
      e.target.value = '';
    }
  };

  const handleQuickVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setUploadProgress(`Uploading video "${file.name}"...`);
    try {
      const uploaded = await uploadVideoFile(file);
      await adminFetch('/api/admin/gallery', token, {
        method: 'POST',
        body: JSON.stringify({
          title: file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
          description: '',
          category: 'Hair',
          mediaType: 'video',
          videoUrl: uploaded.url,
          imageUrl: '',
          storageProvider: uploaded.storageProvider || 'local',
          storagePath: uploaded.storagePath || '',
          isFeatured: false,
          showOnHome: false,
          isPublished: true,
        }),
      });
      await loadGallery();
      onNotify(`Uploaded video "${file.name}" to the Gallery.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Video upload failed', true);
    } finally {
      setBusy(false);
      setUploadProgress('');
      e.target.value = '';
    }
  };

  const handleFormVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setBusy(true);
    setUploadProgress(`Uploading "${file.name}"...`);
    try {
      const uploaded = await uploadVideoFile(file);
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              mediaType: 'video',
              videoUrl: uploaded.url,
              storageProvider: uploaded.storageProvider || 'local',
              storagePath: uploaded.storagePath || '',
              title:
                prev.title?.trim() ||
                file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
            }
          : prev
      );
      onNotify('Video uploaded cleanly. Save the entry to publish.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Video upload failed', true);
    } finally {
      setBusy(false);
      setUploadProgress('');
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    const isVideo = editing.mediaType === 'video';
    if (isVideo && !editing.videoUrl?.trim()) {
      onNotify('Please upload a video file or provide a valid video URL.', true);
      return;
    }
    if (!isVideo && !editing.imageUrl?.trim()) {
      onNotify('Please select or upload an image.', true);
      return;
    }

    setBusy(true);
    try {
      if (editing.id) {
        await adminFetch(`/api/admin/gallery/${editing.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(editing),
        });
        onNotify(`Updated "${editing.title}".`);
      } else {
        await adminFetch('/api/admin/gallery', token, {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        onNotify(`Added "${editing.title}" to Gallery.`);
      }
      setEditing(null);
      await loadGallery();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not save gallery item', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/gallery/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadGallery();
      onNotify('Gallery entry deleted.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  const promoteToHomeTop = async (targetId: number, currentList: GalleryImage[] = images) => {
    const otherHomeIds = currentList
      .filter((g) => g.mediaType !== 'video' && g.showOnHome && g.id !== targetId)
      .sort((a, b) => {
        const ao = a.homeOrder > 0 ? a.homeOrder : 9999 + a.displayOrder;
        const bo = b.homeOrder > 0 ? b.homeOrder : 9999 + b.displayOrder;
        return ao - bo || a.displayOrder - b.displayOrder;
      })
      .map((g) => g.id);

    await adminFetch('/api/admin/gallery/reorder-home', token, {
      method: 'POST',
      body: JSON.stringify({ orderedIds: [targetId, ...otherHomeIds] }),
    });
  };

  const toggleFlag = async (
    item: GalleryImage,
    field: 'isPublished' | 'isFeatured' | 'isPlaceholder' | 'showOnHome'
  ) => {
    setBusy(true);
    try {
      const nextVal = !item[field];
      await adminFetch(`/api/admin/gallery/${item.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ [field]: nextVal }),
      });
      if (field === 'showOnHome' && nextVal) {
        const latest = await adminFetch<GalleryImage[]>('/api/admin/gallery', token);
        await promoteToHomeTop(item.id, Array.isArray(latest) ? latest : images);
      }
      await loadGallery();
      onNotify(
        field === 'showOnHome' && nextVal
          ? `Added "${item.title}" to Homepage slot #1.`
          : `Updated "${item.title}".`
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= images.length) return;
    const reordered = [...images];
    const [item] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, item);
    setBusy(true);
    try {
      await adminFetch('/api/admin/gallery/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((g) => g.id) }),
      });
      await loadGallery();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const homeImages = images
    .filter((g) => g.mediaType !== 'video' && g.showOnHome)
    .sort((a, b) => {
      const ao = a.homeOrder > 0 ? a.homeOrder : 9999 + a.displayOrder;
      const bo = b.homeOrder > 0 ? b.homeOrder : 9999 + b.displayOrder;
      return ao - bo || a.displayOrder - b.displayOrder;
    });

  const handleMoveHome = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= homeImages.length) return;
    const reordered = [...homeImages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    setBusy(true);
    try {
      await adminFetch('/api/admin/gallery/reorder-home', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((g) => g.id) }),
      });
      await loadGallery();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Homepage reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const photoCount = images.filter((g) => g.mediaType !== 'video').length;
  const videoCount = images.filter((g) => g.mediaType === 'video').length;
  const filteredImages =
    adminFilter === 'all'
      ? images
      : images.filter((g) =>
          adminFilter === 'video' ? g.mediaType === 'video' : g.mediaType !== 'video'
        );

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading gallery...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">Gallery &amp; Video Management</h2>
          <p className="text-xs text-[#29292E]/60">
            Manage the 6-photo Homepage Preview Grid (3×2) as well as photos and studio videos on the main Gallery page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#29292E] bg-white border border-[#29292E]/15 rounded-md cursor-pointer">
            <input
              type="checkbox"
              checked={featureNewOnHome}
              onChange={(e) => setFeatureNewOnHome(e.target.checked)}
              className="accent-[#F000A8] w-3.5 h-3.5"
            />
            <span>Feature on Homepage</span>
          </label>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/40 rounded-md cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadProgress || 'Upload Photos'}</span>
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={handleMultiPhotoUpload}
            />
          </label>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/40 rounded-md cursor-pointer transition-colors">
            <Film className="w-3.5 h-3.5 text-[#F000A8]" />
            <span>Upload Video</span>
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
              className="sr-only"
              disabled={busy}
              onChange={handleQuickVideoUpload}
            />
          </label>

          <button
            type="button"
            onClick={() =>
              setEditing({
                title: '',
                description: '',
                category: 'Makeup',
                mediaType: 'image',
                imageUrl: '',
                videoUrl: '',
                isFeatured: false,
                showOnHome: false,
                isPublished: true,
                isPlaceholder: false,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Photo</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setEditing({
                title: '',
                description: '',
                category: 'Hair',
                mediaType: 'video',
                imageUrl: '',
                videoUrl: '',
                isFeatured: false,
                showOnHome: false,
                isPublished: true,
                isPlaceholder: false,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
          >
            <Film className="w-3.5 h-3.5" />
            <span>Add Video Entry</span>
          </button>
        </div>
      </div>

      {/* Homepage 6-Photo Preview Manager */}
      <div className="bg-white border border-[#29292E]/10 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#29292E]">
              Homepage Gallery Preview (3×2 · Max 6 Photos)
            </h3>
            <p className="text-xs text-[#29292E]/60">
              Currently showing {Math.min(homeImages.length, 6)} of 6 homepage slots. Use &ldquo;Homepage&rdquo; on any photo card below to add or remove items without deleting them.
            </p>
          </div>
          {homeImages.length > 6 && (
            <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded">
              Only the first 6 enabled photos render on the Homepage
            </span>
          )}
        </div>

        {homeImages.length === 0 ? (
          <p className="text-xs text-[#29292E]/60 py-2">
            No homepage photos selected yet. Toggle &ldquo;Homepage&rdquo; on up to 6 photos below.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {homeImages.map((item, idx) => (
              <div
                key={item.id}
                className={`border rounded-lg overflow-hidden bg-[#F5F5F7] ${
                  idx < 6 ? 'border-[#29292E]/15' : 'border-dashed border-amber-400 opacity-65'
                }`}
              >
                <div className="relative aspect-[4/3]">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold">
                    #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFlag(item, 'showOnHome')}
                    title="Remove from Homepage Preview (keeps in Full Gallery)"
                    aria-label={`Remove ${item.title} from homepage`}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-[#F000A8] text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="p-2 bg-white flex items-center justify-between gap-1">
                  <p className="text-[11px] font-medium text-[#29292E] truncate">{item.title}</p>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {idx >= 6 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await promoteToHomeTop(item.id);
                            await loadGallery();
                            onNotify(`Moved "${item.title}" into Homepage slot #1.`);
                          } catch (err: unknown) {
                            onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#F000A8] text-white rounded hover:bg-[#29292E]"
                      >
                        Top
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0 || busy}
                      onClick={() => handleMoveHome(idx, -1)}
                      aria-label="Move earlier on homepage"
                      className="p-0.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === homeImages.length - 1 || busy}
                      onClick={() => handleMoveHome(idx, 1)}
                      aria-label="Move later on homepage"
                      className="p-0.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#29292E]/15 rounded-xl p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-[#29292E]/10 pb-3">
            <h3 className="text-sm font-semibold text-[#29292E]">
              {editing.id
                ? `Edit ${editing.mediaType === 'video' ? 'Video' : 'Photo'}: ${editing.title}`
                : `New Gallery ${editing.mediaType === 'video' ? 'Video' : 'Photo'}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[#29292E]/60 hover:text-[#29292E]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">Media Type</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing({ ...editing, mediaType: 'image' })}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border ${
                    editing.mediaType !== 'video'
                      ? 'bg-[#29292E] text-white border-[#29292E]'
                      : 'bg-[#F5F5F7] text-[#29292E] border-[#29292E]/15'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photograph</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({ ...editing, mediaType: 'video', showOnHome: false })
                  }
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border ${
                    editing.mediaType === 'video'
                      ? 'bg-[#F000A8] text-white border-[#F000A8]'
                      : 'bg-[#F5F5F7] text-[#29292E] border-[#29292E]/15'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Video</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">Category</label>
              <select
                value={editing.category || 'Makeup'}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md bg-white"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">Title</label>
              <input
                type="text"
                required
                value={editing.title || ''}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder={
                  editing.mediaType === 'video'
                    ? 'e.g. Soft Glam Transformation Reel'
                    : 'e.g. Sleek HD Frontal Installation'
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Description / Caption
              </label>
              <input
                type="text"
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            {editing.mediaType === 'video' && (
              <div className="sm:col-span-2 space-y-2 p-4 rounded-lg bg-[#F5F5F7] border border-[#29292E]/10">
                <label className="block text-xs font-semibold text-[#29292E]">
                  Video File or External Video URL
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    required
                    value={editing.videoUrl || ''}
                    onChange={(e) => setEditing({ ...editing, videoUrl: e.target.value })}
                    placeholder="/uploads/gallery/... or https://..."
                    className="flex-1 min-w-[220px] px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md bg-white"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadProgress || 'Upload MP4 / WebM / MOV'}</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                      className="sr-only"
                      disabled={busy}
                      onChange={handleFormVideoUpload}
                    />
                  </label>
                </div>
                <p className="text-[11px] text-[#29292E]/60">
                  Upload studio video clips directly (MP4, WebM, MOV up to 50 MB) or paste a YouTube, Vimeo, or TikTok URL.
                </p>

                {editing.videoUrl && isDirectVideo(editing.videoUrl) && (
                  <video
                    src={editing.videoUrl}
                    poster={editing.imageUrl || undefined}
                    controls
                    preload="metadata"
                    className="mt-2 max-h-48 rounded-md bg-black border border-[#29292E]/15"
                  />
                )}
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                {editing.mediaType === 'video'
                  ? 'Custom Video Thumbnail (Optional)'
                  : 'Photograph Image'}
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {editing.imageUrl && (
                  <img
                    src={editing.imageUrl}
                    alt={editing.title || 'Preview'}
                    className="w-16 h-16 object-cover rounded border border-[#29292E]/10"
                  />
                )}
                <input
                  type="text"
                  required={editing.mediaType !== 'video'}
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder={
                    editing.mediaType === 'video'
                      ? 'Optional custom thumbnail (/uploads/thumbnails/...)'
                      : '/uploads/gallery/...'
                  }
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>
                    {editing.mediaType === 'video' ? 'Choose / Upload Thumbnail' : 'Choose / Upload'}
                  </span>
                </button>
              </div>
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isPublished !== false}
                  onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Published</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isFeatured)}
                  onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Featured</span>
              </label>

              {editing.mediaType !== 'video' && (
                <>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.showOnHome)}
                      onChange={(e) => setEditing({ ...editing, showOnHome: e.target.checked })}
                      className="accent-[#F000A8] w-4 h-4"
                    />
                    <span>Show in Homepage 3×2 Preview</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.isPlaceholder)}
                      onChange={(e) => setEditing({ ...editing, isPlaceholder: e.target.checked })}
                      className="accent-[#F000A8] w-4 h-4"
                    />
                    <span>Mark as Lookbook Preview Placeholder</span>
                  </label>
                </>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#29292E]/10 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-xs font-semibold bg-[#F5F5F7] rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md"
            >
              {busy
                ? 'Saving...'
                : editing.mediaType === 'video'
                ? 'Save Gallery Video'
                : 'Save Gallery Photo'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1 bg-white border border-[#29292E]/10 rounded-lg">
          <button
            type="button"
            onClick={() => setAdminFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              adminFilter === 'all' ? 'bg-[#29292E] text-white' : 'text-[#29292E]/70'
            }`}
          >
            All ({images.length})
          </button>
          <button
            type="button"
            onClick={() => setAdminFilter('image')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              adminFilter === 'image' ? 'bg-[#29292E] text-white' : 'text-[#29292E]/70'
            }`}
          >
            Photos ({photoCount})
          </button>
          <button
            type="button"
            onClick={() => setAdminFilter('video')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              adminFilter === 'video' ? 'bg-[#F000A8] text-white' : 'text-[#29292E]/70'
            }`}
          >
            Videos ({videoCount})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredImages.map((item) => {
          const fullIdx = images.findIndex((i) => i.id === item.id);
          const isVideo = item.mediaType === 'video';

          return (
            <div
              key={item.id}
              className="bg-white border border-[#29292E]/10 rounded-lg overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-[#19191E] overflow-hidden">
                {isVideo ? (
                  <>
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : isDirectVideo(item.videoUrl) ? (
                      <video
                        src={`${item.videoUrl}#t=0.1`}
                        preload="metadata"
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-4 text-center text-white/75 text-xs">
                        {item.videoUrl}
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F000A8] text-white text-[10px] font-semibold uppercase tracking-wider">
                      <Film className="w-3 h-3" />
                      <span>Video</span>
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="w-10 h-10 rounded-full bg-white/90 text-[#29292E] flex items-center justify-center shadow">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold uppercase tracking-wider">
                      <ImageIcon className="w-3 h-3" />
                      <span>Photo</span>
                    </span>
                  </>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#29292E]">{item.title}</p>
                  <p className="text-xs text-[#29292E]/60 mt-0.5">
                    {item.category}
                    {isVideo
                      ? ` · ${item.storageProvider === 'external' ? 'External Video' : 'Uploaded Video'}`
                      : item.isPlaceholder
                      ? ' · Placeholder'
                      : ' · Salon Work'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#29292E]/8 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleFlag(item, 'isPublished')}
                      className={`px-2 py-1 text-[11px] font-medium rounded border ${
                        item.isPublished
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/65'
                      }`}
                    >
                      {item.isPublished ? 'Published' : 'Hidden'}
                    </button>

                    {!isVideo && (
                      <button
                        type="button"
                        onClick={() => toggleFlag(item, 'showOnHome')}
                        className={`px-2 py-1 text-[11px] font-medium rounded border ${
                          item.showOnHome
                            ? 'border-[#91D8F5] bg-[#91D8F5]/20 text-[#29292E]'
                            : 'border-[#29292E]/15 text-[#29292E]/60'
                        }`}
                      >
                        {item.showOnHome ? 'Homepage' : 'Gallery Only'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleFlag(item, 'isFeatured')}
                      className={`px-2 py-1 text-[11px] font-medium rounded border ${
                        item.isFeatured
                          ? 'border-[#F000A8]/30 bg-[#F000A8]/10 text-[#F000A8]'
                          : 'border-[#29292E]/15 text-[#29292E]/65'
                      }`}
                    >
                      {item.isFeatured ? 'Featured' : 'Standard'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={fullIdx <= 0 || busy}
                      onClick={() => handleMove(fullIdx, -1)}
                      aria-label="Move up"
                      className="p-1 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={fullIdx >= images.length - 1 || busy}
                      onClick={() => handleMove(fullIdx, 1)}
                      aria-label="Move down"
                      className="p-1 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(item)}
                      aria-label={`Edit ${item.title}`}
                      className="p-1 text-[#29292E]/70 hover:text-[#F000A8]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1 text-[#29292E]/60 hover:text-red-600"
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

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket={editing?.mediaType === 'video' ? 'thumbnails' : 'gallery'}
        onSelect={(url) => setEditing((prev) => (prev ? { ...prev, imageUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete Gallery ${deleteTarget?.mediaType === 'video' ? 'Video' : 'Image'}`}
        message={`Remove "${deleteTarget?.title}" from the public gallery?`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

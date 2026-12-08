import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit2,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { TikTokVideo } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';
import { MediaPickerModal } from '../MediaPickerModal';

interface TikTokPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

function extractTikTokVideoId(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (
      host !== 'tiktok.com' &&
      !host.endsWith('.tiktok.com') &&
      host !== 'vt.tiktok.com' &&
      host !== 'vm.tiktok.com'
    ) {
      return '';
    }
    const match = parsed.pathname.match(/\/(?:video|photo)\/(\d{8,25})/);
    return match?.[1] || '';
  } catch {
    return '';
  }
}

function isValidTikTokUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (host === 'tiktok.com' ||
        host.endsWith('.tiktok.com') ||
        host === 'vt.tiktok.com' ||
        host === 'vm.tiktok.com')
    );
  } catch {
    return false;
  }
}

export function TikTokPanel({ token, onNotify }: TikTokPanelProps) {
  const [videos, setVideos] = useState<TikTokVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<Partial<TikTokVideo> | null>(null);
  const [previewVideo, setPreviewVideo] = useState<TikTokVideo | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TikTokVideo | null>(null);
  const [fetchingOembed, setFetchingOembed] = useState(false);

  const loadVideos = async () => {
    setLoading(true);
    try {
      const list = await adminFetch<TikTokVideo[]>('/api/admin/tiktok', token);
      setVideos(list);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load TikTok videos', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVideos();
  }, [token]);

  const handleLookupOembed = async () => {
    if (!editing?.videoUrl || !isValidTikTokUrl(editing.videoUrl)) {
      onNotify('Enter a valid TikTok URL first.', true);
      return;
    }
    setFetchingOembed(true);
    try {
      const encodedUrl = encodeURIComponent(editing.videoUrl.trim());
      const res = await fetch(`/api/tiktok/oembed?url=${encodedUrl}`);
      const contentType = res.headers.get('content-type') || '';
      let title: string | undefined;
      let thumbnailUrl: string | undefined;
      let videoId: string | undefined;

      if (contentType.includes('application/json')) {
        const data = (await res.json()) as {
          title?: string;
          thumbnailUrl?: string;
          videoId?: string;
          error?: string;
        };
        if (!res.ok) {
          onNotify(data.error || 'Could not retrieve TikTok metadata automatically.', true);
          return;
        }
        title = data.title;
        thumbnailUrl = data.thumbnailUrl;
        videoId = data.videoId;
      } else {
        const fallbackRes = await fetch(`https://www.tiktok.com/oembed?url=${encodedUrl}`);
        if (!fallbackRes.ok) {
          onNotify('Could not retrieve TikTok metadata automatically.', true);
          return;
        }
        const data = (await fallbackRes.json()) as {
          title?: string;
          thumbnail_url?: string;
          embed_product_id?: string;
        };
        title = data.title;
        thumbnailUrl = data.thumbnail_url;
        videoId = data.embed_product_id;
      }

      setEditing((prev) =>
        prev
          ? {
              ...prev,
              title: prev.title || title || 'Laidby Richy Studio Reel',
              thumbnailUrl: prev.thumbnailUrl || thumbnailUrl || '',
              videoId: videoId || prev.videoId || '',
            }
          : prev
      );
      onNotify('Fetched TikTok title and thumbnail metadata.');
    } catch {
      onNotify('Unable to fetch TikTok metadata right now.', true);
    } finally {
      setFetchingOembed(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim() || !editing?.videoUrl?.trim()) return;
    if (!isValidTikTokUrl(editing.videoUrl)) {
      onNotify('Please enter a valid TikTok video URL (https://www.tiktok.com/...).', true);
      return;
    }

    setBusy(true);
    try {
      if (editing.id) {
        await adminFetch(`/api/admin/tiktok/${editing.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(editing),
        });
        onNotify(`Updated TikTok video "${editing.title}".`);
      } else {
        await adminFetch('/api/admin/tiktok', token, {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        onNotify(`Added TikTok video "${editing.title}".`);
      }
      setEditing(null);
      await loadVideos();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/tiktok/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadVideos();
      onNotify('TikTok video removed.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= videos.length) return;
    const reordered = [...videos];
    const [item] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, item);
    setBusy(true);
    try {
      await adminFetch('/api/admin/tiktok/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((v) => v.id) }),
      });
      await loadVideos();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const toggleFlag = async (video: TikTokVideo, field: 'isPublished' | 'isFeatured') => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/tiktok/${video.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !video[field] }),
      });
      await loadVideos();
      onNotify(`Updated "${video.title}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshThumbnail = async (video: TikTokVideo) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/tiktok/${video.id}/refresh-thumbnail`, token, {
        method: 'POST',
      });
      await loadVideos();
      onNotify(`Refreshed TikTok thumbnail for "${video.title}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Unable to refresh TikTok thumbnail', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading TikTok videos...</p>;
  }

  const editingVideoId = editing?.videoUrl ? extractTikTokVideoId(editing.videoUrl) : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">TikTok Video Showcase</h2>
          <p className="text-xs text-[#29292E]/60">
            The top 4 active reels showcase automatically on the homepage. Thumbnails are fetched automatically from TikTok on save, or can be customized manually.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setEditing({
              title: '',
              description: '',
              videoUrl: '',
              thumbnailUrl: '',
              isFeatured: true,
              isPublished: false,
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add TikTok Video</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#29292E]/15 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between border-b border-[#29292E]/10 pb-3">
              <h3 className="text-sm font-semibold text-[#29292E]">
                {editing.id ? `Edit Video: ${editing.title}` : 'Add TikTok Video'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs text-[#29292E]/60 hover:text-[#29292E]"
              >
                Cancel
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                TikTok Video URL
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  required
                  value={editing.videoUrl || ''}
                  onChange={(e) => setEditing({ ...editing, videoUrl: e.target.value })}
                  placeholder="https://www.tiktok.com/@laidbyrichystudio/video/1234567890"
                  className="flex-1 min-w-[220px] px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
                <button
                  type="button"
                  disabled={fetchingOembed}
                  onClick={handleLookupOembed}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{fetchingOembed ? 'Fetching...' : 'Fetch Info'}</span>
                </button>
              </div>
              {editing.videoUrl && (
                <p className="mt-1 text-[11px] text-[#29292E]/60">
                  {editingVideoId
                    ? `Detected embeddable TikTok Video ID: ${editingVideoId}`
                    : isValidTikTokUrl(editing.videoUrl)
                    ? 'Valid TikTok URL (short links open via thumbnail card on TikTok)'
                    : 'Enter a valid tiktok.com URL'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Video Title
              </label>
              <input
                type="text"
                required
                value={editing.title || ''}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="e.g. Seamless HD Lace Frontal Install"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Short Description (optional)
              </label>
              <textarea
                rows={2}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Custom Thumbnail (recommended fallback)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={editing.thumbnailUrl || ''}
                  onChange={(e) => setEditing({ ...editing, thumbnailUrl: e.target.value })}
                  placeholder="/uploads/thumbnails/..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Choose / Upload</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isPublished)}
                  onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Publish on Homepage</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isFeatured)}
                  onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Mark as Featured</span>
              </label>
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
                {busy ? 'Saving...' : 'Save Video'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F5F5F7] rounded-lg p-4 flex flex-col items-center justify-center">
            <p className="text-xs font-semibold text-[#29292E]/65 mb-3">
              Embed Preview Before Publishing
            </p>
            {editingVideoId ? (
              <div className="w-full max-w-[260px] aspect-[9/16] rounded-lg overflow-hidden bg-black">
                <iframe
                  src={`https://www.tiktok.com/embed/v2/${editingVideoId}`}
                  title="TikTok video preview"
                  className="w-full h-full border-0"
                />
              </div>
            ) : editing.thumbnailUrl ? (
              <img
                src={editing.thumbnailUrl}
                alt="Thumbnail preview"
                className="w-full max-w-[260px] aspect-[9/16] object-cover rounded-lg"
              />
            ) : (
              <div className="w-full max-w-[260px] aspect-[9/16] rounded-lg border border-dashed border-[#29292E]/20 flex items-center justify-center p-6 text-center text-xs text-[#29292E]/55">
                Paste a full TikTok video URL (`.../video/ID`) to preview the official player here.
              </div>
            )}
          </div>
        </form>
      )}

      {videos.length === 0 ? (
        <div className="bg-white border border-[#29292E]/10 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#29292E] mb-1">
            No TikTok videos added yet.
          </p>
          <p className="text-xs text-[#29292E]/60">
            Click &ldquo;Add TikTok Video&rdquo; above to add reels from @laidbyrichystudio to the homepage showcase.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#29292E]/10 rounded-lg divide-y divide-[#29292E]/8">
          {videos.map((v, idx) => (
            <div
              key={v.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                {v.thumbnailUrl ? (
                  <img
                    src={v.thumbnailUrl}
                    alt={v.title}
                    className="w-12 h-16 object-cover rounded border border-[#29292E]/10 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-16 rounded bg-[#29292E] text-white flex items-center justify-center text-[10px] shrink-0">
                    9:16
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-[#29292E]">{v.title}</p>
                  <p className="text-xs text-[#29292E]/60 mt-0.5 line-clamp-1">
                    {v.description || v.videoUrl}
                  </p>
                  <p className="text-[11px] font-mono text-[#29292E]/45 mt-1">
                    {v.videoId ? `ID: ${v.videoId}` : 'Direct TikTok Link'} · Added{' '}
                    {new Date(v.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleFlag(v, 'isFeatured')}
                  className={`px-2.5 py-1 text-xs font-medium rounded border ${
                    v.isFeatured
                      ? 'border-[#F000A8]/30 bg-[#F000A8]/10 text-[#F000A8]'
                      : 'border-[#29292E]/15 text-[#29292E]/65'
                  }`}
                >
                  {v.isFeatured ? 'Featured' : 'Standard'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleFlag(v, 'isPublished')}
                  className={`px-2.5 py-1 text-xs font-medium rounded border ${
                    v.isPublished
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/65'
                  }`}
                >
                  {v.isPublished ? 'Published' : 'Draft'}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRefreshThumbnail(v)}
                  title="Refresh cover thumbnail from TikTok"
                  aria-label={`Refresh thumbnail for ${v.title}`}
                  className="p-1.5 text-[#29292E]/70 hover:text-[#F000A8] disabled:opacity-30"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewVideo(v)}
                  aria-label={`Preview ${v.title}`}
                  className="p-1.5 text-[#29292E]/70 hover:text-[#F000A8]"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <a
                  href={v.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${v.title} on TikTok`}
                  className="p-1.5 text-[#29292E]/70 hover:text-[#29292E]"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  disabled={idx === 0 || busy}
                  onClick={() => handleMove(idx, -1)}
                  aria-label="Move up"
                  className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === videos.length - 1 || busy}
                  onClick={() => handleMove(idx, 1)}
                  aria-label="Move down"
                  className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(v)}
                  aria-label={`Edit ${v.title}`}
                  className="p-1.5 text-[#29292E]/70 hover:text-[#F000A8]"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(v)}
                  aria-label={`Delete ${v.title}`}
                  className="p-1.5 text-[#29292E]/60 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="bg-white rounded-xl p-5 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#29292E] truncate">
                {previewVideo.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="text-xs font-semibold text-[#29292E]/60 hover:text-[#29292E]"
              >
                Close
              </button>
            </div>
            {previewVideo.videoId ? (
              <div className="aspect-[9/16] rounded-lg overflow-hidden bg-black">
                <iframe
                  src={`https://www.tiktok.com/embed/v2/${previewVideo.videoId}`}
                  title={previewVideo.title}
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="p-6 text-center bg-[#F5F5F7] rounded-lg text-xs text-[#29292E]/70">
                <p className="mb-3">
                  This TikTok link uses a shortened URL format without a direct numeric video ID.
                </p>
                <a
                  href={previewVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F000A8] text-white font-semibold rounded-md"
                >
                  <span>Open on TikTok</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="thumbnails"
        onSelect={(url) => setEditing((prev) => (prev ? { ...prev, thumbnailUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove TikTok Video"
        message={`Remove "${deleteTarget?.title}" from the studio video showcase?`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

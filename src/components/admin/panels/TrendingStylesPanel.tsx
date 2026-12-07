import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit2, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { TrendingStyle } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';
import { MediaPickerModal } from '../MediaPickerModal';

interface TrendingStylesPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

const STYLE_CATEGORIES = [
  'Trending Hairstyles',
  'Wig Styles',
  'Frontal Styles',
  'Braiding Inspiration',
  'Makeup Looks',
  'Nail Designs',
  'Lash Styles',
  'Other Beauty Trends',
];

export function TrendingStylesPanel({ token, onNotify }: TrendingStylesPanelProps) {
  const [styles, setStyles] = useState<TrendingStyle[]>([]);
  const [editing, setEditing] = useState<Partial<TrendingStyle> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TrendingStyle | null>(null);

  const loadStyles = async () => {
    setLoading(true);
    try {
      const list = await adminFetch<TrendingStyle[]>('/api/admin/trending-styles', token);
      setStyles(list);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load trending styles', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStyles();
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim() || !editing.imageUrl?.trim()) {
      onNotify('Style name and photograph are required.', true);
      return;
    }
    setBusy(true);
    try {
      if (editing.id) {
        await adminFetch(`/api/admin/trending-styles/${editing.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(editing),
        });
        onNotify(`Updated trending style "${editing.name}".`);
      } else {
        await adminFetch('/api/admin/trending-styles', token, {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        onNotify(`Added trending style "${editing.name}".`);
      }
      setEditing(null);
      await loadStyles();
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
      await adminFetch(`/api/admin/trending-styles/${deleteTarget.id}`, token, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      await loadStyles();
      onNotify('Trending style removed.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= styles.length) return;
    const reordered = [...styles];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    setBusy(true);
    try {
      await adminFetch('/api/admin/trending-styles/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((s) => s.id) }),
      });
      await loadStyles();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const toggleFlag = async (item: TrendingStyle, field: 'isPublished' | 'isFeatured') => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/trending-styles/${item.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !item[field] }),
      });
      await loadStyles();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading trending styles...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">
            Trending Styles &amp; Inspiration
          </h2>
          <p className="text-xs text-[#29292E]/60">
            Curate trending hairstyles, wigs, frontals, braids, makeup looks, nail sets, and lashes shown on the homepage lookbook.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setEditing({
              name: '',
              description: '',
              category: STYLE_CATEGORIES[0],
              imageUrl: '',
              linkUrl: '',
              isFeatured: true,
              isPublished: true,
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Trending Style</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#29292E]/15 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#29292E]/10">
            <h3 className="text-sm font-semibold text-[#29292E]">
              {editing.id ? `Edit Style: ${editing.name}` : 'Add New Trending Style'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[#29292E]/65 hover:text-[#29292E]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Style Name</label>
              <input
                type="text"
                required
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="e.g. Layered Frontal Bob"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Style Category</label>
              <select
                value={editing.category || STYLE_CATEGORIES[0]}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md bg-white"
              >
                {STYLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Description</label>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Describe this look, styling details, or occasion suitability..."
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Lookbook Image</label>
              <div className="flex flex-wrap items-center gap-3">
                {editing.imageUrl && (
                  <img
                    src={editing.imageUrl}
                    alt={editing.name || 'Trending style'}
                    className="w-16 h-16 object-cover rounded border border-[#29292E]/10"
                  />
                )}
                <input
                  type="text"
                  required
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder="/uploads/gallery/..."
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

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                Relevant Link URL (optional — e.g. /services/frontal-installation)
              </label>
              <input
                type="text"
                value={editing.linkUrl || ''}
                onChange={(e) => setEditing({ ...editing, linkUrl: e.target.value })}
                placeholder="/services/frontal-installation or https://..."
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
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
                <span>Featured on Homepage</span>
              </label>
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
              {busy ? 'Saving...' : 'Save Style'}
            </button>
          </div>
        </form>
      )}

      {styles.length === 0 ? (
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-10 text-center text-sm text-[#29292E]/60">
          No trending styles added yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {styles.map((item, idx) => (
            <div
              key={item.id}
              className="bg-white border border-[#29292E]/10 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#F5F5F7] overflow-hidden">
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F000A8]">
                    {item.category}
                  </p>
                  <h3 className="text-sm font-semibold text-[#29292E] mt-1">{item.name}</h3>
                  {item.description && (
                    <p className="text-xs text-[#29292E]/65 line-clamp-2 mt-1">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#29292E]/8 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleFlag(item, 'isPublished')}
                    className={`px-2 py-1 text-[11px] font-medium rounded border ${
                      item.isPublished
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/65'
                    }`}
                  >
                    {item.isPublished ? 'Active' : 'Inactive'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(item, 'isFeatured')}
                    className={`px-2 py-1 text-[11px] font-medium rounded border ${
                      item.isFeatured
                        ? 'border-[#91D8F5] bg-[#91D8F5]/20 text-[#29292E]'
                        : 'border-[#29292E]/15 text-[#29292E]/55'
                    }`}
                  >
                    Featured
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0 || busy}
                    onClick={() => handleMove(idx, -1)}
                    aria-label={`Move ${item.name} up`}
                    className="p-1 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === styles.length - 1 || busy}
                    onClick={() => handleMove(idx, 1)}
                    aria-label={`Move ${item.name} down`}
                    className="p-1 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    aria-label={`Edit ${item.name}`}
                    className="p-1 text-[#29292E]/70 hover:text-[#F000A8]"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.name}`}
                    className="p-1 text-[#29292E]/60 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="gallery"
        onSelect={(url) => setEditing((prev) => (prev ? { ...prev, imageUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Trending Style"
        message={`Remove "${deleteTarget?.name}" from Trending Styles & Inspiration?`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

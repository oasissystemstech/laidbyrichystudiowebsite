import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Eye,
  Image as ImageIcon,
  Plus,
  Save,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { HeroSlide } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';
import { MediaPickerModal } from '../MediaPickerModal';

interface HeroSlidesPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function HeroSlidesPanel({ token, onNotify }: HeroSlidesPanelProps) {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [editing, setEditing] = useState<Partial<HeroSlide> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HeroSlide | null>(null);

  const loadSlides = async () => {
    setLoading(true);
    try {
      const list = await adminFetch<HeroSlide[]>('/api/admin/hero-slides', token);
      setSlides(list);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load hero slides', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSlides();
  }, [token]);

  const startEdit = (slide: HeroSlide) => {
    setEditing(slide.draftContent ? { ...slide, ...slide.draftContent } : slide);
  };

  const handleSave = async (mode: 'draft' | 'publish' | 'unpublish' | 'discard-draft') => {
    if (!editing) return;
    if (!editing.headline?.trim()) {
      onNotify('Hero headline is required.', true);
      return;
    }
    setBusy(true);
    try {
      if (editing.id) {
        await adminFetch(`/api/admin/hero-slides/${editing.id}`, token, {
          method: 'PUT',
          body: JSON.stringify({ ...editing, mode }),
        });
        onNotify(
          mode === 'draft'
            ? 'Saved hero slide draft. Use Preview Drafts to review.'
            : mode === 'unpublish'
            ? 'Hero slide unpublished.'
            : mode === 'discard-draft'
            ? 'Hero slide draft discarded.'
            : 'Hero slide published live.'
        );
      } else {
        await adminFetch('/api/admin/hero-slides', token, {
          method: 'POST',
          body: JSON.stringify({
            ...editing,
            isPublished: mode === 'publish',
          }),
        });
        onNotify('New hero slide created.');
      }
      setEditing(null);
      await loadSlides();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not save hero slide', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= slides.length) return;
    const reordered = [...slides];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    setBusy(true);
    try {
      await adminFetch('/api/admin/hero-slides/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((s) => s.id) }),
      });
      await loadSlides();
      onNotify('Hero slide order updated.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const toggleFlag = async (slide: HeroSlide, field: 'isEnabled' | 'isPublished' | 'isDefault') => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/hero-slides/${slide.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({
          [field]: field === 'isDefault' ? true : !slide[field],
          mode: field === 'isPublished' ? (!slide.isPublished ? 'publish' : 'unpublish') : undefined,
        }),
      });
      await loadSlides();
      onNotify('Hero slide updated.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/hero-slides/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadSlides();
      onNotify('Hero slide deleted.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading hero slides...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">Hero Section &amp; Slide Management</h2>
          <p className="text-xs text-[#29292E]/60">
            Manage rotating hero headlines, beauty photography, CTA destinations, drafts, and default hero order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/admin/preview"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#29292E] bg-white border border-[#29292E]/15 hover:border-[#F000A8] rounded-md"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Hero</span>
          </a>
          <button
            type="button"
            onClick={() =>
              setEditing({
                eyebrow: 'DISCOVER THE ART OF BEAUTY',
                headline: '',
                supportingText: '',
                imageUrl: '',
                ctaPrimaryLabel: 'BOOK AN APPOINTMENT',
                ctaPrimaryLink: 'whatsapp-appointment',
                ctaSecondaryLabel: 'EXPLORE OUR SERVICES',
                ctaSecondaryLink: '/services',
                isDefault: false,
                isEnabled: true,
                isPublished: true,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Hero Slide</span>
          </button>
        </div>
      </div>

      {editing && (
        <div className="bg-white border border-[#29292E]/15 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#29292E]/10">
            <div>
              <h3 className="text-sm font-semibold text-[#29292E]">
                {editing.id ? `Edit Hero Slide #${editing.id}` : 'Create New Hero Slide'}
              </h3>
              {editing.hasUnpublishedDraft && (
                <p className="text-xs text-[#F000A8] mt-0.5">Editing saved draft version</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[#29292E]/65 hover:text-[#29292E]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Eyebrow Text</label>
              <input
                type="text"
                value={editing.eyebrow || ''}
                onChange={(e) => setEditing({ ...editing, eyebrow: e.target.value })}
                placeholder="DISCOVER THE ART OF BEAUTY"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Hero Headline</label>
              <input
                type="text"
                required
                value={editing.headline || ''}
                onChange={(e) => setEditing({ ...editing, headline: e.target.value })}
                placeholder="Where Beauty Meets Your Unique Style."
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Supporting Copy</label>
              <textarea
                rows={3}
                value={editing.supportingText || ''}
                onChange={(e) => setEditing({ ...editing, supportingText: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Primary CTA Label</label>
              <input
                type="text"
                value={editing.ctaPrimaryLabel || ''}
                onChange={(e) => setEditing({ ...editing, ctaPrimaryLabel: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Primary CTA Destination (`whatsapp-appointment`, `/contact`, or URL)
              </label>
              <input
                type="text"
                value={editing.ctaPrimaryLink || ''}
                onChange={(e) => setEditing({ ...editing, ctaPrimaryLink: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Secondary CTA Label</label>
              <input
                type="text"
                value={editing.ctaSecondaryLabel || ''}
                onChange={(e) => setEditing({ ...editing, ctaSecondaryLabel: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Secondary CTA Destination (e.g. `/services`, `/gallery`, `/training`)
              </label>
              <input
                type="text"
                value={editing.ctaSecondaryLink || ''}
                onChange={(e) => setEditing({ ...editing, ctaSecondaryLink: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Hero Portrait Image</label>
              <div className="flex flex-wrap items-center gap-3">
                {editing.imageUrl && (
                  <img
                    src={editing.imageUrl}
                    alt={editing.headline || 'Hero preview'}
                    className="w-24 h-16 object-cover rounded border border-[#29292E]/10 bg-[#19191E]"
                  />
                )}
                <input
                  type="text"
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder="/uploads/website/..."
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

            <div className="sm:col-span-2 flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isEnabled !== false}
                  onChange={(e) => setEditing({ ...editing, isEnabled: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Slide Enabled</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isDefault)}
                  onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Set as Default Hero Slide</span>
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-[#29292E]/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {editing.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSave('draft')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#29292E]/10 rounded-md"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Draft</span>
                </button>
              )}
              {editing.hasUnpublishedDraft && editing.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSave('discard-draft')}
                  className="px-3 py-2 text-xs font-medium text-[#29292E]/65 hover:text-red-600"
                >
                  Discard Draft
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {editing.id && editing.isPublished && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSave('unpublish')}
                  className="px-4 py-2 text-xs font-semibold border border-[#29292E]/15 hover:bg-red-50 hover:text-red-700 rounded-md"
                >
                  Unpublish
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSave('publish')}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{busy ? 'Saving...' : 'Publish Live'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {slides.map((slide, idx) => (
          <div
            key={slide.id}
            className="bg-white border border-[#29292E]/10 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
          >
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-28 h-20 rounded-lg overflow-hidden bg-[#19191E] shrink-0 border border-[#29292E]/10">
                {slide.imageUrl && (
                  <img
                    src={slide.imageUrl}
                    alt={slide.headline}
                    className="w-full h-full object-cover object-top"
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F000A8]">
                    {slide.eyebrow || 'Hero Slide'}
                  </span>
                  {slide.isDefault && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#29292E] bg-[#91D8F5]/35 px-2 py-0.5 rounded">
                      <Star className="w-3 h-3 fill-current" />
                      Default
                    </span>
                  )}
                  {slide.hasUnpublishedDraft && (
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                      Draft Pending
                    </span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-[#29292E] truncate">{slide.headline}</h3>
                <p className="text-xs text-[#29292E]/65 line-clamp-2 mt-1">
                  {slide.supportingText}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!slide.isDefault && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => toggleFlag(slide, 'isDefault')}
                  className="px-2.5 py-1 text-xs font-medium rounded border border-[#29292E]/15 hover:border-[#F000A8]"
                >
                  Set Default
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => toggleFlag(slide, 'isPublished')}
                className={`px-2.5 py-1 text-xs font-medium rounded border ${
                  slide.isPublished
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/65'
                }`}
              >
                {slide.isPublished ? 'Published' : 'Draft'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => toggleFlag(slide, 'isEnabled')}
                className="px-2.5 py-1 text-xs font-medium rounded border border-[#29292E]/15 text-[#29292E]/75"
              >
                {slide.isEnabled ? 'Enabled' : 'Disabled'}
              </button>

              <button
                type="button"
                disabled={idx === 0 || busy}
                onClick={() => handleMove(idx, -1)}
                aria-label={`Move slide ${idx + 1} up`}
                className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={idx === slides.length - 1 || busy}
                onClick={() => handleMove(idx, 1)}
                aria-label={`Move slide ${idx + 1} down`}
                className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
              >
                <ArrowDown className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => startEdit(slide)}
                aria-label="Edit hero slide"
                className="p-1.5 text-[#29292E]/75 hover:text-[#F000A8]"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(slide)}
                  aria-label="Delete hero slide"
                  className="p-1.5 text-[#29292E]/60 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="website"
        onSelect={(url) => setEditing((prev) => (prev ? { ...prev, imageUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Hero Slide"
        message={`Remove "${deleteTarget?.headline}" permanently?`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit2, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { TrainingProgram } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';
import { MediaPickerModal } from '../MediaPickerModal';

interface TrainingPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
  onOpenTrainingPage: () => void;
}

export function TrainingPanel({ token, onNotify, onOpenTrainingPage }: TrainingPanelProps) {
  const [programs, setPrograms] = useState<TrainingProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<Partial<TrainingProgram> | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TrainingProgram | null>(null);

  const loadPrograms = async () => {
    setLoading(true);
    try {
      const list = await adminFetch<TrainingProgram[]>('/api/admin/training', token);
      setPrograms(list);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load training programmes', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrograms();
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    setBusy(true);
    try {
      if (editing.id) {
        await adminFetch(`/api/admin/training/${editing.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(editing),
        });
        onNotify(`Updated programme "${editing.title}".`);
      } else {
        await adminFetch('/api/admin/training', token, {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        onNotify(`Added training programme "${editing.title}".`);
      }
      setEditing(null);
      await loadPrograms();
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
      await adminFetch(`/api/admin/training/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadPrograms();
      onNotify('Training programme deleted.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (prog: TrainingProgram) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/training/${prog.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ isPublished: !prog.isPublished }),
      });
      await loadPrograms();
      onNotify(
        prog.isPublished ? `Unpublished "${prog.title}".` : `Published "${prog.title}" to website.`
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= programs.length) return;
    const reordered = [...programs];
    const [item] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, item);
    setBusy(true);
    try {
      await adminFetch('/api/admin/training/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((p) => p.id) }),
      });
      await loadPrograms();
      onNotify('Training programme display order updated.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading Beauty Training School...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">Beauty Training School</h2>
          <p className="text-xs text-[#29292E]/60">
            New programmes save as drafts until you verify and publish them. Edit section headings &amp; main photo under Pages → Beauty Training School.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenTrainingPage}
            className="px-4 py-2 text-xs font-semibold text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md transition-colors"
          >
            Edit Section Copy &amp; Photo
          </button>
          <button
            type="button"
            onClick={() =>
              setEditing({
                title: '',
                description: '',
                imageUrl: '',
                isPublished: false,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Training Programme</span>
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#29292E]/15 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#29292E]/10 pb-3">
            <h3 className="text-sm font-semibold text-[#29292E]">
              {editing.id ? `Edit: ${editing.title}` : 'New Training Programme'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[#29292E]/60 hover:text-[#29292E]"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Programme Title
              </label>
              <input
                type="text"
                required
                value={editing.title || ''}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Verified Description
              </label>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Programme Photograph (optional)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder="/uploads/training/..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F5F5F7] rounded-md"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Choose / Upload</span>
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.isPublished)}
                onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
                className="accent-[#F000A8] w-4 h-4"
              />
              <span>Publish to public website (leave unchecked to keep as draft)</span>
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
              {busy ? 'Saving...' : 'Save Programme'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#29292E]/10 rounded-lg divide-y divide-[#29292E]/8">
        {programs.map((prog, idx) => (
          <div
            key={prog.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-semibold text-[#29292E]">{prog.title}</p>
              <p className="text-xs text-[#29292E]/65 mt-0.5 max-w-2xl">{prog.description}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={idx === 0 || busy}
                onClick={() => handleMove(idx, -1)}
                aria-label={`Move ${prog.title} up`}
                className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === programs.length - 1 || busy}
                onClick={() => handleMove(idx, 1)}
                aria-label={`Move ${prog.title} down`}
                className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => togglePublish(prog)}
                className={`px-2.5 py-1 text-xs font-medium rounded border ${
                  prog.isPublished
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/65'
                }`}
              >
                {prog.isPublished ? 'Published' : 'Draft'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(prog)}
                aria-label={`Edit ${prog.title}`}
                className="p-1.5 text-[#29292E]/70 hover:text-[#F000A8]"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(prog)}
                aria-label={`Delete ${prog.title}`}
                className="p-1.5 text-[#29292E]/60 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="training"
        onSelect={(url) => setEditing((prev) => (prev ? { ...prev, imageUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Training Programme"
        message={`Remove "${deleteTarget?.title}" from Beauty Training School?`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

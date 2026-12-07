import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit2, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { ServiceCategory, ServiceItem } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';
import { MediaPickerModal } from '../MediaPickerModal';

interface ServicesPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ServicesPanel({ token, onNotify }: ServicesPanelProps) {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<ServiceCategory | null>(null);

  const [editingService, setEditingService] = useState<Partial<ServiceItem> | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cats, svcs] = await Promise.all([
        adminFetch<ServiceCategory[]>('/api/admin/service-categories', token),
        adminFetch<ServiceItem[]>('/api/admin/services', token),
      ]);
      setCategories(cats);
      setServices(svcs);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load services', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setBusy(true);
    try {
      await adminFetch('/api/admin/service-categories', token, {
        method: 'POST',
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      setNewCatName('');
      setNewCatDesc('');
      await loadAll();
      onNotify('Service category created.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to create category', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService?.name || !editingService.categoryId) return;
    setBusy(true);
    try {
      if (editingService.id) {
        await adminFetch(`/api/admin/services/${editingService.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(editingService),
        });
        onNotify(`Updated service "${editingService.name}".`);
      } else {
        await adminFetch('/api/admin/services', token, {
          method: 'POST',
          body: JSON.stringify(editingService),
        });
        onNotify(`Added service "${editingService.name}".`);
      }
      setEditingService(null);
      await loadAll();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not save service', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteService = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/services/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadAll();
      onNotify('Service deleted.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (catServices: ServiceItem[], index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= catServices.length) return;
    const reordered = [...catServices];
    const [item] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, item);
    setBusy(true);
    try {
      await adminFetch('/api/admin/services/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((s) => s.id) }),
      });
      await loadAll();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat || !editingCat.name.trim()) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/service-categories/${editingCat.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingCat.name,
          description: editingCat.description,
          isEnabled: editingCat.isEnabled,
        }),
      });
      setEditingCat(null);
      await loadAll();
      onNotify(`Updated category "${editingCat.name}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to update category', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCategory = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= categories.length) return;
    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    setBusy(true);
    try {
      await adminFetch('/api/admin/service-categories/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((c) => c.id) }),
      });
      await loadAll();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Category reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCategory = async (cat: ServiceCategory) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/service-categories/${cat.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ isEnabled: !cat.isEnabled }),
      });
      await loadAll();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Category update failed', true);
    } finally {
      setBusy(false);
    }
  };

  const toggleFlag = async (
    svc: ServiceItem,
    field: 'isPublished' | 'isEnabled' | 'isFeatured' | 'showOnHome'
  ) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/services/${svc.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !svc[field] }),
      });
      await loadAll();
      onNotify(`Updated ${svc.name}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', true);
    } finally {
      setBusy(false);
    }
  };

  const homeFeaturedServices = [...services]
    .filter((s) => s.showOnHome && s.isEnabled && s.isPublished)
    .sort((a, b) => {
      const oa = a.homeOrder > 0 ? a.homeOrder : 999;
      const ob = b.homeOrder > 0 ? b.homeOrder : 999;
      if (oa !== ob) return oa - ob;
      if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
      return a.id - b.id;
    });

  const handleMoveHome = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= homeFeaturedServices.length) return;
    const reordered = [...homeFeaturedServices];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    setBusy(true);
    try {
      await adminFetch('/api/admin/services/reorder-home', token, {
        method: 'POST',
        body: JSON.stringify({ orderedIds: reordered.map((s) => s.id) }),
      });
      await loadAll();
      onNotify('Homepage featured service order updated.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Homepage reorder failed', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading services...</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">Services &amp; Categories</h2>
          <p className="text-xs text-[#29292E]/60">
            Manage service cards, homepage visibility, and individual WhatsApp booking messages. Prices only show when enabled.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setEditingService({
              categoryId: categories[0]?.id,
              name: '',
              description: '',
              imageUrl: '',
              price: '',
              showPrice: false,
              whatsappMessage: '',
              showOnHome: false,
              isFeatured: false,
              isEnabled: true,
              isPublished: true,
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Service</span>
        </button>
      </div>

      {/* Dedicated Homepage Featured Services Ordering Panel */}
      <div className="bg-white border border-[#29292E]/10 rounded-lg overflow-hidden">
        <div className="px-5 py-4 bg-[#19191E] text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold">
              Homepage Featured Services (Displays Top 6 Active in 3×2 Grid)
            </h3>
            <p className="text-xs text-white/70 mt-0.5">
              Reorder or remove services from the homepage showcase without deleting them from the full Services page.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded text-xs font-semibold ${
              homeFeaturedServices.length === 6
                ? 'bg-[#91D8F5] text-[#19191E]'
                : homeFeaturedServices.length > 6
                ? 'bg-amber-400 text-[#19191E]'
                : 'bg-white/15 text-white'
            }`}
          >
            {homeFeaturedServices.length} of 6 Selected
          </span>
        </div>

        {homeFeaturedServices.length === 0 ? (
          <p className="p-5 text-xs text-[#29292E]/65">
            No active services are currently marked for the homepage. Use the &ldquo;Homepage&rdquo; toggle on any service below to feature up to 6 services.
          </p>
        ) : (
          <div className="divide-y divide-[#29292E]/8">
            {homeFeaturedServices.map((svc, idx) => (
              <div
                key={`home-${svc.id}`}
                className={`px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  idx >= 6 ? 'bg-amber-50/70' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded bg-[#F5F5F7] text-[#29292E] text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  {svc.imageUrl && (
                    <img
                      src={svc.imageUrl}
                      alt={svc.name}
                      className="w-10 h-10 rounded object-cover border border-[#29292E]/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#29292E] truncate">
                      {svc.name}
                      {idx >= 6 && (
                        <span className="ml-2 text-[11px] font-medium text-amber-700">
                          (Over 6-card limit — hidden on homepage)
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#29292E]/60 truncate">
                      {svc.categoryName} · {svc.whatsappMessage ? 'Custom WhatsApp ready' : 'Uses global template'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || busy}
                    onClick={() => handleMoveHome(idx, -1)}
                    aria-label={`Move ${svc.name} up on homepage`}
                    className="p-1.5 text-[#29292E]/65 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === homeFeaturedServices.length - 1 || busy}
                    onClick={() => handleMoveHome(idx, 1)}
                    aria-label={`Move ${svc.name} down on homepage`}
                    className="p-1.5 text-[#29292E]/65 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFlag(svc, 'showOnHome')}
                    className="px-2.5 py-1 text-xs font-medium rounded border border-[#29292E]/15 text-[#29292E]/75 hover:border-[#F000A8] hover:text-[#F000A8]"
                  >
                    Remove from Homepage
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {editingService && (
        <form
          onSubmit={handleSaveService}
          className="bg-white border border-[#29292E]/15 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#29292E]/10 pb-3">
            <h3 className="text-sm font-semibold text-[#29292E]">
              {editingService.id ? `Edit: ${editingService.name}` : 'Create New Service'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingService(null)}
              className="text-xs text-[#29292E]/60 hover:text-[#29292E]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Service Name
              </label>
              <input
                type="text"
                required
                value={editingService.name || ''}
                onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Category
              </label>
              <select
                value={editingService.categoryId || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, categoryId: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md bg-white focus:outline-none focus:border-[#F000A8]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={editingService.description || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, description: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Service Page URL Slug (optional — auto-generated from name if blank)
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2 text-xs bg-[#F5F5F7] border border-r-0 border-[#29292E]/15 rounded-l-md text-[#29292E]/60">
                  /services/
                </span>
                <input
                  type="text"
                  value={editingService.slug || ''}
                  onChange={(e) => setEditingService({ ...editingService, slug: e.target.value })}
                  placeholder="professional-makeup"
                  className="flex-1 px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-r-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Optional Price (e.g. GHS 350)
              </label>
              <input
                type="text"
                value={editingService.price || ''}
                onChange={(e) => setEditingService({ ...editingService, price: e.target.value })}
                placeholder="Leave blank to omit pricing"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#29292E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingService.showPrice)}
                  onChange={(e) =>
                    setEditingService({ ...editingService, showPrice: e.target.checked })
                  }
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Display price publicly</span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Featured Image
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {editingService.imageUrl && (
                  <img
                    src={editingService.imageUrl}
                    alt={editingService.name || 'Service'}
                    className="w-16 h-12 object-cover rounded border border-[#29292E]/10"
                  />
                )}
                <input
                  type="text"
                  value={editingService.imageUrl || ''}
                  onChange={(e) =>
                    setEditingService({ ...editingService, imageUrl: e.target.value })
                  }
                  placeholder="/uploads/services/..."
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
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Custom WhatsApp Booking Message (Pre-filled when clicking &ldquo;Book Now&rdquo; on this service)
              </label>
              <textarea
                rows={2}
                value={editingService.whatsappMessage || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, whatsappMessage: e.target.value })
                }
                placeholder={`Hello Laidby Richy Studio, I would like to book your ${editingService.name || 'service'} service...`}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
              <p className="mt-1 text-[11px] text-[#29292E]/55">
                Leave blank to fall back to the global service WhatsApp template in Website Settings.
              </p>
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingService.isPublished !== false}
                  onChange={(e) =>
                    setEditingService({ ...editingService, isPublished: e.target.checked })
                  }
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Published</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingService.isEnabled !== false}
                  onChange={(e) =>
                    setEditingService({ ...editingService, isEnabled: e.target.checked })
                  }
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Enabled</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingService.showOnHome !== false}
                  onChange={(e) =>
                    setEditingService({ ...editingService, showOnHome: e.target.checked })
                  }
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Show in Homepage Services Grid</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingService.isFeatured)}
                  onChange={(e) =>
                    setEditingService({ ...editingService, isFeatured: e.target.checked })
                  }
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Featured</span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-[#29292E]/10 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingService(null)}
              className="px-4 py-2 text-xs font-semibold bg-[#F5F5F7] rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md transition-colors"
            >
              {busy ? 'Saving...' : 'Save Service'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-6">
        {categories.map((cat, catIdx) => {
          const catServices = services.filter((s) => s.categoryId === cat.id);
          const isEditingThisCat = editingCat?.id === cat.id;

          return (
            <div key={cat.id} className="bg-white border border-[#29292E]/10 rounded-lg overflow-hidden">
              {isEditingThisCat && editingCat ? (
                <form
                  onSubmit={handleSaveCategory}
                  className="px-5 py-4 bg-[#F5F5F7] border-b border-[#29292E]/10 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <input
                      type="text"
                      required
                      value={editingCat.name}
                      onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                      className="sm:col-span-4 px-3 py-1.5 text-sm border border-[#29292E]/15 rounded-md bg-white"
                    />
                    <input
                      type="text"
                      value={editingCat.description}
                      onChange={(e) =>
                        setEditingCat({ ...editingCat, description: e.target.value })
                      }
                      placeholder="Category description"
                      className="sm:col-span-8 px-3 py-1.5 text-sm border border-[#29292E]/15 rounded-md bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingCat(null)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#29292E]/15 rounded-md"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md"
                    >
                      Save Category
                    </button>
                  </div>
                </form>
              ) : (
                <div className="px-5 py-4 bg-[#F5F5F7] border-b border-[#29292E]/10 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#29292E]">{cat.name}</h3>
                    {cat.description && (
                      <p className="text-xs text-[#29292E]/60 mt-0.5">{cat.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#29292E]/60 tabular-nums mr-1">
                      {catServices.length} services
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleCategory(cat)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border ${
                        cat.isEnabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-[#29292E]/15 bg-white text-[#29292E]/60'
                      }`}
                    >
                      {cat.isEnabled ? 'Active' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      disabled={catIdx === 0 || busy}
                      onClick={() => handleMoveCategory(catIdx, -1)}
                      aria-label={`Move ${cat.name} up`}
                      className="p-1 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={catIdx === categories.length - 1 || busy}
                      onClick={() => handleMoveCategory(catIdx, 1)}
                      aria-label={`Move ${cat.name} down`}
                      className="p-1 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCat(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="p-1 text-[#29292E]/70 hover:text-[#F000A8]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {catServices.length === 0 ? (
                <p className="p-5 text-xs text-[#29292E]/60">No services in this category yet.</p>
              ) : (
                <div className="divide-y divide-[#29292E]/8">
                  {catServices.map((svc, idx) => (
                    <div
                      key={svc.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        {svc.imageUrl && (
                          <img
                            src={svc.imageUrl}
                            alt={svc.name}
                            className="w-12 h-12 rounded object-cover border border-[#29292E]/10 shrink-0"
                          />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-[#29292E]">
                            {svc.name}
                            {svc.showPrice && svc.price ? (
                              <span className="ml-2 text-xs font-medium text-[#F000A8] tabular-nums">
                                {svc.price}
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-[#29292E]/65 line-clamp-1 mt-0.5">
                            {svc.description}
                          </p>
                          {svc.whatsappMessage && (
                            <p className="text-[11px] text-[#29292E]/45 line-clamp-1 mt-0.5">
                              WA: &ldquo;{svc.whatsappMessage}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFlag(svc, 'showOnHome')}
                          className={`px-2.5 py-1 text-xs font-medium rounded border ${
                            svc.showOnHome
                              ? 'border-[#91D8F5] bg-[#91D8F5]/20 text-[#29292E]'
                              : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/55'
                          }`}
                        >
                          {svc.showOnHome ? 'Homepage' : 'Services Only'}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleFlag(svc, 'isPublished')}
                          className={`px-2.5 py-1 text-xs font-medium rounded border ${
                            svc.isPublished
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/65'
                          }`}
                        >
                          {svc.isPublished ? 'Published' : 'Draft'}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleFlag(svc, 'isEnabled')}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-[#29292E]/15 text-[#29292E]/75 hover:border-[#29292E]"
                        >
                          {svc.isEnabled ? 'Enabled' : 'Disabled'}
                        </button>

                        <button
                          type="button"
                          disabled={idx === 0 || busy}
                          onClick={() => handleMove(catServices, idx, -1)}
                          aria-label={`Move ${svc.name} up`}
                          className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === catServices.length - 1 || busy}
                          onClick={() => handleMove(catServices, idx, 1)}
                          aria-label={`Move ${svc.name} down`}
                          className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingService(svc)}
                          aria-label={`Edit ${svc.name}`}
                          className="p-1.5 text-[#29292E]/70 hover:text-[#F000A8]"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(svc)}
                          aria-label={`Delete ${svc.name}`}
                          className="p-1.5 text-[#29292E]/60 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleAddCategory}
        className="bg-white border border-[#29292E]/10 rounded-lg p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold text-[#29292E]">Create Additional Service Category</h3>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="Category name (e.g. Bridal Packages)"
            className="sm:col-span-4 px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
          />
          <input
            type="text"
            value={newCatDesc}
            onChange={(e) => setNewCatDesc(e.target.value)}
            placeholder="Short category description"
            className="sm:col-span-6 px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
          />
          <button
            type="submit"
            disabled={busy || !newCatName.trim()}
            className="sm:col-span-2 px-4 py-2 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] disabled:opacity-50 rounded-md"
          >
            Add Category
          </button>
        </div>
      </form>

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="services"
        onSelect={(url) =>
          setEditingService((prev) => (prev ? { ...prev, imageUrl: url } : prev))
        }
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service"
        message={`Remove "${deleteTarget?.name}" permanently from your services directory?`}
        busy={busy}
        onConfirm={handleDeleteService}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

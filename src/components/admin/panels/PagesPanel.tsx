import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, Image as ImageIcon, Plus, Save, Send, Trash2 } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { PageExtras, PageSection, StudioPillar } from '../../../types/cms';
import { MediaPickerModal } from '../MediaPickerModal';

interface PagesPanelProps {
  token: string;
  initialSlug?: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function PagesPanel({ token, initialSlug, onNotify }: PagesPanelProps) {
  const [pages, setPages] = useState<PageSection[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug || 'home');
  const [form, setForm] = useState<PageSection | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const loadPages = async (keepSlug?: string) => {
    setLoading(true);
    try {
      const list = await adminFetch<PageSection[]>('/api/admin/pages', token);
      const sorted = [...list].sort((a, b) => a.displayOrder - b.displayOrder);
      setPages(sorted);
      const targetSlug = keepSlug || selectedSlug || sorted[0]?.slug;
      const found = sorted.find((p) => p.slug === targetSlug) || sorted[0] || null;
      if (found) {
        setSelectedSlug(found.slug);
        setForm(
          found.draftContent
            ? {
                ...found,
                ...found.draftContent,
                extras: found.draftContent.extras || found.extras || {},
              }
            : { ...found, extras: found.extras || {} }
        );
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load pages', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages(initialSlug);
  }, [token, initialSlug]);

  const handleSelectPage = (p: PageSection) => {
    setSelectedSlug(p.slug);
    setForm(
      p.draftContent
        ? {
            ...p,
            ...p.draftContent,
            extras: p.draftContent.extras || p.extras || {},
          }
        : { ...p, extras: p.extras || {} }
    );
  };

  const updateExtras = (patch: Partial<PageExtras>) => {
    setForm((prev) =>
      prev ? { ...prev, extras: { ...(prev.extras || {}), ...patch } } : prev
    );
  };

  const handleAction = async (
    mode: 'draft' | 'publish' | 'unpublish' | 'discard-draft',
    overridePage?: PageSection
  ) => {
    const target = overridePage || form;
    if (!target) return;
    setBusy(true);
    try {
      const updated = await adminFetch<PageSection>(`/api/admin/pages/${target.slug}`, token, {
        method: 'PUT',
        body: JSON.stringify({
          mode,
          title: target.title,
          heading: target.heading,
          subheading: target.subheading,
          body: target.body,
          ctaPrimaryLabel: target.ctaPrimaryLabel,
          ctaPrimaryLink: target.ctaPrimaryLink,
          ctaSecondaryLabel: target.ctaSecondaryLabel,
          ctaSecondaryLink: target.ctaSecondaryLink,
          imageUrl: target.imageUrl,
          seoTitle: target.seoTitle,
          seoDescription: target.seoDescription,
          extras: target.extras || {},
          isEnabled: target.isEnabled,
          displayOrder: target.displayOrder,
        }),
      });
      await loadPages(updated.slug);
      const msg =
        mode === 'draft'
          ? `Saved draft for ${updated.title}.`
          : mode === 'unpublish'
          ? `Unpublished ${updated.title}.`
          : mode === 'discard-draft'
          ? `Discarded draft changes for ${updated.title}.`
          : `Published ${updated.title} to the live website.`;
      onNotify(msg);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Action failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleMoveSection = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= pages.length) return;
    const a = pages[index];
    const b = pages[swapIdx];
    setBusy(true);
    try {
      await adminFetch(`/api/admin/pages/${a.slug}`, token, {
        method: 'PUT',
        body: JSON.stringify({ mode: 'publish', displayOrder: b.displayOrder }),
      });
      await adminFetch(`/api/admin/pages/${b.slug}`, token, {
        method: 'PUT',
        body: JSON.stringify({ mode: 'publish', displayOrder: a.displayOrder }),
      });
      await loadPages(selectedSlug);
      onNotify('Section display order updated.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to reorder sections', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !form) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading page sections...</p>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 bg-white border border-[#29292E]/10 rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#29292E]/10">
          <h2 className="text-sm font-semibold text-[#29292E]">Website Sections</h2>
          <p className="text-xs text-[#29292E]/55 mt-0.5">
            Select a section to edit, draft, preview, or reorder.
          </p>
        </div>

        <div className="divide-y divide-[#29292E]/8">
          {pages.map((p, idx) => {
            const active = p.slug === selectedSlug;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 px-4 py-3 ${
                  active ? 'bg-[#F5F5F7]' : 'hover:bg-[#F5F5F7]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectPage(p)}
                  className="flex-1 text-left"
                >
                  <p className={`text-sm font-semibold ${active ? 'text-[#F000A8]' : 'text-[#29292E]'}`}>
                    {p.title}
                  </p>
                  <p className="text-xs text-[#29292E]/55">
                    {!p.isEnabled
                      ? 'Disabled'
                      : p.hasUnpublishedDraft
                      ? 'Draft pending'
                      : p.status === 'published'
                      ? 'Published'
                      : 'Unpublished'}
                  </p>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || busy}
                    onClick={() => handleMoveSection(idx, -1)}
                    aria-label={`Move ${p.title} up`}
                    className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === pages.length - 1 || busy}
                    onClick={() => handleMoveSection(idx, 1)}
                    aria-label={`Move ${p.title} down`}
                    className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-8 bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29292E]/10">
          <div>
            <h2 className="text-lg font-semibold text-[#29292E]">{form.title} Section</h2>
            <p className="text-xs text-[#29292E]/60 mt-0.5">
              Status: {form.status === 'published' ? 'Published' : 'Unpublished'}
              {form.hasUnpublishedDraft ? ' · Editing saved draft' : ''}
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#29292E] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isEnabled}
              onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })}
              className="accent-[#F000A8] w-4 h-4"
            />
            <span>Section Enabled on Website</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Section Heading / Hero Headline
            </label>
            <input
              type="text"
              value={form.heading}
              onChange={(e) => setForm({ ...form, heading: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Supporting Text / Subheading
            </label>
            <textarea
              rows={2}
              value={form.subheading}
              onChange={(e) => setForm({ ...form, subheading: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Body Paragraphs
            </label>
            <textarea
              rows={5}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Primary CTA Label
            </label>
            <input
              type="text"
              value={form.ctaPrimaryLabel}
              onChange={(e) => setForm({ ...form, ctaPrimaryLabel: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Primary CTA Destination (`#services`, `whatsapp-appointment`, `whatsapp-training`, or URL)
            </label>
            <input
              type="text"
              value={form.ctaPrimaryLink}
              onChange={(e) => setForm({ ...form, ctaPrimaryLink: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Secondary CTA Label
            </label>
            <input
              type="text"
              value={form.ctaSecondaryLabel}
              onChange={(e) => setForm({ ...form, ctaSecondaryLabel: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Secondary CTA Link
            </label>
            <input
              type="text"
              value={form.ctaSecondaryLink}
              onChange={(e) => setForm({ ...form, ctaSecondaryLink: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
              Section Image
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {form.imageUrl && (
                <img
                  src={form.imageUrl}
                  alt={form.title}
                  className="w-28 h-20 object-cover rounded-md border border-[#29292E]/10 bg-[#F5F5F7]"
                />
              )}
              <div className="flex-1 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="/uploads/website/..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Choose / Upload</span>
                </button>
              </div>
            </div>
          </div>

          <div className="sm:col-span-2 pt-3 border-t border-[#29292E]/10 grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Page SEO Title (Browser Tab &amp; Search Title)
              </label>
              <input
                type="text"
                value={form.seoTitle || ''}
                onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                placeholder="e.g. Services | Laidby Richy Studio"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                Page SEO Meta Description
              </label>
              <textarea
                rows={2}
                value={form.seoDescription || ''}
                onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                placeholder="Concise page summary for search engines..."
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
              />
            </div>
          </div>

          {form.slug === 'about' && (
            <div className="sm:col-span-2 pt-4 border-t border-[#29292E]/10 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#29292E]">
                  About Page Mission, Vision &amp; Studio Philosophy Pillars
                </h3>
                <p className="text-xs text-[#29292E]/60 mt-0.5">
                  Displayed on the dedicated About page while keeping the homepage About section intact.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Mission Title
                  </label>
                  <input
                    type="text"
                    value={form.extras?.missionTitle || ''}
                    onChange={(e) => updateExtras({ missionTitle: e.target.value })}
                    placeholder="Our Mission"
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Vision Title
                  </label>
                  <input
                    type="text"
                    value={form.extras?.visionTitle || ''}
                    onChange={(e) => updateExtras({ visionTitle: e.target.value })}
                    placeholder="Our Vision"
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Mission Statement
                  </label>
                  <textarea
                    rows={3}
                    value={form.extras?.missionText || ''}
                    onChange={(e) => updateExtras({ missionText: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Vision Statement
                  </label>
                  <textarea
                    rows={3}
                    value={form.extras?.visionText || ''}
                    onChange={(e) => updateExtras({ visionText: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#29292E]">
                    Studio Philosophy Pillars
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next: StudioPillar[] = [
                        ...(form.extras?.pillars || []),
                        { title: '', description: '' },
                      ];
                      updateExtras({ pillars: next });
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F000A8]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Pillar</span>
                  </button>
                </div>

                {(form.extras?.pillars || []).map((pillar, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#F5F5F7]/70 border border-[#29292E]/10 rounded-md space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={pillar.title}
                        onChange={(e) => {
                          const next = [...(form.extras?.pillars || [])];
                          next[idx] = { ...pillar, title: e.target.value };
                          updateExtras({ pillars: next });
                        }}
                        placeholder="Pillar title"
                        className="flex-1 px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = (form.extras?.pillars || []).filter((_, i) => i !== idx);
                          updateExtras({ pillars: next });
                        }}
                        aria-label="Remove pillar"
                        className="p-1.5 text-[#29292E]/60 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={pillar.description}
                      onChange={(e) => {
                        const next = [...(form.extras?.pillars || [])];
                        next[idx] = { ...pillar, description: e.target.value };
                        updateExtras({ pillars: next });
                      }}
                      placeholder="Pillar description"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {form.slug === 'home' && (
            <div className="sm:col-span-2 pt-4 border-t border-[#29292E]/10 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#29292E]">
                  Homepage Trending Lookbook &amp; Promotional Banner
                </h3>
                <p className="text-xs text-[#29292E]/60 mt-0.5">
                  Customize Trending Lookbook headings and optionally toggle a promotional callout banner on the homepage.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Trending Section Eyebrow
                  </label>
                  <input
                    type="text"
                    value={form.extras?.trendingEyebrow || ''}
                    onChange={(e) => updateExtras({ trendingEyebrow: e.target.value })}
                    placeholder="Signature Lookbook"
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Trending Section Heading
                  </label>
                  <input
                    type="text"
                    value={form.extras?.trendingHeading || ''}
                    onChange={(e) => updateExtras({ trendingHeading: e.target.value })}
                    placeholder="Trending Styles & Inspiration"
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Trending Section Subheading
                  </label>
                  <input
                    type="text"
                    value={form.extras?.trendingSubheading || ''}
                    onChange={(e) => updateExtras({ trendingSubheading: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#29292E]/10 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#29292E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.extras?.promoEnabled)}
                    onChange={(e) => updateExtras({ promoEnabled: e.target.checked })}
                    className="accent-[#F000A8] w-4 h-4"
                  />
                  <span>Show Promotional CTA Banner on Homepage</span>
                </label>

                {form.extras?.promoEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[#F5F5F7]/70 rounded-md border border-[#29292E]/10">
                    <div>
                      <label className="block text-xs font-semibold text-[#29292E] mb-1">
                        Promo Eyebrow
                      </label>
                      <input
                        type="text"
                        value={form.extras?.promoEyebrow || ''}
                        onChange={(e) => updateExtras({ promoEyebrow: e.target.value })}
                        placeholder="Studio Spotlight"
                        className="w-full px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#29292E] mb-1">
                        Promo Heading
                      </label>
                      <input
                        type="text"
                        value={form.extras?.promoHeading || ''}
                        onChange={(e) => updateExtras({ promoHeading: e.target.value })}
                        placeholder="Bridal & Event Bookings Now Open"
                        className="w-full px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#29292E] mb-1">
                        Promo Message
                      </label>
                      <textarea
                        rows={2}
                        value={form.extras?.promoBody || ''}
                        onChange={(e) => updateExtras({ promoBody: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#29292E] mb-1">
                        Promo CTA Label
                      </label>
                      <input
                        type="text"
                        value={form.extras?.promoCtaLabel || ''}
                        onChange={(e) => updateExtras({ promoCtaLabel: e.target.value })}
                        placeholder="Book Your Session"
                        className="w-full px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#29292E] mb-1">
                        Promo CTA Link
                      </label>
                      <input
                        type="text"
                        value={form.extras?.promoCtaLink || ''}
                        onChange={(e) => updateExtras({ promoCtaLink: e.target.value })}
                        placeholder="whatsapp-appointment or /services"
                        className="w-full px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {form.slug === 'contact' && (
            <div className="sm:col-span-2 pt-4 border-t border-[#29292E]/10 space-y-4">
              <h3 className="text-sm font-semibold text-[#29292E]">
                Studio Hours &amp; Arrival Directions
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Studio Opening Hours
                  </label>
                  <input
                    type="text"
                    value={form.extras?.hoursText || ''}
                    onChange={(e) => updateExtras({ hoursText: e.target.value })}
                    placeholder="Tue – Sun, 9:00 AM – 7:00 PM"
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Arrival / Landmark Note
                  </label>
                  <input
                    type="text"
                    value={form.extras?.directionsNote || ''}
                    onChange={(e) => updateExtras({ directionsNote: e.target.value })}
                    placeholder="Located in Weija Tetegu — message on WhatsApp for exact pin."
                    className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[#29292E]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction('draft')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#29292E] bg-[#F5F5F7] hover:bg-[#29292E]/10 rounded-md transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save as Draft</span>
            </button>

            <a
              href="/admin/preview"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#29292E] border border-[#29292E]/15 hover:border-[#F000A8] rounded-md transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Changes</span>
            </a>

            {form.hasUnpublishedDraft && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('discard-draft')}
                className="px-3 py-2 text-xs font-medium text-[#29292E]/65 hover:text-red-600"
              >
                Discard Draft
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {form.status === 'published' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('unpublish')}
                className="px-4 py-2 text-xs font-semibold text-[#29292E] border border-[#29292E]/15 hover:bg-red-50 hover:text-red-700 rounded-md transition-colors"
              >
                Unpublish
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction('publish')}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] disabled:opacity-60 rounded-md transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{busy ? 'Saving...' : 'Publish Live'}</span>
            </button>
          </div>
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="website"
        onSelect={(url) => setForm((prev) => (prev ? { ...prev, imageUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}

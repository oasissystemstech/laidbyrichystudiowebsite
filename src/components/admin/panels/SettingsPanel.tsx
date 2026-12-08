import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react';
import {
  adminFetch,
  extractMapIframeSrc,
  isShortMapShareLink,
  resolveDirectionsUrl,
  resolveGoogleMapsEmbedUrl,
} from '../../../lib/api';
import { resolveSocialShareMetadata } from '../../../lib/socialMeta';
import type { BusinessDayHours, HeroSlide, NavLinkItem, SiteSettings } from '../../../types/cms';
import { MediaPickerModal } from '../MediaPickerModal';

const DEFAULT_HOURS_PRESET: BusinessDayHours[] = [
  { day: 'Monday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Tuesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Wednesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Thursday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Friday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Saturday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Sunday', isClosed: false, openTime: '1:00 PM', closeTime: '8:00 PM' },
];

interface SettingsPanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SettingsPanel({ token, onNotify }: SettingsPanelProps) {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<
    'mainLogoUrl' | 'altLogoUrl' | 'faviconUrl' | 'ogImageUrl' | null
  >(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      adminFetch<SiteSettings>('/api/admin/settings', token),
      adminFetch<HeroSlide[]>('/api/admin/hero-slides', token).catch(() => [] as HeroSlide[]),
    ])
      .then(([data, slides]) => {
        setSettings(data);
        setHeroSlides(Array.isArray(slides) ? slides : []);
      })
      .catch((err: unknown) =>
        onNotify(err instanceof Error ? err.message : 'Failed to load settings', true)
      )
      .finally(() => setLoading(false));
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      const rawMapUrl = (settings.mapUrl || '').trim();
      const rawMapEmbed = extractMapIframeSrc(settings.mapEmbedUrl);
      const normalizedMapUrl = rawMapUrl
        ? /^https?:\/\//i.test(rawMapUrl)
          ? rawMapUrl
          : resolveDirectionsUrl(rawMapUrl, rawMapEmbed, settings.location)
        : '';
      const normalizedEmbedUrl =
        rawMapEmbed || rawMapUrl
          ? resolveGoogleMapsEmbedUrl(rawMapEmbed, normalizedMapUrl || rawMapUrl, settings.location)
          : '';

      const payload: SiteSettings = {
        ...settings,
        mapUrl: normalizedMapUrl,
        mapEmbedUrl: normalizedEmbedUrl,
      };

      const updated = await adminFetch<SiteSettings>('/api/admin/settings', token, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setSettings(updated);
      onNotify('Brand, contact, and SEO settings saved and live.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    try {
      await adminFetch('/api/admin/auth/change-password', token, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      onNotify('Your administrator password has been updated.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Password update failed', true);
    } finally {
      setPwBusy(false);
    }
  };

  if (loading || !settings) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading brand and website settings...</p>;
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#29292E]">Brand &amp; Website Settings</h2>
            <p className="text-xs text-[#29292E]/60">
              Changes saved here update the public website immediately.
            </p>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Saving...' : 'Save All Settings'}</span>
          </button>
        </div>

        {/* Business Information */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#29292E] pb-2 border-b border-[#29292E]/10">
            Business Information
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Business Name</label>
              <input
                type="text"
                value={settings.businessName}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Location</label>
              <input
                type="text"
                value={settings.location}
                onChange={(e) => setSettings({ ...settings, location: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Telephone</label>
              <input
                type="text"
                value={settings.telephone}
                onChange={(e) => setSettings({ ...settings, telephone: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">WhatsApp Number</label>
              <input
                type="text"
                value={settings.whatsapp}
                onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Official Email Address
              </label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                placeholder="imrichlove0883@icloud.com"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Business Description</label>
              <input
                type="text"
                value={settings.description}
                onChange={(e) => setSettings({ ...settings, description: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
          </div>
        </div>

        {/* WhatsApp & Contact Settings */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#29292E] pb-2 border-b border-[#29292E]/10">
            WhatsApp Enquiry Messages &amp; Map Embed
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Floating WhatsApp Button Default Message
              </label>
              <textarea
                rows={2}
                value={settings.whatsappDefaultMsg}
                onChange={(e) =>
                  setSettings({ ...settings, whatsappDefaultMsg: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                WhatsApp Appointment Enquiry Message
              </label>
              <textarea
                rows={2}
                value={settings.whatsappAppointmentMsg}
                onChange={(e) =>
                  setSettings({ ...settings, whatsappAppointmentMsg: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                WhatsApp Service Booking Template (use <code className="text-[#F000A8]">{'{service}'}</code> for service name)
              </label>
              <textarea
                rows={2}
                value={settings.whatsappServiceTemplate}
                onChange={(e) =>
                  setSettings({ ...settings, whatsappServiceTemplate: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                WhatsApp Trending Style Template (use <code className="text-[#F000A8]">{'{style}'}</code> for style name)
              </label>
              <textarea
                rows={2}
                value={settings.whatsappStyleTemplate}
                onChange={(e) =>
                  setSettings({ ...settings, whatsappStyleTemplate: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                WhatsApp Training Enquiry Message
              </label>
              <textarea
                rows={2}
                value={settings.whatsappTrainingMsg}
                onChange={(e) =>
                  setSettings({ ...settings, whatsappTrainingMsg: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#29292E]/10">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Official Google Maps URL or GPS Address (used for &ldquo;GET DIRECTIONS&rdquo;)
                </label>
                <input
                  type="text"
                  value={settings.mapUrl || ''}
                  onChange={(e) => setSettings({ ...settings, mapUrl: e.target.value })}
                  placeholder="https://www.google.com/maps/place/... or 5.5518, -0.3095"
                  className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <p className="mt-1 text-[11px] text-[#29292E]/55">
                  Paste any Google Maps link, coordinates, or street/GPS address.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Interactive Map Embed URL / Link / GPS Coordinates
                </label>
                <input
                  type="text"
                  value={settings.mapEmbedUrl || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, mapEmbedUrl: extractMapIframeSrc(e.target.value) })
                  }
                  placeholder="https://www.google.com/maps/... or 5.5518, -0.3095"
                  className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <p className="mt-1 text-[11px] text-[#29292E]/55">
                  {isShortMapShareLink(settings.mapEmbedUrl)
                    ? 'Note: Short share links (maps.app.goo.gl) work for Get Directions; for an exact pin on the map, paste the full google.com/maps/place/... URL or GPS coordinates (e.g. 5.5518125, -0.3095625).'
                    : 'Supports Google Maps place URLs, iframe embed code, or GPS coordinates — automatically converted to an iframe-safe map.'}
                </p>
              </div>
            </div>
            {(() => {
              const previewEmbed = resolveGoogleMapsEmbedUrl(
                settings.mapEmbedUrl,
                settings.mapUrl,
                settings.location
              );
              if (!previewEmbed) return null;
              return (
                <div className="pt-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#29292E]/65 mb-2">
                    Live Map Pin Preview
                  </p>
                  <div className="h-56 w-full rounded-lg overflow-hidden border border-[#29292E]/15 bg-[#F5F5F7]">
                    <iframe
                      key={previewEmbed}
                      src={previewEmbed}
                      title="Admin Studio Location Map Preview"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="w-full h-full border-0"
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Business Working Hours */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#29292E]/10">
            <div>
              <h3 className="text-sm font-semibold text-[#29292E]">
                Business Working Hours
              </h3>
              <p className="text-xs text-[#29292E]/60">
                Customize opening hours, closing times, or closed status for any day of the week.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const hours = settings.businessHours?.length
                    ? settings.businessHours
                    : DEFAULT_HOURS_PRESET;
                  const mon = hours[0] || DEFAULT_HOURS_PRESET[0];
                  const next = hours.map((h, i) =>
                    i < 6
                      ? {
                          ...h,
                          isClosed: mon.isClosed,
                          openTime: mon.openTime,
                          closeTime: mon.closeTime,
                        }
                      : h
                  );
                  setSettings({ ...settings, businessHours: next });
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#91D8F5]/30 rounded-md text-[#29292E]"
              >
                Copy Monday to Mon–Sat
              </button>
              <button
                type="button"
                onClick={() =>
                  setSettings({ ...settings, businessHours: DEFAULT_HOURS_PRESET })
                }
                className="px-3 py-1.5 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#29292E]/10 rounded-md text-[#29292E]"
              >
                Reset Official Hours
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {(settings.businessHours?.length ? settings.businessHours : DEFAULT_HOURS_PRESET).map(
              (item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-2.5 bg-[#F5F5F7]/60 border border-[#29292E]/10 rounded-md"
                >
                  <input
                    type="text"
                    value={item.day}
                    onChange={(e) => {
                      const next = [...(settings.businessHours || DEFAULT_HOURS_PRESET)];
                      next[idx] = { ...item, day: e.target.value };
                      setSettings({ ...settings, businessHours: next });
                    }}
                    className="sm:col-span-3 px-3 py-1.5 text-sm font-semibold bg-white border border-[#29292E]/15 rounded-md"
                  />
                  <input
                    type="text"
                    disabled={item.isClosed}
                    value={item.openTime}
                    onChange={(e) => {
                      const next = [...(settings.businessHours || DEFAULT_HOURS_PRESET)];
                      next[idx] = { ...item, openTime: e.target.value };
                      setSettings({ ...settings, businessHours: next });
                    }}
                    placeholder="8:00 AM"
                    className="sm:col-span-3 px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md disabled:opacity-45"
                  />
                  <input
                    type="text"
                    disabled={item.isClosed}
                    value={item.closeTime}
                    onChange={(e) => {
                      const next = [...(settings.businessHours || DEFAULT_HOURS_PRESET)];
                      next[idx] = { ...item, closeTime: e.target.value };
                      setSettings({ ...settings, businessHours: next });
                    }}
                    placeholder="8:00 PM"
                    className="sm:col-span-3 px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md disabled:opacity-45"
                  />
                  <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs font-semibold text-[#29292E] cursor-pointer px-1">
                    <input
                      type="checkbox"
                      checked={item.isClosed}
                      onChange={(e) => {
                        const next = [...(settings.businessHours || DEFAULT_HOURS_PRESET)];
                        next[idx] = { ...item, isClosed: e.target.checked };
                        setSettings({ ...settings, businessHours: next });
                      }}
                      className="accent-[#F000A8] w-4 h-4"
                    />
                    <span>Closed All Day</span>
                  </label>
                </div>
              )
            )}
          </div>
        </div>

        {/* Social Media */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#29292E] pb-2 border-b border-[#29292E]/10">
            Official Social Media Profiles
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Instagram URL</label>
              <input
                type="url"
                value={settings.instagramUrl}
                onChange={(e) => setSettings({ ...settings, instagramUrl: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">TikTok Profile URL</label>
              <input
                type="url"
                value={settings.tiktokUrl}
                onChange={(e) => setSettings({ ...settings, tiktokUrl: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Snapchat Username / URL</label>
              <input
                type="text"
                value={settings.snapchatUsername}
                onChange={(e) => setSettings({ ...settings, snapchatUsername: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#29292E]/75">
                Additional Social Profiles
              </span>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    additionalSocials: [...settings.additionalSocials, { label: '', url: '' }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#F000A8]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Profile</span>
              </button>
            </div>

            {settings.additionalSocials.map((soc, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={soc.label}
                  onChange={(e) => {
                    const next = [...settings.additionalSocials];
                    next[idx] = { ...soc, label: e.target.value };
                    setSettings({ ...settings, additionalSocials: next });
                  }}
                  placeholder="Platform label"
                  className="sm:col-span-4 px-3 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <input
                  type="url"
                  value={soc.url}
                  onChange={(e) => {
                    const next = [...settings.additionalSocials];
                    next[idx] = { ...soc, url: e.target.value };
                    setSettings({ ...settings, additionalSocials: next });
                  }}
                  placeholder="https://..."
                  className="sm:col-span-7 px-3 py-2 text-sm border border-[#29292E]/15 rounded-md"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = settings.additionalSocials.filter((_, i) => i !== idx);
                    setSettings({ ...settings, additionalSocials: next });
                  }}
                  className="sm:col-span-1 p-2 text-[#29292E]/60 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Branding & Assets */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#29292E] pb-2 border-b border-[#29292E]/10">
            Branding &amp; Colours
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['mainLogoUrl', 'Main Logo'],
                ['altLogoUrl', 'Alternative Logo'],
                ['faviconUrl', 'Favicon'],
                ['ogImageUrl', 'Social Sharing Image (OG)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-semibold mb-1.5">{label}</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                    className="flex-1 px-3 py-2 text-xs border border-[#29292E]/15 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget(key)}
                    className="px-3 py-2 text-xs font-semibold bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
                {key === 'ogImageUrl' && heroSlides.filter((s) => s.imageUrl).length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#29292E]/60">Use Hero Slide:</span>
                    {heroSlides
                      .filter((s) => Boolean(s.imageUrl?.trim()))
                      .map((slide, idx) => {
                        const active = settings.ogImageUrl === slide.imageUrl;
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            onClick={() =>
                              setSettings({ ...settings, ogImageUrl: slide.imageUrl })
                            }
                            className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors ${
                              active
                                ? 'border-[#F000A8] bg-[#F000A8]/10 text-[#F000A8]'
                                : 'border-[#29292E]/15 bg-[#F5F5F7] text-[#29292E]/75 hover:border-[#F000A8]'
                            }`}
                          >
                            Slide {idx + 1}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
            {(
              [
                ['hotPink', 'Hot Pink'],
                ['lightBlue', 'Light Blue'],
                ['charcoal', 'Charcoal'],
                ['white', 'White'],
                ['softGrey', 'Soft Grey'],
              ] as const
            ).map(([colorKey, colorLabel]) => (
              <div key={colorKey} className="border border-[#29292E]/10 rounded-md p-2.5">
                <label className="block text-[11px] font-semibold text-[#29292E]/70 mb-1">
                  {colorLabel}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.brandColors[colorKey]}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        brandColors: { ...settings.brandColors, [colorKey]: e.target.value },
                      })
                    }
                    className="w-7 h-7 rounded cursor-pointer border-0"
                  />
                  <span className="font-mono text-xs text-[#29292E]">
                    {settings.brandColors[colorKey]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SEO & Footer */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#29292E] pb-2 border-b border-[#29292E]/10">
            SEO, Footer &amp; Metadata
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Website Title</label>
              <input
                type="text"
                value={settings.siteTitle}
                onChange={(e) => setSettings({ ...settings, siteTitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">Meta Description</label>
              <textarea
                rows={2}
                value={settings.metaDescription}
                onChange={(e) => setSettings({ ...settings, metaDescription: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">SEO Keywords</label>
              <input
                type="text"
                value={settings.seoKeywords}
                onChange={(e) => setSettings({ ...settings, seoKeywords: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Footer Statement</label>
              <input
                type="text"
                value={settings.footerDescription}
                onChange={(e) => setSettings({ ...settings, footerDescription: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Copyright Text</label>
              <input
                type="text"
                value={settings.copyrightText}
                onChange={(e) => setSettings({ ...settings, copyrightText: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
          </div>

          {(() => {
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            const preview = resolveSocialShareMetadata({
              settings,
              heroSlides,
              origin,
              pathname: '/',
            });
            return (
              <div className="pt-3 border-t border-[#29292E]/10">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#29292E]/65 mb-2">
                  Shared Link Card Preview (WhatsApp, iMessage &amp; Social)
                </p>
                <div className="max-w-md border border-[#29292E]/15 rounded-lg overflow-hidden bg-[#F5F5F7]/60">
                  {preview.imageUrl && (
                    <div className="h-44 w-full bg-[#19191E] overflow-hidden">
                      <img
                        src={preview.imageUrl}
                        alt={preview.imageAlt}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}
                  <div className="p-3.5 bg-white space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#29292E]/50 truncate">
                      {origin.replace(/^https?:\/\//, '') || 'laidbyrichystudio.com'}
                    </p>
                    <p className="text-sm font-semibold text-[#29292E] leading-snug">
                      {preview.title}
                    </p>
                    <p className="text-xs text-[#29292E]/70 line-clamp-2 leading-relaxed">
                      {preview.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Navigation Menu & Global CTA */}
        <div className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#29292E]/10">
            <div>
              <h3 className="text-sm font-semibold text-[#29292E]">
                Navigation Menu &amp; Global Header CTA
              </h3>
              <p className="text-xs text-[#29292E]/60">
                Control top navigation links, order, visibility, and the primary Book Now header button.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next: NavLinkItem[] = [
                  ...(settings.navLinks || []),
                  { label: 'New Link', to: '/', slug: '', isEnabled: true },
                ];
                setSettings({ ...settings, navLinks: next });
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F000A8]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Nav Link</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Global Header CTA Button Label
              </label>
              <input
                type="text"
                value={settings.globalCtaLabel || ''}
                onChange={(e) => setSettings({ ...settings, globalCtaLabel: e.target.value })}
                placeholder="Book Now"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Global Header CTA Link (`whatsapp-appointment`, `/contact`, or URL)
              </label>
              <input
                type="text"
                value={settings.globalCtaLink || ''}
                onChange={(e) => setSettings({ ...settings, globalCtaLink: e.target.value })}
                placeholder="whatsapp-appointment"
                className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            {(settings.navLinks || []).map((nav, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 bg-[#F5F5F7]/60 border border-[#29292E]/10 rounded-md"
              >
                <input
                  type="text"
                  value={nav.label}
                  onChange={(e) => {
                    const next = [...(settings.navLinks || [])];
                    next[idx] = { ...nav, label: e.target.value };
                    setSettings({ ...settings, navLinks: next });
                  }}
                  placeholder="Label"
                  className="sm:col-span-3 px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                />
                <input
                  type="text"
                  value={nav.to}
                  onChange={(e) => {
                    const next = [...(settings.navLinks || [])];
                    next[idx] = { ...nav, to: e.target.value };
                    setSettings({ ...settings, navLinks: next });
                  }}
                  placeholder="/services"
                  className="sm:col-span-3 px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                />
                <input
                  type="text"
                  value={nav.slug}
                  onChange={(e) => {
                    const next = [...(settings.navLinks || [])];
                    next[idx] = { ...nav, slug: e.target.value };
                    setSettings({ ...settings, navLinks: next });
                  }}
                  placeholder="Page slug (optional)"
                  className="sm:col-span-2 px-3 py-1.5 text-sm bg-white border border-[#29292E]/15 rounded-md"
                />
                <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#29292E] cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={nav.isEnabled}
                    onChange={(e) => {
                      const next = [...(settings.navLinks || [])];
                      next[idx] = { ...nav, isEnabled: e.target.checked };
                      setSettings({ ...settings, navLinks: next });
                    }}
                    className="accent-[#F000A8] w-4 h-4"
                  />
                  <span>Visible</span>
                </label>
                <div className="sm:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...(settings.navLinks || [])];
                      const [moved] = next.splice(idx, 1);
                      next.splice(idx - 1, 0, moved);
                      setSettings({ ...settings, navLinks: next });
                    }}
                    aria-label="Move nav link up"
                    className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === (settings.navLinks || []).length - 1}
                    onClick={() => {
                      const next = [...(settings.navLinks || [])];
                      const [moved] = next.splice(idx, 1);
                      next.splice(idx + 1, 0, moved);
                      setSettings({ ...settings, navLinks: next });
                    }}
                    aria-label="Move nav link down"
                    className="p-1.5 text-[#29292E]/60 hover:text-[#29292E] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (settings.navLinks || []).filter((_, i) => i !== idx);
                      setSettings({ ...settings, navLinks: next });
                    }}
                    aria-label="Remove nav link"
                    className="p-1.5 text-[#29292E]/60 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* Own Password Update */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4"
      >
        <h3 className="text-sm font-semibold text-[#29292E] pb-2 border-b border-[#29292E]/10">
          Update Your Password
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">New Password (8+ chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={pwBusy}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md"
          >
            {pwBusy ? 'Updating...' : 'Change Password'}
          </button>
        </div>
      </form>

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        token={token}
        defaultBucket="brand"
        onSelect={(url) => {
          if (!pickerTarget) return;
          setSettings((prev) => (prev ? { ...prev, [pickerTarget]: url } : prev));
        }}
        onClose={() => setPickerTarget(null)}
      />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Save } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { CeoProfile } from '../../../types/cms';
import { MediaPickerModal } from '../MediaPickerModal';

interface CeoProfilePanelProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CeoProfilePanel({ token, onNotify }: CeoProfilePanelProps) {
  const [profile, setProfile] = useState<CeoProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    adminFetch<CeoProfile>('/api/admin/ceo-profile', token)
      .then((data) => setProfile(data))
      .catch((err: unknown) =>
        onNotify(err instanceof Error ? err.message : 'Failed to load CEO profile', true)
      )
      .finally(() => setLoading(false));
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      const updated = await adminFetch<CeoProfile>('/api/admin/ceo-profile', token, {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      setProfile(updated);
      onNotify(
        updated.isPublished && updated.isEnabled && updated.fullName.trim()
          ? 'Founder & CEO profile published on the About page.'
          : 'Founder & CEO profile saved.'
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !profile) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading Founder &amp; CEO profile...</p>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#29292E]">
            Founder &amp; CEO Profile (About Page)
          </h2>
          <p className="text-xs text-[#29292E]/60">
            This section only appears publicly on the About page once enabled, published, and the Full Name is entered.
          </p>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] rounded-md transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>{busy ? 'Saving...' : 'Save CEO Profile'}</span>
        </button>
      </div>

      <div className="bg-white border border-[#29292E]/10 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#29292E]/10">
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={profile.isEnabled}
                onChange={(e) => setProfile({ ...profile, isEnabled: e.target.checked })}
                className="accent-[#F000A8] w-4 h-4"
              />
              <span>Enable CEO Section on About Page</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={profile.isPublished}
                onChange={(e) => setProfile({ ...profile, isPublished: e.target.checked })}
                className="accent-[#F000A8] w-4 h-4"
              />
              <span>Published Live</span>
            </label>
          </div>

          <span className="text-xs text-[#29292E]/60">
            Status:{' '}
            {profile.isEnabled && profile.isPublished && profile.fullName.trim()
              ? 'Visible on /about'
              : 'Hidden until name & publish enabled'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Section Heading</label>
            <input
              type="text"
              value={profile.sectionHeading}
              onChange={(e) => setProfile({ ...profile, sectionHeading: e.target.value })}
              placeholder="Meet Our Founder & CEO"
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Display Order</label>
            <input
              type="number"
              min={1}
              value={profile.displayOrder}
              onChange={(e) =>
                setProfile({ ...profile, displayOrder: Number(e.target.value) || 1 })
              }
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">CEO Full Name</label>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              placeholder="Enter founder's full name"
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Title / Role</label>
            <input
              type="text"
              value={profile.title}
              onChange={(e) => setProfile({ ...profile, title: e.target.value })}
              placeholder="Founder & CEO"
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1.5">Short Intro Copy</label>
            <textarea
              rows={2}
              value={profile.introCopy}
              onChange={(e) => setProfile({ ...profile, introCopy: e.target.value })}
              placeholder="Optional short introductory sentence..."
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1.5">Biography / Story</label>
            <textarea
              rows={5}
              value={profile.bio}
              onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              placeholder="Share the founder's vision and story when ready..."
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold">
                Quote or Leadership Statement
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer text-[#29292E]/80">
                <input
                  type="checkbox"
                  checked={profile.showStatement !== false}
                  onChange={(e) => setProfile({ ...profile, showStatement: e.target.checked })}
                  className="accent-[#F000A8] w-4 h-4"
                />
                <span>Display Quote on About Page</span>
              </label>
            </div>
            <textarea
              rows={2}
              value={profile.statement}
              onChange={(e) => setProfile({ ...profile, statement: e.target.value })}
              placeholder="Optional founder quote..."
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1.5">CEO Portrait Image</label>
            <div className="flex flex-wrap items-center gap-3">
              {profile.imageUrl && (
                <img
                  src={profile.imageUrl}
                  alt={profile.fullName || 'CEO Portrait'}
                  className="w-16 h-20 object-cover object-top rounded border border-[#29292E]/10"
                />
              )}
              <input
                type="text"
                value={profile.imageUrl}
                onChange={(e) => setProfile({ ...profile, imageUrl: e.target.value })}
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
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        token={token}
        defaultBucket="website"
        onSelect={(url) => setProfile((prev) => (prev ? { ...prev, imageUrl: url } : prev))}
        onClose={() => setPickerOpen(false)}
      />
    </form>
  );
}

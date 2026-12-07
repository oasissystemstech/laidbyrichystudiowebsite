import React, { useEffect, useState } from 'react';
import {
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  MapPin,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { AdminOverviewStats, PageSection } from '../../../types/cms';

export type AdminTabId =
  | 'overview'
  | 'hero'
  | 'pages'
  | 'services'
  | 'trending'
  | 'tiktok'
  | 'gallery'
  | 'media'
  | 'training'
  | 'ceo'
  | 'settings'
  | 'admins';

interface OverviewPanelProps {
  token: string;
  onNavigate: (tab: AdminTabId, focusSlug?: string) => void;
}

export function OverviewPanel({ token, onNavigate }: OverviewPanelProps) {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [pages, setPages] = useState<PageSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      adminFetch<AdminOverviewStats>('/api/admin/overview', token),
      adminFetch<PageSection[]>('/api/admin/pages', token),
    ])
      .then(([overviewData, pagesData]) => {
        setStats(overviewData);
        setPages(pagesData);
        setError('');
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load overview'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading studio overview...</p>;
  }

  if (error || !stats) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
        {error || 'Unable to load dashboard overview.'}
      </div>
    );
  }

  const statRows = [
    {
      label: 'Hero Slides',
      value: `${stats.publishedHeroSlides} / ${stats.totalHeroSlides}`,
    },
    {
      label: 'Active Services',
      value: `${stats.publishedServices} / ${stats.totalServices}`,
    },
    {
      label: 'Trending Styles',
      value: `${stats.publishedTrending} / ${stats.totalTrending}`,
    },
    {
      label: 'Gallery Images',
      value: `${stats.publishedGallery} / ${stats.totalGallery}`,
    },
    {
      label: 'TikTok Videos',
      value: `${stats.publishedVideos} / ${stats.totalVideos}`,
    },
    {
      label: 'Published Pages',
      value: `${stats.publishedPages} / ${stats.totalPages}`,
    },
  ];

  const quickActions: { label: string; icon: React.ReactNode; onClick: () => void }[] = [
    {
      label: 'Manage Hero Slides',
      icon: <Sparkles className="w-4 h-4" />,
      onClick: () => onNavigate('hero'),
    },
    {
      label: 'Manage Trending Styles',
      icon: <ImageIcon className="w-4 h-4" />,
      onClick: () => onNavigate('trending'),
    },
    {
      label: 'Add New Service',
      icon: <Plus className="w-4 h-4" />,
      onClick: () => onNavigate('services'),
    },
    {
      label: 'Edit Pages & SEO',
      icon: <FileText className="w-4 h-4" />,
      onClick: () => onNavigate('pages', 'home'),
    },
    {
      label: 'Upload Images',
      icon: <Upload className="w-4 h-4" />,
      onClick: () => onNavigate('media'),
    },
    {
      label: 'Manage TikTok Videos',
      icon: <Film className="w-4 h-4" />,
      onClick: () => onNavigate('tiktok'),
    },
    {
      label: 'Edit Contact & WhatsApp',
      icon: <MapPin className="w-4 h-4" />,
      onClick: () => onNavigate('settings'),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {statRows.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-[#29292E]/10 rounded-lg p-5"
          >
            <p className="text-xs text-[#29292E]/60 font-medium">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold text-[#29292E] tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div>
        <h2 className="text-sm font-semibold text-[#29292E] mb-3">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickActions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className="flex items-center gap-3 p-4 bg-white border border-[#29292E]/10 hover:border-[#F000A8] rounded-lg text-left transition-colors group"
            >
              <span className="w-9 h-9 rounded-md bg-[#F5F5F7] group-hover:bg-[#F000A8] group-hover:text-white text-[#29292E] flex items-center justify-center transition-colors shrink-0">
                {act.icon}
              </span>
              <span className="text-sm font-semibold text-[#29292E]">{act.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-[#29292E]/10 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#29292E]/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#F000A8]" />
              <h2 className="text-sm font-semibold text-[#29292E]">Website Content Status</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pages')}
              className="text-xs font-semibold text-[#F000A8] hover:text-[#29292E]"
            >
              Manage Sections →
            </button>
          </div>
          <div className="divide-y divide-[#29292E]/8">
            {pages.map((p) => (
              <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-[#29292E]">{p.title}</p>
                  <p className="text-xs text-[#29292E]/55">
                    {p.hasUnpublishedDraft ? 'Has unsaved/unpublished draft' : p.status === 'published' ? 'Live on public site' : 'Unpublished'}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#29292E]/70">
                  {!p.isEnabled ? 'Hidden' : p.status === 'published' ? 'Published' : 'Draft'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#29292E]/10 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#29292E]/10 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#91D8F5]" />
            <h2 className="text-sm font-semibold text-[#29292E]">Recent Administrative Activity</h2>
          </div>
          {stats.recentLogs.length === 0 ? (
            <p className="p-6 text-sm text-[#29292E]/60">No activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#29292E]/8">
              {stats.recentLogs.slice(0, 8).map((log) => (
                <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-medium text-[#29292E]">{log.details || `${log.action} ${log.entityType}`}</p>
                    <p className="text-[#29292E]/55 mt-0.5">{log.adminEmail}</p>
                  </div>
                  <span className="font-mono text-[11px] text-[#29292E]/50 tabular-nums shrink-0">
                    {new Date(log.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

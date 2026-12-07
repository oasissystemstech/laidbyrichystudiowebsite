import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Eye,
  FileText,
  Film,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Scissors,
  Settings,
  Shield,
  Sparkles,
  Upload,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminLogin } from '../components/admin/AdminLogin';
import { OverviewPanel, type AdminTabId } from '../components/admin/panels/OverviewPanel';
import { HeroSlidesPanel } from '../components/admin/panels/HeroSlidesPanel';
import { PagesPanel } from '../components/admin/panels/PagesPanel';
import { ServicesPanel } from '../components/admin/panels/ServicesPanel';
import { TrendingStylesPanel } from '../components/admin/panels/TrendingStylesPanel';
import { TikTokPanel } from '../components/admin/panels/TikTokPanel';
import { GalleryPanel } from '../components/admin/panels/GalleryPanel';
import { MediaLibraryPanel } from '../components/admin/panels/MediaLibraryPanel';
import { TrainingPanel } from '../components/admin/panels/TrainingPanel';
import { CeoProfilePanel } from '../components/admin/panels/CeoProfilePanel';
import { SettingsPanel } from '../components/admin/panels/SettingsPanel';
import { AdministratorsPanel } from '../components/admin/panels/AdministratorsPanel';

interface NavItem {
  id: AdminTabId;
  label: string;
  icon: React.ReactNode;
  superAdminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'hero', label: 'Hero Management', icon: <Wand2 className="w-4 h-4" /> },
  { id: 'pages', label: 'Pages & SEO', icon: <FileText className="w-4 h-4" /> },
  { id: 'services', label: 'Services', icon: <Scissors className="w-4 h-4" /> },
  { id: 'trending', label: 'Trending Styles', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'gallery', label: 'Gallery', icon: <ImageIcon className="w-4 h-4" /> },
  { id: 'tiktok', label: 'TikTok Videos', icon: <Film className="w-4 h-4" /> },
  { id: 'training', label: 'Training School', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'ceo', label: 'CEO Profile', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'media', label: 'Media Library', icon: <Upload className="w-4 h-4" /> },
  { id: 'settings', label: 'Brand & Settings', icon: <Settings className="w-4 h-4" /> },
  {
    id: 'admins',
    label: 'Administrators',
    icon: <Shield className="w-4 h-4" />,
    superAdminOnly: true,
  },
];

export function AdminDashboard() {
  const { token, admin, loading, refreshStatus, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [focusSlug, setFocusSlug] = useState<string | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (!token) {
      refreshStatus();
    }
  }, [token, refreshStatus]);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 4500);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
        <p className="text-sm text-[#29292E]/65">Loading Admin CMS...</p>
      </div>
    );
  }

  if (!token || !admin) {
    return <AdminLogin />;
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.superAdminOnly || admin.role === 'super_admin'
  );

  const handleNavigate = (tab: AdminTabId, slug?: string) => {
    setActiveTab(tab);
    setFocusSlug(slug);
    setSidebarOpen(false);
  };

  const currentLabel = visibleNav.find((i) => i.id === activeTab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#29292E] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#29292E] text-white flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/Glossy_Laidby_Richy_Studio_Logo_-_Removed__1__bbd9b176.png"
                alt="Laidby Richy Studio"
                className="h-9 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white/70 hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="CMS Navigation">
            {visibleNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors text-left ${
                    active
                      ? 'bg-[#F000A8] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div>
            <p className="text-xs font-semibold text-white truncate">{admin.fullName}</p>
            <p className="text-[11px] text-[#91D8F5]">
              {admin.role === 'super_admin' ? 'Super Administrator' : 'Content Administrator'}
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white/85 bg-white/10 hover:bg-white/20 rounded-md transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-[#29292E]/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="lg:hidden p-2 -ml-2 text-[#29292E]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#29292E]/50">Studio CMS</span>
              <span className="text-[#29292E]/35">/</span>
              <span className="font-semibold text-[#29292E] truncate">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/admin/preview"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Drafts</span>
            </Link>
            <Link
              to="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md transition-colors whitespace-nowrap"
            >
              <span>View Live Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {toast && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              role="status"
              className={`px-4 py-3 rounded-lg border text-xs font-medium flex items-center justify-between gap-4 ${
                toast.isError
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span>{toast.msg}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="p-4 sm:p-6 lg:p-8 flex-1 max-w-6xl w-full">
          {activeTab === 'overview' && (
            <OverviewPanel token={token} onNavigate={handleNavigate} />
          )}
          {activeTab === 'hero' && <HeroSlidesPanel token={token} onNotify={notify} />}
          {activeTab === 'pages' && (
            <PagesPanel token={token} initialSlug={focusSlug} onNotify={notify} />
          )}
          {activeTab === 'services' && <ServicesPanel token={token} onNotify={notify} />}
          {activeTab === 'trending' && <TrendingStylesPanel token={token} onNotify={notify} />}
          {activeTab === 'tiktok' && <TikTokPanel token={token} onNotify={notify} />}
          {activeTab === 'gallery' && <GalleryPanel token={token} onNotify={notify} />}
          {activeTab === 'media' && <MediaLibraryPanel token={token} onNotify={notify} />}
          {activeTab === 'training' && (
            <TrainingPanel
              token={token}
              onNotify={notify}
              onOpenTrainingPage={() => handleNavigate('pages', 'training')}
            />
          )}
          {activeTab === 'ceo' && <CeoProfilePanel token={token} onNotify={notify} />}
          {activeTab === 'settings' && <SettingsPanel token={token} onNotify={notify} />}
          {activeTab === 'admins' && admin.role === 'super_admin' && (
            <AdministratorsPanel
              token={token}
              currentAdminId={admin.id}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}

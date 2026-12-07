import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import type { PageSection, SiteSettings } from '../../types/cms';
import { resolveCtaHref } from '../../lib/api';

interface PublicHeaderProps {
  settings: SiteSettings;
  enabledSlugs: Set<string>;
  pages: PageSection[];
}

export function PublicHeader({ settings, enabledSlugs }: PublicHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const defaultNavItems = [
    { label: 'Home', to: '/', slug: 'home', isEnabled: true },
    { label: 'About', to: '/about', slug: 'about', isEnabled: true },
    { label: 'Services', to: '/services', slug: 'services', isEnabled: true },
    { label: 'Training', to: '/training', slug: 'training', isEnabled: true },
    { label: 'Gallery', to: '/gallery', slug: 'gallery', isEnabled: true },
    { label: 'Videos', to: '/videos', slug: 'videos', isEnabled: true },
    { label: 'Contact', to: '/contact', slug: 'contact', isEnabled: true },
  ];

  const sourceNav = settings.navLinks && settings.navLinks.length > 0 ? settings.navLinks : defaultNavItems;
  const navItems = sourceNav.filter(
    (item) =>
      item.isEnabled !== false &&
      (!item.slug || item.slug === 'home' || enabledSlugs.has(item.slug))
  );

  const ctaHref = resolveCtaHref(
    settings.globalCtaLink || 'whatsapp-appointment',
    settings.whatsapp,
    settings.whatsappAppointmentMsg,
    settings.whatsappTrainingMsg
  );
  const ctaLabel = settings.globalCtaLabel?.trim() || 'Book Appointment';
  const isExternalCta = ctaHref.startsWith('http') || ctaHref.startsWith('tel:') || ctaHref.startsWith('mailto:');

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'bg-[#1D1D22]/95 backdrop-blur-md border-b border-white/10 shadow-sm'
          : 'bg-[#1D1D22] border-b border-white/8'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 sm:h-24 flex items-center justify-between gap-6">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center shrink-0 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8] rounded-sm"
          aria-label={settings.businessName}
        >
          <img
            src={settings.mainLogoUrl}
            alt={settings.businessName}
            className="h-14 sm:h-[72px] lg:h-[76px] w-auto object-contain"
          />
        </Link>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) =>
            item.to.startsWith('http') ? (
              <a
                key={`${item.label}-${item.to}`}
                href={item.to}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] font-medium tracking-[0.06em] uppercase transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 text-white/75 border-transparent hover:text-white hover:border-[#91D8F5]/70"
              >
                {item.label}
              </a>
            ) : (
              <NavLink
                key={`${item.label}-${item.to}`}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-[13px] font-medium tracking-[0.06em] uppercase transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 ${
                    isActive
                      ? 'text-white border-[#F000A8]'
                      : 'text-white/75 border-transparent hover:text-white hover:border-[#91D8F5]/70'
                  }`
                }
              >
                {item.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {isExternalCta ? (
            <a
              href={ctaHref}
              target={ctaHref.startsWith('http') ? '_blank' : undefined}
              rel={ctaHref.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold tracking-[0.08em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#29292E] transition-colors duration-200 rounded-md whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]"
            >
              {ctaLabel}
            </a>
          ) : (
            <Link
              to={ctaHref}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold tracking-[0.08em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#29292E] transition-colors duration-200 rounded-md whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]"
            >
              {ctaLabel}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-white hover:text-[#91D8F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8] rounded-md"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-[#1D1D22] border-t border-white/10 px-4 py-5">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {navItems.map((item) =>
              item.to.startsWith('http') ? (
                <a
                  key={`${item.label}-${item.to}`}
                  href={item.to}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="py-3 px-2 text-base font-medium transition-colors border-b border-white/8 last:border-b-0 text-white/90 hover:text-[#91D8F5]"
                >
                  {item.label}
                </a>
              ) : (
                <NavLink
                  key={`${item.label}-${item.to}`}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `py-3 px-2 text-base font-medium transition-colors border-b border-white/8 last:border-b-0 ${
                      isActive ? 'text-[#F000A8]' : 'text-white/90 hover:text-[#91D8F5]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}
            {isExternalCta ? (
              <a
                href={ctaHref}
                target={ctaHref.startsWith('http') ? '_blank' : undefined}
                rel={ctaHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                onClick={() => setMobileOpen(false)}
                className="mt-4 inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-white bg-[#F000A8] hover:bg-[#91D8F5] hover:text-[#29292E] transition-colors rounded-md"
              >
                {ctaLabel}
              </a>
            ) : (
              <Link
                to={ctaHref}
                onClick={() => setMobileOpen(false)}
                className="mt-4 inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-white bg-[#F000A8] hover:bg-[#91D8F5] hover:text-[#29292E] transition-colors rounded-md"
              >
                {ctaLabel}
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

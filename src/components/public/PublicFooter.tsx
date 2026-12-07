import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { SiteSettings } from '../../types/cms';
import {
  buildSnapchatUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  formatBusinessHoursSummary,
} from '../../lib/api';

function InstagramIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.7a8.18 8.18 0 0 0 4.78 1.52V6.78a4.85 4.85 0 0 1-1.01-.09Z" />
    </svg>
  );
}

function SnapchatIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.1 2c2.8 0 4.8 1.9 4.8 4.9 0 .9-.1 1.8-.2 2.5.4.1.9.1 1.3-.1.4-.2.9.1 1 .5.1.4-.1.9-.6 1.1-.6.3-1.1.6-1.3 1 .3 1.1 1.4 2.1 2.7 2.5.4.1.6.5.5.9-.2.5-.9.8-1.8 1-.2.5-.4 1-.8 1.2-.5.2-1.1.1-1.7.3-.9.3-1.8 1.2-3.9 1.2s-3-.9-3.9-1.2c-.6-.2-1.2-.1-1.7-.3-.4-.2-.6-.7-.8-1.2-.9-.2-1.6-.5-1.8-1-.1-.4.1-.8.5-.9 1.3-.4 2.4-1.4 2.7-2.5-.2-.4-.7-.7-1.3-1-.5-.2-.7-.7-.6-1.1.1-.4.6-.7 1-.5.4.2.9.2 1.3.1-.1-.7-.2-1.6-.2-2.5C7.3 3.9 9.3 2 12.1 2Z" />
    </svg>
  );
}

export function PublicFooter({ settings }: { settings: SiteSettings }) {
  const telUrl = buildTelUrl(settings.telephone);
  const snapUrl = buildSnapchatUrl(settings.snapchatUsername);
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    settings.whatsappDefaultMsg || settings.whatsappAppointmentMsg
  );
  const hoursSummary = formatBusinessHoursSummary(settings.businessHours);

  return (
    <footer className="bg-[#18181C] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="mb-10 pb-8 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <img
              src={settings.altLogoUrl || settings.mainLogoUrl}
              alt={settings.businessName}
              className="h-20 sm:h-24 lg:h-28 w-auto object-contain"
            />
          </div>
          <p className="font-editorial text-xl sm:text-2xl text-white/90 max-w-md sm:text-right">
            {settings.footerDescription}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-4">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#91D8F5] mb-4">
              Quick Links
            </p>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-white/75">
              {(settings.navLinks && settings.navLinks.length > 0
                ? settings.navLinks.filter((item) => item.isEnabled !== false)
                : [
                    { label: 'Home', to: '/' },
                    { label: 'About Us', to: '/about' },
                    { label: 'Our Services', to: '/services' },
                    { label: 'Training School', to: '/training' },
                    { label: 'Gallery', to: '/gallery' },
                    { label: 'TikTok Videos', to: '/videos' },
                    { label: 'Contact Us', to: '/contact' },
                  ]
              ).map((item) => (
                <li key={`${item.label}-${item.to}`}>
                  {item.to.startsWith('http') ? (
                    <a
                      href={item.to}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#F000A8] transition-colors"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link to={item.to} className="hover:text-[#F000A8] transition-colors">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
              <li>
                <a
                  href={buildWhatsAppUrl(settings.whatsapp, settings.whatsappAppointmentMsg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#91D8F5] transition-colors"
                >
                  {settings.globalCtaLabel || 'Book Appointment'}
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#91D8F5] mb-4">
              Contact Us
            </p>
            <ul className="space-y-3 text-sm text-white/80">
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#F000A8] shrink-0" />
                <a href={telUrl} className="hover:text-white transition-colors tabular-nums">
                  {settings.telephone}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#91D8F5] shrink-0 mt-0.5" />
                <span>{settings.location}</span>
              </li>
              {settings.email && (
                <li className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#91D8F5] shrink-0" />
                  <a href={`mailto:${settings.email}`} className="hover:text-white transition-colors">
                    {settings.email}
                  </a>
                </li>
              )}
              <li className="flex items-center gap-3">
                <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#25D366] transition-colors"
                >
                  Chat on WhatsApp ({settings.whatsapp})
                </a>
              </li>
              <li className="flex items-start gap-3 pt-1">
                <Clock className="w-4 h-4 text-[#91D8F5] shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs text-white/75">
                  {hoursSummary.map((row) => (
                    <p key={row.label}>
                      <span className="text-white/95 font-medium">{row.label}:</span>{' '}
                      {row.value}
                    </p>
                  ))}
                </div>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#91D8F5] mb-4">
              Follow Us
            </p>
            <p className="text-sm text-white/65 leading-relaxed mb-4">
              {settings.description}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-white/85 hover:text-[#F000A8] transition-colors"
              >
                <InstagramIcon className="w-4 h-4" />
                <span>Instagram</span>
              </a>
              <a
                href={settings.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-white/85 hover:text-[#91D8F5] transition-colors"
              >
                <TikTokIcon className="w-4 h-4" />
                <span>TikTok</span>
              </a>
              <a
                href={snapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-white/85 hover:text-[#F000A8] transition-colors"
              >
                <SnapchatIcon className="w-4 h-4" />
                <span>Snapchat</span>
              </a>
              {settings.additionalSocials.map((soc, idx) => (
                <a
                  key={idx}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-white/85 hover:text-[#F000A8] transition-colors"
                >
                  <span>{soc.label}</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
          <p>{settings.copyrightText}</p>
          <div className="flex items-center gap-6">
            <Link to="/contact" className="hover:text-white transition-colors">
              Book &amp; Enquiries
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Admin CMS
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function FloatingWhatsApp({ settings }: { settings: SiteSettings }) {
  const message =
    settings.whatsappDefaultMsg?.trim() ||
    'Hello Laidby Richy Studio, I would like to make an enquiry about your services.';
  const href = buildWhatsAppUrl(settings.whatsapp, message);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Laidby Richy Studio on WhatsApp"
      title="Chat on WhatsApp"
      className="fixed bottom-6 right-6 z-40 group"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-[#25D366]/45 blur-md opacity-75 group-hover:opacity-100 transition-opacity duration-300"
      />
      <span className="relative flex items-center justify-center w-16 h-16 rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_rgba(37,211,102,0.45)] group-hover:scale-105 transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]">
        <svg viewBox="0 0 32 32" className="w-8 h-8 fill-white" aria-hidden="true">
          <path d="M16.01 3.2C8.94 3.2 3.2 8.94 3.2 16.01c0 2.26.6 4.46 1.73 6.39L3.1 28.9l6.67-1.75a12.77 12.77 0 0 0 6.24 1.61h.01c7.07 0 12.81-5.74 12.81-12.81 0-3.42-1.33-6.63-3.75-9.05A12.72 12.72 0 0 0 16.01 3.2Zm0 23.4c-1.91 0-3.78-.51-5.41-1.48l-.39-.23-3.96 1.04 1.06-3.86-.25-.4a10.6 10.6 0 0 1-1.63-5.66c0-5.87 4.78-10.65 10.66-10.65 2.84 0 5.51 1.11 7.52 3.12a10.57 10.57 0 0 1 3.12 7.53c0 5.87-4.78 10.65-10.66 10.65Zm5.84-7.98c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.15 3.09 1.31 3.3.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.76.24 1.46.21 2.01.12.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37Z" />
        </svg>
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#19E66B] border-[2.5px] border-[#1D1D22]"
        />
      </span>
    </a>
  );
}

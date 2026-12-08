import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
} from 'lucide-react';
import type { PageSection, SiteSettings } from '../../types/cms';
import {
  buildSnapchatUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  formatBusinessHoursSummary,
  resolveDirectionsUrl,
  resolveGoogleMapsEmbedUrl,
} from '../../lib/api';

interface ContactSectionProps {
  page: PageSection;
  settings: SiteSettings;
  compactPreview?: boolean;
}

export function ContactSection({ page, settings, compactPreview = false }: ContactSectionProps) {
  const whatsappUrl = buildWhatsAppUrl(settings.whatsapp, settings.whatsappAppointmentMsg);
  const telUrl = buildTelUrl(settings.telephone);
  const snapUrl = buildSnapchatUrl(settings.snapchatUsername);
  const hoursSummary = formatBusinessHoursSummary(settings.businessHours);
  const safeEmbedUrl = resolveGoogleMapsEmbedUrl(
    settings.mapEmbedUrl,
    settings.mapUrl,
    settings.location
  );
  const directionsUrl = resolveDirectionsUrl(
    settings.mapUrl,
    settings.mapEmbedUrl,
    settings.location
  );
  const directionsFallbackWhatsApp = buildWhatsAppUrl(
    settings.whatsapp,
    'Hello Laidby Richy Studio, kindly share your studio Google Maps location pin for directions.'
  );

  return (
    <section
      id="contact"
      className={`${compactPreview ? 'bg-[#F5F5F7] border-t border-[#29292E]/8' : 'bg-white'} py-16 lg:py-24`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 lg:mb-12">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-[2px] w-8 bg-[#F000A8]" />
            <span className="text-xs font-semibold tracking-[0.15em] uppercase text-[#29292E]/65">
              Contact &amp; Appointments
            </span>
          </div>

          <h2
            className="font-editorial font-semibold text-[#29292E] leading-[1.1] mb-4"
            style={{ fontSize: 'clamp(2rem, 3.5vw, 3.25rem)', textWrap: 'balance' }}
          >
            {page.heading}
          </h2>

          <p className="text-base text-[#29292E]/75 leading-relaxed">
            {page.subheading}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* LEFT COLUMN: Contact Details + Business Hours */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div className="rounded-2xl border border-[#29292E]/10 bg-white overflow-hidden shadow-sm">
              <div className="px-6 py-5 border-b border-[#29292E]/10 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#F000A8]">
                    Studio Contact
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#29292E] leading-tight mt-0.5">
                    Reach Laidby Richy Studio
                  </h3>
                </div>
                {compactPreview && (
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#29292E] hover:text-[#F000A8] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Contact Page</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              <div className="divide-y divide-[#29292E]/10 px-6">
                <div className="py-4 flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#29292E]/65 shrink-0">
                    <span className="w-7 h-7 rounded-md bg-[#F5F5F7] text-[#F000A8] flex items-center justify-center shrink-0">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                    <span>Location</span>
                  </span>
                  <span className="text-sm font-medium text-[#29292E] text-right">
                    {settings.location}
                  </span>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#29292E]/65 shrink-0">
                    <span className="w-7 h-7 rounded-md bg-[#F5F5F7] text-[#F000A8] flex items-center justify-center shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <span>Telephone</span>
                  </span>
                  <a
                    href={telUrl}
                    className="text-sm font-semibold text-[#29292E] hover:text-[#F000A8] tabular-nums text-right"
                  >
                    {settings.telephone}
                  </a>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#29292E]/65 shrink-0">
                    <span className="w-7 h-7 rounded-md bg-[#F5F5F7] text-[#F000A8] flex items-center justify-center shrink-0">
                      <MessageCircle className="w-3.5 h-3.5" />
                    </span>
                    <span>WhatsApp</span>
                  </span>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-[#29292E] hover:text-[#F000A8] tabular-nums text-right"
                  >
                    {settings.whatsapp}
                  </a>
                </div>

                {settings.email && (
                  <div className="py-4 flex items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#29292E]/65 shrink-0">
                      <span className="w-7 h-7 rounded-md bg-[#F5F5F7] text-[#F000A8] flex items-center justify-center shrink-0">
                        <Mail className="w-3.5 h-3.5" />
                      </span>
                      <span>Email</span>
                    </span>
                    <a
                      href={`mailto:${settings.email.trim()}`}
                      className="text-sm font-semibold text-[#29292E] hover:text-[#F000A8] break-all text-right"
                    >
                      {settings.email.trim()}
                    </a>
                  </div>
                )}

                <div className="py-4 flex flex-wrap items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#29292E]/65 shrink-0">
                    <span className="w-7 h-7 rounded-md bg-[#F5F5F7] text-[#F000A8] flex items-center justify-center shrink-0">
                      <Share2 className="w-3.5 h-3.5" />
                    </span>
                    <span>Socials</span>
                  </span>
                  <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1.5 text-xs sm:text-sm font-semibold">
                    <a
                      href={settings.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#29292E] hover:text-[#F000A8]"
                    >
                      <span>Instagram</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={settings.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#29292E] hover:text-[#F000A8]"
                    >
                      <span>TikTok</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={snapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#29292E] hover:text-[#F000A8]"
                    >
                      <span>Snapchat ({settings.snapchatUsername})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    {settings.additionalSocials.map((soc, idx) => (
                      <a
                        key={idx}
                        href={soc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#29292E] hover:text-[#F000A8]"
                      >
                        <span>{soc.label}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-6 py-5 bg-[#F5F5F7]/75 border-t border-[#29292E]/10 flex flex-wrap items-center gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.08em] uppercase text-white bg-[#F000A8] hover:bg-[#29292E] transition-colors rounded-md whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{page.ctaPrimaryLabel || 'Book via WhatsApp'}</span>
                </a>

                <a
                  href={telUrl}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.08em] uppercase text-[#29292E] bg-white border border-[#29292E]/15 hover:border-[#F000A8] transition-colors rounded-md whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  <span>{page.ctaSecondaryLabel || `Call ${settings.telephone}`}</span>
                </a>
              </div>
            </div>

            {/* Dedicated Business Working Hours Section */}
            <div className="rounded-2xl border border-[#29292E]/10 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-md bg-[#F5F5F7] border border-[#29292E]/10 flex items-center justify-center text-[#F000A8] shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-semibold tracking-[0.16em] uppercase text-[#29292E]">
                  BUSINESS HOURS
                </h3>
              </div>

              <div className="divide-y divide-[#29292E]/8">
                {hoursSummary.map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <span className="font-medium text-[#29292E]/80">{row.label}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        row.isClosed ? 'text-[#29292E]/50' : 'text-[#29292E]'
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              {page.extras?.hoursText && (
                <p className="mt-3 pt-3 border-t border-[#29292E]/8 text-xs text-[#29292E]/65 leading-relaxed">
                  {page.extras.hoursText}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Studio Location & Google Maps Card */}
          <div className="lg:col-span-6 flex">
            <div className="w-full h-full rounded-2xl border border-[#29292E]/10 bg-white overflow-hidden shadow-sm flex flex-col justify-between">
              <div className="p-6 border-b border-[#29292E]/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-[#F5F5F7] border border-[#29292E]/10 flex items-center justify-center text-[#F000A8] shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold tracking-[0.16em] uppercase text-[#F000A8]">
                      FIND OUR STUDIO
                    </h3>
                    <p className="font-editorial text-2xl font-semibold text-[#29292E] leading-tight">
                      {settings.location}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#29292E]/75 leading-relaxed">
                  {page.extras?.directionsNote ||
                    'Visit Laidby Richy Studio at Weija Tetegu, Greater Accra. Explore our location below or open Google Maps for direct navigation to the salon.'}
                </p>
              </div>

              {safeEmbedUrl ? (
                <div className="flex-1 min-h-[300px] sm:min-h-[360px] w-full bg-[#F5F5F7]">
                  <iframe
                    src={safeEmbedUrl}
                    title="Laidby Richy Studio Google Maps Location"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                    className="w-full h-full min-h-[300px] sm:min-h-[360px] border-0"
                  />
                </div>
              ) : (
                <div className="flex-1 min-h-[280px] px-6 sm:px-8 py-10 bg-[#19191E] text-white flex flex-col justify-center">
                  <span className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#91D8F5] mb-2">
                    Studio Location
                  </span>
                  <p className="font-editorial text-2xl sm:text-3xl font-semibold text-white mb-3">
                    {settings.location}
                  </p>
                  <p className="text-xs sm:text-sm text-white/75 max-w-md leading-relaxed">
                    {directionsUrl
                      ? 'Use the Get Directions button below to open our official studio pin in Google Maps.'
                      : 'Add your official Google Maps embed link in Admin Settings to display the interactive map directly here, or request our live pin on WhatsApp.'}
                  </p>
                </div>
              )}

              <div className="p-6 bg-[#F5F5F7]/75 border-t border-[#29292E]/10 flex flex-wrap items-center justify-between gap-4">
                <a
                  href={directionsUrl || directionsFallbackWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-[#29292E] transition-colors rounded-md whitespace-nowrap shadow-sm"
                >
                  <Navigation className="w-4 h-4" />
                  <span>GET DIRECTIONS</span>
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs sm:text-sm font-semibold text-[#29292E] hover:text-[#F000A8] transition-colors whitespace-nowrap"
                >
                  Chat on WhatsApp →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

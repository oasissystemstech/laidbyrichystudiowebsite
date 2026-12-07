import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { PageSection, SiteSettings } from '../../types/cms';
import { SafeImage } from '../SafeImage';
import { resolveCtaHref } from '../../lib/api';

interface AboutSectionProps {
  page: PageSection;
  settings: SiteSettings;
  compactPreview?: boolean;
}

const STUDIO_PILLARS = [
  {
    title: 'Personalized Artistry',
    description:
      'Every appointment begins with understanding your features, preferences, and occasion so the finished look feels authentically yours.',
  },
  {
    title: 'Complete Beauty Under One Roof',
    description:
      'Seamless coordination across makeup artistry, frontal wig installation, braiding, nail care, lash extensions, and semi-permanent brows.',
  },
  {
    title: 'Dedicated Training Studio',
    description:
      'Alongside client services, our Beauty Training School mentors aspiring artists through practical, studio-based sessions.',
  },
];

export function AboutSection({ page, settings, compactPreview = false }: AboutSectionProps) {
  const paragraphs = page.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const visibleParagraphs = compactPreview ? paragraphs.slice(0, 2) : paragraphs;

  const ctaHref = resolveCtaHref(
    page.ctaPrimaryLink,
    settings.whatsapp,
    settings.whatsappAppointmentMsg,
    settings.whatsappTrainingMsg
  );
  const isExternalCta = ctaHref.startsWith('http');

  return (
    <section id="about" className="bg-[#F5F5F7] py-16 lg:py-24 border-y border-[#29292E]/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-5 order-2 lg:order-1">
            <div className="h-full min-h-[320px] lg:min-h-[440px] rounded-2xl overflow-hidden bg-white border border-[#29292E]/8 shadow-sm">
              <SafeImage
                src={page.imageUrl}
                alt="Laidby Richy Studio interior in Weija Tetegu"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 order-1 lg:order-2 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-4">
              <span className="h-[2px] w-8 bg-[#91D8F5]" />
              <span className="text-xs font-semibold tracking-[0.15em] uppercase text-[#29292E]/65">
                {page.subheading || settings.location}
              </span>
            </div>

            <h2
              className="font-editorial font-semibold text-[#29292E] leading-[1.1] mb-6"
              style={{ fontSize: 'clamp(2rem, 3.4vw, 3.15rem)', textWrap: 'balance' }}
            >
              {page.heading}
            </h2>

            <div className="space-y-4 text-[#29292E]/80 text-base leading-relaxed max-w-2xl">
              {visibleParagraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-[#29292E]/10 flex items-center justify-between gap-4 flex-wrap">
              <span className="text-sm text-[#29292E]/65">{settings.location}</span>
              <div className="flex flex-wrap items-center gap-4">
                {compactPreview && (
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#29292E] hover:text-[#F000A8] transition-colors"
                  >
                    <span>Our Full Story</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
                {page.ctaPrimaryLabel &&
                  (isExternalCta ? (
                    <a
                      href={ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[#F000A8] hover:text-[#29292E] transition-colors underline underline-offset-4"
                    >
                      {page.ctaPrimaryLabel}
                    </a>
                  ) : (
                    <Link
                      to={ctaHref}
                      className="text-sm font-semibold text-[#F000A8] hover:text-[#29292E] transition-colors underline underline-offset-4"
                    >
                      {page.ctaPrimaryLabel}
                    </Link>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {!compactPreview && (
          <div className="mt-16 pt-12 border-t border-[#29292E]/10 space-y-12">
            {(page.extras?.missionText || page.extras?.visionText) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {page.extras?.missionText && (
                  <div className="bg-white border border-[#29292E]/10 rounded-xl p-6 sm:p-8">
                    <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#F000A8] mb-2">
                      Mission
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#29292E] mb-3">
                      {page.extras.missionTitle || 'Our Mission'}
                    </h3>
                    <p className="text-sm text-[#29292E]/75 leading-relaxed">
                      {page.extras.missionText}
                    </p>
                  </div>
                )}
                {page.extras?.visionText && (
                  <div className="bg-white border border-[#29292E]/10 rounded-xl p-6 sm:p-8">
                    <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#91D8F5] mb-2">
                      Vision
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#29292E] mb-3">
                      {page.extras.visionTitle || 'Our Vision'}
                    </h3>
                    <p className="text-sm text-[#29292E]/75 leading-relaxed">
                      {page.extras.visionText}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div>
              <div className="mb-8">
                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#F000A8] mb-2">
                  Why Choose Laidby Richy Studio
                </p>
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29292E]">
                  Our Philosophy &amp; Studio Experience
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(page.extras?.pillars && page.extras.pillars.length > 0
                  ? page.extras.pillars
                  : STUDIO_PILLARS
                ).map((pillar, idx) => (
                  <div
                    key={`${pillar.title}-${idx}`}
                    className="bg-white border border-[#29292E]/10 rounded-xl p-6 sm:p-7"
                  >
                    <span className="font-mono text-xs text-[#F000A8] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h4 className="font-editorial text-2xl font-semibold text-[#29292E] mt-2 mb-3">
                      {pillar.title}
                    </h4>
                    <p className="text-sm text-[#29292E]/75 leading-relaxed">{pillar.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

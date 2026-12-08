import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import type { HeroSlide, PageSection, SiteSettings } from '../../types/cms';
import { buildWhatsAppUrl, resolveCtaHref } from '../../lib/api';
import { SafeImage } from '../SafeImage';

interface HeroSectionProps {
  page: PageSection;
  slides: HeroSlide[];
  settings: SiteSettings;
}

const HERO_ROTATION_INTERVAL_MS = 5500;

export function HeroSection({ page, slides, settings }: HeroSectionProps) {
  const prefersReducedMotion = useReducedMotion();

  const effectiveSlides: HeroSlide[] =
    slides.length > 0
      ? slides
      : [
          {
            id: 0,
            eyebrow: page.body?.trim() || 'DISCOVER THE ART OF BEAUTY',
            headline: page.heading || 'Where Beauty Meets Your Unique Style.',
            supportingText:
              page.subheading ||
              'From flawless makeup and beautiful hair transformations to expert beauty services, discover a space where your beauty and individuality take centre stage.',
            imageUrl: page.imageUrl,
            ctaPrimaryLabel: page.ctaPrimaryLabel || 'BOOK AN APPOINTMENT',
            ctaPrimaryLink: page.ctaPrimaryLink || 'whatsapp-appointment',
            ctaSecondaryLabel: page.ctaSecondaryLabel || 'EXPLORE OUR SERVICES',
            ctaSecondaryLink: page.ctaSecondaryLink || '/services',
            isDefault: true,
            isEnabled: true,
            isPublished: true,
            displayOrder: 1,
            hasUnpublishedDraft: false,
            draftContent: null,
            createdAt: '',
            updatedAt: '',
          },
        ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [controlsHovered, setControlsHovered] = useState(false);
  const [manualResetTick, setManualResetTick] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (activeIndex >= effectiveSlides.length) {
      setActiveIndex(0);
    }
  }, [effectiveSlides.length, activeIndex]);

  useEffect(() => {
    if (effectiveSlides.length <= 1 || controlsHovered) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setActiveIndex((prev) => (prev + 1) % effectiveSlides.length);
    }, HERO_ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [effectiveSlides.length, controlsHovered, manualResetTick]);

  const current = effectiveSlides[activeIndex] || effectiveSlides[0];

  const primaryHref =
    !current.ctaPrimaryLink || current.ctaPrimaryLink === '#contact'
      ? buildWhatsAppUrl(settings.whatsapp, settings.whatsappAppointmentMsg)
      : resolveCtaHref(
          current.ctaPrimaryLink,
          settings.whatsapp,
          settings.whatsappAppointmentMsg,
          settings.whatsappTrainingMsg
        );

  const secondaryHref = resolveCtaHref(
    current.ctaSecondaryLink || '/services',
    settings.whatsapp,
    settings.whatsappAppointmentMsg,
    settings.whatsappTrainingMsg
  );

  const isExternalPrimary = primaryHref.startsWith('http');
  const isExternalSecondary = secondaryHref.startsWith('http');

  const goPrev = () => {
    setManualResetTick((t) => t + 1);
    setActiveIndex((prev) => (prev - 1 + effectiveSlides.length) % effectiveSlides.length);
  };

  const goNext = () => {
    setManualResetTick((t) => t + 1);
    setActiveIndex((prev) => (prev + 1) % effectiveSlides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (effectiveSlides.length <= 1 || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || effectiveSlides.length <= 1 || e.changedTouches.length === 0) {
      touchStartRef.current = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  return (
    <section
      id="home"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative bg-[#19191E] text-white overflow-hidden"
    >
      {/* Subtle ambient background depth using brand Hot Pink & Light Blue */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 78% 35%, rgba(240, 0, 168, 0.14), transparent 52%), radial-gradient(circle at 22% 85%, rgba(145, 216, 245, 0.08), transparent 48%)',
        }}
      />

      {/* Mobile Portrait Top Composition (independently optimised for small screens) */}
      <div className="lg:hidden relative h-[340px] sm:h-[420px] w-full overflow-hidden bg-[#29292E]">
        {effectiveSlides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={`mobile-img-${slide.id}-${idx}`}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full transition-all ease-out ${
                prefersReducedMotion ? 'duration-150' : 'duration-700'
              } ${
                isActive
                  ? 'opacity-100 scale-100 z-[1]'
                  : prefersReducedMotion
                  ? 'opacity-0 z-0 pointer-events-none'
                  : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
              }`}
            >
              <SafeImage
                src={slide.imageUrl}
                alt={slide.headline}
                loading="eager"
                className="w-full h-full object-cover object-top"
              />
            </div>
          );
        })}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[2] bg-gradient-to-t from-[#19191E] via-[#19191E]/30 to-transparent"
        />
      </div>

      {/* Desktop Right-Side Editorial Portrait with Seamless Left Fade */}
      <div className="hidden lg:block absolute inset-y-0 right-0 w-[56%] overflow-hidden">
        {effectiveSlides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={`desktop-img-${slide.id}-${idx}`}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full transition-all ease-out ${
                prefersReducedMotion ? 'duration-150' : 'duration-700'
              } ${
                isActive
                  ? 'opacity-100 scale-100 z-[1]'
                  : prefersReducedMotion
                  ? 'opacity-0 z-0 pointer-events-none'
                  : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
              }`}
            >
              <SafeImage
                src={slide.imageUrl}
                alt={slide.headline}
                loading="eager"
                className="w-full h-full object-cover object-top"
              />
            </div>
          );
        })}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[2] bg-gradient-to-r from-[#19191E] via-[#19191E]/55 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 z-[2] h-28 bg-gradient-to-t from-[#19191E] to-transparent"
        />
      </div>

      {/* Foreground Left Editorial Typography & CTAs */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-14 lg:py-24 xl:py-28">
        <div className="max-w-xl xl:max-w-2xl">
          <div key={`hero-copy-${current.id}-${activeIndex}`}>
            {current.eyebrow && (
              <p className="text-xs font-semibold tracking-[0.22em] text-[#91D8F5] uppercase mb-5">
                {current.eyebrow}
              </p>
            )}

            <h1
              className="font-editorial font-medium text-white leading-[1.04] tracking-tight mb-6"
              style={{ fontSize: 'clamp(2.5rem, 5vw, 4.75rem)', textWrap: 'balance' }}
            >
              {current.headline}
            </h1>

            {/* Editorial Divider Hairline */}
            <div className="flex items-center gap-3 mb-6" aria-hidden="true">
              <span className="h-[1px] w-20 bg-gradient-to-r from-[#F000A8] to-[#91D8F5]" />
              <span className="w-1.5 h-1.5 rotate-45 bg-[#F000A8]" />
              <span className="h-[1px] w-10 bg-white/20" />
            </div>

            {current.supportingText && (
              <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-lg mb-9">
                {current.supportingText}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5 sm:gap-4">
            {isExternalPrimary ? (
              <a
                href={primaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 text-xs font-semibold tracking-[0.12em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] transition-colors duration-200 rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]"
              >
                <span>{current.ctaPrimaryLabel || 'BOOK AN APPOINTMENT'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            ) : (
              <Link
                to={primaryHref}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 text-xs font-semibold tracking-[0.12em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] transition-colors duration-200 rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]"
              >
                <span>{current.ctaPrimaryLabel || 'BOOK AN APPOINTMENT'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            {current.ctaSecondaryLabel &&
              (isExternalSecondary ? (
                <a
                  href={secondaryHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 text-xs font-semibold tracking-[0.12em] uppercase text-white border border-white/25 hover:border-[#91D8F5] hover:text-[#91D8F5] bg-white/5 transition-colors duration-200 rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]"
                >
                  <span>{current.ctaSecondaryLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              ) : (
                <Link
                  to={secondaryHref}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 text-xs font-semibold tracking-[0.12em] uppercase text-white border border-white/25 hover:border-[#91D8F5] hover:text-[#91D8F5] bg-white/5 transition-colors duration-200 rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91D8F5]"
                >
                  <span>{current.ctaSecondaryLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ))}
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/60">
              <span>{settings.location}</span>
              <span aria-hidden="true">·</span>
              <span>Hair &amp; Wig Artistry</span>
              <span aria-hidden="true">·</span>
              <span>Beauty Training School</span>
            </div>

            {effectiveSlides.length > 1 && (
              <div
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setControlsHovered(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') setControlsHovered(false);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous hero slide"
                  className="w-8 h-8 rounded-full border border-white/20 hover:border-[#F000A8] text-white/80 hover:text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1.5 px-1">
                  {effectiveSlides.map((slide, idx) => (
                    <button
                      key={slide.id || idx}
                      type="button"
                      onClick={() => {
                        setManualResetTick((t) => t + 1);
                        setActiveIndex(idx);
                      }}
                      aria-label={`Show slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === activeIndex ? 'w-6 bg-[#F000A8]' : 'w-2 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next hero slide"
                  className="w-8 h-8 rounded-full border border-white/20 hover:border-[#F000A8] text-white/80 hover:text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

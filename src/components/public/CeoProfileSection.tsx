import React from 'react';
import type { CeoProfile } from '../../types/cms';
import { SafeImage } from '../SafeImage';

interface CeoProfileSectionProps {
  ceoProfile: CeoProfile | null;
}

export function CeoProfileSection({ ceoProfile }: CeoProfileSectionProps) {
  if (
    !ceoProfile ||
    !ceoProfile.isEnabled ||
    !ceoProfile.isPublished ||
    !ceoProfile.fullName.trim()
  ) {
    return null;
  }

  const bioParagraphs = ceoProfile.bio
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const showQuote = ceoProfile.showStatement !== false && ceoProfile.statement.trim().length > 0;

  return (
    <section
      id="founder-ceo"
      className="bg-white py-16 lg:py-24 border-t border-[#29292E]/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 items-center">
          {ceoProfile.imageUrl && (
            <div className="md:col-span-5">
              <div className="relative max-w-md mx-auto md:max-w-none pb-3 pl-3">
                {/* Subtle magenta decorative editorial accent behind portrait corner */}
                <div
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 w-3/4 h-3/4 rounded-2xl border-2 border-[#F000A8]/55 bg-[#F000A8]/10 pointer-events-none"
                />
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#F5F5F7] border border-[#29292E]/10 shadow-md">
                  <SafeImage
                    src={ceoProfile.imageUrl}
                    alt={`${ceoProfile.fullName} — ${ceoProfile.title || 'Founder & CEO'}`}
                    loading="lazy"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          )}

          <div className={ceoProfile.imageUrl ? 'md:col-span-7' : 'md:col-span-10'}>
            <div className="flex items-center gap-3 mb-4">
              <span className="h-[2px] w-8 bg-[#F000A8]" />
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-[#F000A8]">
                {ceoProfile.sectionHeading || 'MEET THE VISION BEHIND THE BEAUTY'}
              </span>
            </div>

            <h2
              className="font-editorial font-semibold text-[#29292E] leading-[1.08] mb-2"
              style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.25rem)' }}
            >
              {ceoProfile.fullName}
            </h2>

            {ceoProfile.title && (
              <p className="text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase text-[#29292E]/70 mb-6">
                {ceoProfile.title}
              </p>
            )}

            {ceoProfile.introCopy && (
              <p className="text-base sm:text-lg font-medium text-[#29292E] leading-relaxed mb-5 max-w-2xl">
                {ceoProfile.introCopy}
              </p>
            )}

            {bioParagraphs.length > 0 && (
              <div className="space-y-4 text-base text-[#29292E]/75 leading-relaxed max-w-2xl">
                {bioParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            )}

            {showQuote && (
              <blockquote className="mt-8 pl-5 py-1 border-l-2 border-[#F000A8] font-editorial text-xl sm:text-2xl text-[#29292E] italic leading-relaxed max-w-2xl">
                &ldquo;{ceoProfile.statement.trim()}&rdquo;
              </blockquote>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

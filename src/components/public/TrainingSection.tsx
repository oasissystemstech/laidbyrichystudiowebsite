import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { PageSection, SiteSettings, TrainingProgram } from '../../types/cms';
import { buildWhatsAppUrl } from '../../lib/api';
import { SafeImage } from '../SafeImage';

interface TrainingSectionProps {
  page: PageSection;
  programs: TrainingProgram[];
  settings: SiteSettings;
  compactPreview?: boolean;
}

export function TrainingSection({
  page,
  programs,
  settings,
  compactPreview = false,
}: TrainingSectionProps) {
  const trainingUrl = buildWhatsAppUrl(settings.whatsapp, settings.whatsappTrainingMsg);
  const shownPrograms = compactPreview ? programs.slice(0, 3) : programs;

  return (
    <section id="training" className="bg-[#29292E] text-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="h-[2px] w-8 bg-[#91D8F5]" />
                <span className="text-xs font-semibold tracking-[0.15em] uppercase text-[#91D8F5]">
                  Beauty Training School
                </span>
              </div>

              <h2
                className="font-editorial font-semibold text-white leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2rem, 3.5vw, 3.3rem)', textWrap: 'balance' }}
              >
                {page.heading}
              </h2>

              <p className="text-base text-white/80 leading-relaxed mb-8 max-w-xl">
                {page.subheading}
              </p>

              {!compactPreview && page.body && (
                <p className="text-sm text-white/70 leading-relaxed mb-8 max-w-xl">{page.body}</p>
              )}

              {shownPrograms.length > 0 && (
                <div className="divide-y divide-white/12 border-t border-b border-white/12 mb-8">
                  {shownPrograms.map((prog, idx) => (
                    <div key={prog.id} className="py-4 flex items-start gap-4">
                      <span className="font-mono text-xs text-[#91D8F5] pt-1 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <div>
                        <h3 className="text-base font-semibold text-white">{prog.title}</h3>
                        {prog.description && (
                          <p className="mt-1 text-sm text-white/70 leading-relaxed">
                            {prog.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href={trainingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-[#91D8F5] hover:text-[#29292E] transition-colors duration-200 rounded-md whitespace-nowrap"
              >
                <span>{page.ctaPrimaryLabel || 'Enquire About Training'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              {compactPreview && (
                <Link
                  to="/training"
                  className="inline-flex items-center gap-1.5 px-5 py-3.5 text-xs font-semibold tracking-[0.08em] uppercase text-white/90 border border-white/25 hover:border-[#91D8F5] hover:text-[#91D8F5] rounded-md transition-colors whitespace-nowrap"
                >
                  <span>Explore Training School</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[340px] lg:min-h-[480px] rounded-2xl overflow-hidden bg-white/5 border border-white/10">
              <SafeImage
                src={page.imageUrl}
                alt="Laidby Richy Studio practical beauty training"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

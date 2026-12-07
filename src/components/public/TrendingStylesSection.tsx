import React, { useEffect, useState } from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import type { SiteSettings, TrendingStyle } from '../../types/cms';
import { buildStyleWhatsAppUrl } from '../../lib/api';
import { SafeImage } from '../SafeImage';

interface TrendingStylesSectionProps {
  styles: TrendingStyle[];
  settings: SiteSettings;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
}

export function TrendingStylesSection({
  styles,
  settings,
  eyebrow,
  heading,
  subheading,
}: TrendingStylesSectionProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedStyle, setSelectedStyle] = useState<TrendingStyle | null>(null);

  const uniqueCategories = [
    'All',
    ...Array.from(new Set(styles.map((s) => s.category).filter(Boolean))),
  ];

  const filtered =
    activeCategory === 'All'
      ? styles
      : styles.filter((s) => s.category.toLowerCase() === activeCategory.toLowerCase());

  useEffect(() => {
    if (!selectedStyle) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedStyle(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedStyle]);

  return (
    <section id="trending-styles" className="bg-[#F5F5F7] py-16 lg:py-24 border-y border-[#29292E]/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <span className="h-[2px] w-8 bg-[#91D8F5]" />
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-[#29292E]/65">
                {eyebrow || 'Lookbook Inspiration'}
              </span>
            </div>
            <h2
              className="font-editorial font-semibold text-[#29292E] leading-[1.08] mb-4"
              style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
            >
              {heading || 'Trending Styles & Inspiration'}
            </h2>
            <p className="text-base text-[#29292E]/75 leading-relaxed">
              {subheading ||
                'Explore signature wigs, frontal installs, braids, makeup looks, nail sets, and lash styles curated to inspire your next appointment.'}
            </p>
          </div>

          {uniqueCategories.length > 1 && (
            <div
              className="flex flex-wrap items-center gap-1.5 p-1 bg-white rounded-lg border border-[#29292E]/8 self-start"
              role="tablist"
              aria-label="Filter trending styles by category"
            >
              {uniqueCategories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#F000A8] text-white'
                        : 'text-[#29292E]/75 hover:text-[#29292E]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#29292E]/10 rounded-xl p-10 text-center text-sm text-[#29292E]/65">
            Trending lookbook inspiration is currently being refreshed. Message us on WhatsApp with any style reference you have in mind.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6">
            {filtered.map((item, idx) => {
              const isLarge = idx === 0 || (idx % 5 === 0 && filtered.length > 3);
              const spanClass = isLarge ? 'lg:col-span-6' : 'lg:col-span-3';
              const aspectClass = isLarge ? 'aspect-[4/3]' : 'aspect-[3/4]';

              return (
                <article
                  key={item.id}
                  className={`${spanClass} group bg-white rounded-xl overflow-hidden border border-[#29292E]/10 flex flex-col`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedStyle(item)}
                    className={`relative w-full ${aspectClass} overflow-hidden bg-[#29292E]/5 block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8]`}
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-70 group-hover:opacity-90 transition-opacity"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#91D8F5] mb-1">
                        {item.category}
                      </p>
                      <h3 className="font-editorial text-2xl font-medium leading-snug">
                        {item.name}
                      </h3>
                    </div>
                  </button>

                  <div className="p-4 flex items-center justify-between gap-3 mt-auto">
                    <button
                      type="button"
                      onClick={() => setSelectedStyle(item)}
                      className="text-xs font-semibold text-[#29292E] hover:text-[#F000A8] transition-colors"
                    >
                      Preview Look →
                    </button>
                    <a
                      href={buildStyleWhatsAppUrl(settings, item.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F000A8] hover:text-[#29292E] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Book Style</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {selectedStyle && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={selectedStyle.name}
          onClick={() => setSelectedStyle(null)}
        >
          <div
            className="bg-white text-[#29292E] rounded-2xl max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedStyle(null)}
              aria-label="Close style preview"
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-[#29292E] text-white hover:bg-[#F000A8] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="md:col-span-7 bg-[#19191E] max-h-[65vh] md:max-h-[540px] overflow-hidden">
              <SafeImage
                src={selectedStyle.imageUrl}
                alt={selectedStyle.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#F000A8] mb-2">
                  {selectedStyle.category}
                </p>
                <h3 className="font-editorial text-3xl font-semibold text-[#29292E] leading-tight mb-4">
                  {selectedStyle.name}
                </h3>
                {selectedStyle.description && (
                  <p className="text-sm text-[#29292E]/75 leading-relaxed">
                    {selectedStyle.description}
                  </p>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-[#29292E]/10 space-y-3">
                <a
                  href={buildStyleWhatsAppUrl(settings, selectedStyle.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-[#29292E] transition-colors rounded-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Book This Style</span>
                </a>
                {selectedStyle.linkUrl && (
                  <a
                    href={selectedStyle.linkUrl}
                    target={selectedStyle.linkUrl.startsWith('http') ? '_blank' : undefined}
                    rel={selectedStyle.linkUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.08em] uppercase text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/30 transition-colors rounded-md"
                  >
                    <span>Explore Related Service / Style</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <p className="text-[11px] text-[#29292E]/55 text-center">
                  Opens WhatsApp with {selectedStyle.name} pre-filled for your enquiry.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

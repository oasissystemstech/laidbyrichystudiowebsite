import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Play } from 'lucide-react';
import type { PageSection, SiteSettings, TikTokVideo } from '../../types/cms';
import { SafeImage } from '../SafeImage';

interface TikTokShowcaseSectionProps {
  page: PageSection;
  videos: TikTokVideo[];
  settings: SiteSettings;
  compactPreview?: boolean;
}

function TikTokIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.7a8.18 8.18 0 0 0 4.78 1.52V6.78a4.85 4.85 0 0 1-1.01-.09Z" />
    </svg>
  );
}

export function TikTokShowcaseSection({
  page,
  videos,
  settings,
  compactPreview = false,
}: TikTokShowcaseSectionProps) {
  const [activeEmbeds, setActiveEmbeds] = useState<Record<number, boolean>>({});
  const [failedThumbs, setFailedThumbs] = useState<Record<number, boolean>>({});
  const displayedVideos = compactPreview ? videos.slice(0, 4) : videos;

  const activateVideo = (id: number) => {
    setActiveEmbeds((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <section id="videos" className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <span className="h-[2px] w-8 bg-[#91D8F5]" />
              <span className="text-xs font-semibold tracking-[0.15em] uppercase text-[#29292E]/65">
                TikTok Studio Reels
              </span>
            </div>
            <h2
              className="font-editorial font-semibold text-[#29292E] leading-[1.1] mb-4"
              style={{ fontSize: 'clamp(2rem, 3.5vw, 3.25rem)', textWrap: 'balance' }}
            >
              {page.heading}
            </h2>
            <p className="text-base text-[#29292E]/75 leading-relaxed">{page.subheading}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            {compactPreview && (
              <Link
                to="/videos"
                className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-semibold tracking-[0.08em] uppercase text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/35 rounded-md transition-colors whitespace-nowrap"
              >
                <span>All Videos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <a
              href={settings.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold tracking-[0.08em] uppercase text-white bg-[#29292E] hover:bg-[#F000A8] transition-colors duration-200 rounded-md whitespace-nowrap"
            >
              <span>{page.ctaPrimaryLabel || 'Follow Us on TikTok'}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {displayedVideos.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {[
              {
                title: 'HD Lace Frontal Melting Session',
                desc: 'Behind the scenes inside our Weija Tetegu studio chair.',
                thumb: '/src/assets/images/service_wig_frontal_1796643974820.jpg',
              },
              {
                title: 'Soft-Glam Editorial Transformation',
                desc: 'Luminous skin prep, warm shimmer eyes, and balanced contour.',
                thumb: '/src/assets/images/service_makeup_glam_1796643975873.jpg',
              },
              {
                title: 'Custom Layered Bob Wig Reveal',
                desc: 'Natural hairline plucking and silky finished movement.',
                thumb: '/src/assets/images/trending_editorial_wig_1796644911417.jpg',
              },
              {
                title: 'Luxury Nail Art & Studio Finish',
                desc: 'Clean manicure shaping and glossy pearl chrome polish.',
                thumb: '/src/assets/images/service_nails_luxury_1796644910296.jpg',
              },
            ].map((reel, idx) => (
              <article
                key={idx}
                className="bg-[#F5F5F7]/50 border border-[#29292E]/10 rounded-xl overflow-hidden flex flex-col hover:border-[#F000A8]/50 transition-colors"
              >
                <div className="relative aspect-[9/16] bg-[#19191E] w-full overflow-hidden">
                  <SafeImage
                    src={reel.thumb}
                    alt={reel.title}
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                  />
                  <span className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-black/65 backdrop-blur-sm text-[10px] font-semibold tracking-wider uppercase text-white">
                    <TikTokIcon className="w-3 h-3 text-[#91D8F5]" />
                    <span>TikTok</span>
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <a
                    href={settings.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Watch ${reel.title} on TikTok`}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white group"
                  >
                    <span className="w-14 h-14 rounded-full bg-[#F000A8] group-hover:scale-105 transition-transform duration-200 flex items-center justify-center shadow-lg">
                      <Play className="w-6 h-6 fill-white text-white ml-0.5" />
                    </span>
                    <span className="text-xs font-semibold tracking-wide bg-black/55 px-3 py-1 rounded">
                      Watch on TikTok
                    </span>
                  </a>
                </div>
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3 bg-white">
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-[#29292E] leading-snug line-clamp-2">
                      {reel.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[#29292E]/70 line-clamp-2">
                      {reel.desc}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#29292E]/8 flex items-center justify-between text-xs">
                    <span className="text-[#29292E]/55">@laidbyrichystudio</span>
                    <a
                      href={settings.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#F000A8] hover:text-[#29292E] transition-colors"
                    >
                      <span>Open TikTok</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div
            className={
              compactPreview
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
            }
          >
            {displayedVideos.map((video) => {
              const canEmbed = Boolean(video.videoId);
              const isPlaying = Boolean(activeEmbeds[video.id]);
              const showThumb = Boolean(video.thumbnailUrl) && !failedThumbs[video.id];

              return (
                <article
                  key={video.id}
                  className="bg-[#F5F5F7]/50 border border-[#29292E]/10 rounded-xl overflow-hidden flex flex-col hover:border-[#F000A8]/50 transition-colors"
                >
                  <div className="relative aspect-[9/16] bg-[#19191E] w-full overflow-hidden">
                    {canEmbed && isPlaying ? (
                      <iframe
                        src={`https://www.tiktok.com/embed/v2/${encodeURIComponent(video.videoId)}`}
                        title={video.title}
                        loading="lazy"
                        allow="encrypted-media; fullscreen"
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <div className="relative w-full h-full">
                        {showThumb ? (
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            loading="lazy"
                            onError={() =>
                              setFailedThumbs((prev) => ({ ...prev, [video.id]: true }))
                            }
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#29292E] to-[#19191E] text-white">
                            <span className="text-[11px] tracking-[0.16em] uppercase text-[#91D8F5] mb-3">
                              Laidby Richy Studio
                            </span>
                            <p className="font-editorial text-2xl text-white/95 max-w-[210px] leading-snug">
                              {video.title}
                            </p>
                          </div>
                        )}

                        <span className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-black/65 backdrop-blur-sm text-[10px] font-semibold tracking-wider uppercase text-white">
                          <TikTokIcon className="w-3 h-3 text-[#91D8F5]" />
                          <span>TikTok</span>
                        </span>

                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                        {canEmbed ? (
                          <button
                            type="button"
                            onClick={() => activateVideo(video.id)}
                            aria-label={`Play ${video.title}`}
                            className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8]"
                          >
                            <span className="w-14 h-14 rounded-full bg-[#F000A8] group-hover:scale-105 transition-transform duration-200 flex items-center justify-center shadow-lg">
                              <Play className="w-6 h-6 fill-white text-white ml-0.5" />
                            </span>
                            <span className="text-xs font-semibold tracking-wide bg-black/55 px-3 py-1 rounded">
                              Play Reel
                            </span>
                          </button>
                        ) : (
                          <a
                            href={video.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white group"
                          >
                            <span className="w-14 h-14 rounded-full bg-[#29292E]/90 border border-white/25 group-hover:bg-[#F000A8] transition-colors flex items-center justify-center">
                              <ExternalLink className="w-5 h-5" />
                            </span>
                            <span className="text-xs font-semibold tracking-wide bg-black/55 px-3 py-1 rounded">
                              Watch on TikTok
                            </span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3 bg-white">
                    <div>
                      <h3 className="text-sm sm:text-base font-semibold text-[#29292E] leading-snug line-clamp-2">
                        {video.title}
                      </h3>
                      {video.description && (
                        <p className="mt-1.5 text-xs sm:text-sm text-[#29292E]/70 line-clamp-2">
                          {video.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#29292E]/8 flex items-center justify-between text-xs">
                      <span className="text-[#29292E]/55">
                        {video.isFeatured ? 'Featured Reel' : 'Studio Reel'}
                      </span>
                      <a
                        href={video.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#F000A8] hover:text-[#29292E] transition-colors"
                      >
                        <span>Open TikTok</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Play,
  X,
  ZoomIn,
} from 'lucide-react';
import type { GalleryImage, PageSection } from '../../types/cms';
import { getSafeExternalUrl } from '../../lib/api';
import { SafeImage } from '../SafeImage';

interface GallerySectionProps {
  page: PageSection;
  images: GalleryImage[];
  compactPreview?: boolean;
}

const CATEGORIES = ['All', 'Makeup', 'Hair', 'Wigs', 'Braiding', 'Nails', 'Lashes', 'Brows'];

function isDirectVideoUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  return (
    clean.startsWith('/uploads/') ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/.test(clean)
  );
}

function resolveEmbedVideoUrl(rawUrl: string): string | null {
  const safe = getSafeExternalUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube.com/embed/${v}`;
      }
      const shortsMatch = parsed.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{6,20})/);
      if (shortsMatch?.[1]) {
        return `https://www.youtube.com/embed/${shortsMatch[1]}`;
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}`;
      }
    }
    if (host.includes('vimeo.com')) {
      const idMatch = parsed.pathname.match(/\/(\d{5,15})/);
      if (idMatch?.[1]) {
        return `https://player.vimeo.com/video/${idMatch[1]}`;
      }
    }
    if (host.includes('tiktok.com')) {
      const idMatch = parsed.pathname.match(/\/video\/(\d{8,25})/);
      if (idMatch?.[1]) {
        return `https://www.tiktok.com/embed/v2/${idMatch[1]}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function GallerySection({ page, images, compactPreview = false }: GallerySectionProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video'>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const photoItems = images.filter((img) => img.mediaType !== 'video');
  const videoItems = images.filter((img) => img.mediaType === 'video' && Boolean(img.videoUrl));
  const hasVideos = videoItems.length > 0;

  // Homepage preview displays strictly up to 6 curated images in configured 3x2 order
  const homePool = photoItems.some((i) => i.showOnHome)
    ? photoItems
        .filter((i) => i.showOnHome)
        .sort((a, b) => {
          const ao = a.homeOrder > 0 ? a.homeOrder : 9999 + a.displayOrder;
          const bo = b.homeOrder > 0 ? b.homeOrder : 9999 + b.displayOrder;
          return ao - bo || a.displayOrder - b.displayOrder;
        })
    : photoItems;

  const availableCategories = CATEGORIES.filter(
    (cat) => cat === 'All' || images.some((img) => img.category.toLowerCase() === cat.toLowerCase())
  );

  const categoryFiltered = compactPreview
    ? homePool
    : images.filter((img) => {
        const matchesCat =
          activeCategory === 'All' ||
          img.category.toLowerCase() === activeCategory.toLowerCase();
        const matchesMedia =
          mediaFilter === 'all' ||
          (mediaFilter === 'video' ? img.mediaType === 'video' : img.mediaType !== 'video');
        return matchesCat && matchesMedia;
      });

  const filtered = compactPreview ? categoryFiltered.slice(0, 6) : categoryFiltered;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, filtered.length]);

  const hasPlaceholders = !compactPreview && photoItems.some((i) => i.isPlaceholder);
  const activeModalItem = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <section id="gallery" className="bg-white py-14 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 lg:mb-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-3">
              <span className="h-[2px] w-8 bg-[#F000A8]" />
              <span className="text-xs font-semibold tracking-[0.15em] uppercase text-[#29292E]/65">
                Our Work
              </span>
            </div>
            <h2
              className="font-editorial font-semibold text-[#29292E] leading-[1.1] mb-3"
              style={{ fontSize: 'clamp(2rem, 3.5vw, 3.25rem)', textWrap: 'balance' }}
            >
              {page.heading}
            </h2>
            <p className="text-base text-[#29292E]/75 leading-relaxed">{page.subheading}</p>
            {hasPlaceholders && (
              <p className="mt-2 text-xs text-[#29292E]/55">
                Note: Lookbook preview photography is shown for categories awaiting live client uploads.
              </p>
            )}
          </div>

          {compactPreview ? (
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#29292E] hover:bg-[#F000A8] transition-colors rounded-md self-start lg:self-auto whitespace-nowrap shrink-0"
            >
              <span>View Full Gallery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <div className="flex flex-col items-start lg:items-end gap-2.5">
              {hasVideos && (
                <div
                  className="inline-flex items-center gap-1 p-1 bg-[#F5F5F7] rounded-lg"
                  role="tablist"
                  aria-label="Filter gallery by media type"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaFilter === 'all'}
                    onClick={() => {
                      setMediaFilter('all');
                      setLightboxIndex(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      mediaFilter === 'all'
                        ? 'bg-[#F000A8] text-white'
                        : 'text-[#29292E]/75 hover:text-[#29292E]'
                    }`}
                  >
                    All Work ({images.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaFilter === 'image'}
                    onClick={() => {
                      setMediaFilter('image');
                      setLightboxIndex(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      mediaFilter === 'image'
                        ? 'bg-[#F000A8] text-white'
                        : 'text-[#29292E]/75 hover:text-[#29292E]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Photos ({photoItems.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaFilter === 'video'}
                    onClick={() => {
                      setMediaFilter('video');
                      setLightboxIndex(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      mediaFilter === 'video'
                        ? 'bg-[#F000A8] text-white'
                        : 'text-[#29292E]/75 hover:text-[#29292E]'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Videos ({videoItems.length})</span>
                  </button>
                </div>
              )}

              <div
                className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F5F5F7] rounded-lg"
                role="tablist"
                aria-label="Filter gallery by category"
              >
                {availableCategories.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActiveCategory(cat);
                        setLightboxIndex(null);
                      }}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#29292E] text-white'
                          : 'text-[#29292E]/75 hover:text-[#29292E]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 border border-[#29292E]/10 rounded-xl text-center text-sm text-[#29292E]/65 bg-[#F5F5F7]">
            No gallery items published in this selection yet.
          </div>
        ) : compactPreview ? (
          /* Homepage Gallery Preview: 3 columns x 2 rows on desktop, 2 per row on tablet/mobile */
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F5F5F7] border border-[#29292E]/10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8]"
              >
                <SafeImage
                  src={item.imageUrl}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {/* Subtle gradient strictly behind bottom caption so subject stays dominant */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 via-black/30 to-transparent transition-opacity"
                />
                <span className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/35 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <ZoomIn className="w-4 h-4" />
                </span>
                <div className="absolute inset-x-0 bottom-0 px-3.5 py-3 text-white">
                  <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#91D8F5]">
                    {item.category}
                  </p>
                  <p className="text-xs sm:text-sm font-medium leading-snug line-clamp-1 mt-0.5">
                    {item.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          /* Full Gallery Page: Integrated Photos & Videos */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6">
            {filtered.map((item, idx) => {
              const isWide = idx === 0 || (idx % 5 === 0 && filtered.length > 3);
              const spanClass = isWide ? 'lg:col-span-6' : 'lg:col-span-3';
              const aspectClass = isWide ? 'aspect-[4/3]' : 'aspect-[3/4]';
              const isVideo = item.mediaType === 'video';
              const isDirect = isVideo && isDirectVideoUrl(item.videoUrl);

              return (
                <figure key={item.id} className={`${spanClass} group`}>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={isVideo ? `Play video: ${item.title}` : `View image: ${item.title}`}
                    className={`relative w-full ${aspectClass} rounded-xl overflow-hidden bg-[#19191E] block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8]`}
                  >
                    {isVideo ? (
                      <>
                        {item.imageUrl ? (
                          <SafeImage
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : isDirect ? (
                          <video
                            src={`${item.videoUrl}#t=0.1`}
                            preload="metadata"
                            muted
                            playsInline
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#29292E] via-[#19191E] to-black flex items-center justify-center p-6 text-center">
                            <span className="font-editorial text-xl text-white/85">
                              {item.title}
                            </span>
                          </div>
                        )}

                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-colors"
                        />

                        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#19191E]/80 backdrop-blur-sm text-[11px] font-semibold tracking-wider uppercase text-white">
                          <Film className="w-3 h-3 text-[#91D8F5]" />
                          <span>Video</span>
                        </span>

                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="w-14 h-14 rounded-full bg-white/95 text-[#29292E] group-hover:bg-[#F000A8] group-hover:text-white shadow-lg flex items-center justify-center transition-colors">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </span>
                      </>
                    ) : (
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    )}
                  </button>
                  <figcaption className="mt-3 flex items-baseline justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#29292E]">{item.title}</p>
                      <p className="text-xs text-[#29292E]/60 mt-0.5">
                        {item.category}
                        {isVideo
                          ? ' · Studio Video'
                          : item.isPlaceholder
                          ? ' · Studio Lookbook Preview'
                          : ''}
                      </p>
                    </div>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}
      </div>

      {lightboxIndex !== null && activeModalItem && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activeModalItem.title}
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close gallery viewer"
            className="absolute top-5 right-5 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-[#F000A8] text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length);
                }}
                aria-label="Previous gallery item"
                className="absolute left-4 sm:left-8 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % filtered.length);
                }}
                aria-label="Next gallery item"
                className="absolute right-4 sm:right-8 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div
            className="max-w-4xl w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            {activeModalItem.mediaType === 'video' ? (
              (() => {
                const rawVideo = activeModalItem.videoUrl;
                if (isDirectVideoUrl(rawVideo)) {
                  return (
                    <video
                      key={activeModalItem.id}
                      src={rawVideo}
                      poster={activeModalItem.imageUrl || undefined}
                      controls
                      playsInline
                      preload="metadata"
                      className="max-h-[75vh] w-full max-w-3xl rounded-lg bg-black shadow-2xl"
                    />
                  );
                }
                const embedUrl = resolveEmbedVideoUrl(rawVideo);
                if (embedUrl) {
                  return (
                    <div className="w-full max-w-3xl aspect-video rounded-lg overflow-hidden bg-black shadow-2xl">
                      <iframe
                        key={activeModalItem.id}
                        src={embedUrl}
                        title={activeModalItem.title}
                        allow="encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>
                  );
                }
                const safeExternal = getSafeExternalUrl(rawVideo);
                return (
                  <div className="w-full max-w-md rounded-xl bg-[#19191E] border border-white/15 p-8 text-center text-white space-y-4">
                    <Film className="w-10 h-10 text-[#F000A8] mx-auto" />
                    <p className="font-editorial text-2xl">{activeModalItem.title}</p>
                    {safeExternal && (
                      <a
                        href={safeExternal}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] rounded-md transition-colors"
                      >
                        <span>Open Video</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                );
              })()
            ) : (
              <img
                src={activeModalItem.imageUrl}
                alt={activeModalItem.title}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            )}

            <div className="mt-4 text-center text-white">
              <p className="font-editorial text-2xl">{activeModalItem.title}</p>
              <p className="text-xs text-white/70 mt-1">
                {activeModalItem.category}
                {activeModalItem.description ? ` · ${activeModalItem.description}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

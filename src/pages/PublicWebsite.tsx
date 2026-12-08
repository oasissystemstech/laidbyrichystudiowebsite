import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { fetchAdminPreview, fetchPublicSite, resolveCtaHref } from '../lib/api';
import { resolveShareMetaFromPayload } from '../lib/socialMeta';
import { useAuth } from '../context/AuthContext';
import type { PageSection, PublicSitePayload } from '../types/cms';
import { PublicHeader } from '../components/public/PublicHeader';
import { HeroSection } from '../components/public/HeroSection';
import { AboutSection } from '../components/public/AboutSection';
import { ServicesSection } from '../components/public/ServicesSection';
import { TrendingStylesSection } from '../components/public/TrendingStylesSection';
import { CeoProfileSection } from '../components/public/CeoProfileSection';
import { TikTokShowcaseSection } from '../components/public/TikTokShowcaseSection';
import { GallerySection } from '../components/public/GallerySection';
import { TrainingSection } from '../components/public/TrainingSection';
import { ContactSection } from '../components/public/ContactSection';
import { FloatingWhatsApp, PublicFooter } from '../components/public/PublicFooter';
import { PageBanner } from './public/PageBanner';
import { ServiceDetailPage } from './public/ServiceDetailPage';
import { NotFoundPage } from './public/NotFoundPage';

export type PublicRouteView =
  | 'home'
  | 'about'
  | 'services'
  | 'service-detail'
  | 'training'
  | 'gallery'
  | 'videos'
  | 'contact'
  | 'not-found';

interface PublicWebsiteProps {
  view: PublicRouteView;
  previewMode?: boolean;
}

function makeFallbackPage(slug: PageSection['slug'], title: string, heading: string): PageSection {
  return {
    id: 0,
    slug,
    title,
    heading,
    subheading: '',
    body: '',
    ctaPrimaryLabel: '',
    ctaPrimaryLink: '',
    ctaSecondaryLabel: '',
    ctaSecondaryLink: '',
    imageUrl: '',
    seoTitle: '',
    seoDescription: '',
    isEnabled: true,
    status: 'published',
    displayOrder: 0,
    hasUnpublishedDraft: false,
    draftContent: null,
    extras: {},
    updatedAt: '',
    publishedAt: null,
  };
}

export function PublicWebsite({ view, previewMode = false }: PublicWebsiteProps) {
  const { token } = useAuth();
  const location = useLocation();
  const [data, setData] = useState<PublicSitePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const loader = previewMode && token ? fetchAdminPreview(token) : fetchPublicSite();
    loader
      .then((payload) => {
        if (!active) return;
        setData(payload);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load website');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [previewMode, token]);

  useEffect(() => {
    if (!data) return;
    const targetPath = view === 'not-found' ? '/' : location.pathname;
    const shareMeta = resolveShareMetaFromPayload(data, window.location.origin, targetPath);

    const resolvedTitle =
      view === 'not-found'
        ? `Page Not Found | ${data.settings.businessName}`
        : shareMeta.title;

    document.title = resolvedTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', shareMeta.description);
    upsertMeta('property', 'og:type', shareMeta.type);
    upsertMeta('property', 'og:site_name', shareMeta.siteName);
    upsertMeta('property', 'og:url', shareMeta.canonicalUrl);
    upsertMeta('property', 'og:title', resolvedTitle);
    upsertMeta('property', 'og:description', shareMeta.description);
    upsertMeta('property', 'og:image', shareMeta.imageUrl);
    upsertMeta('property', 'og:image:secure_url', shareMeta.imageUrl);
    upsertMeta('property', 'og:image:alt', shareMeta.imageAlt);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', resolvedTitle);
    upsertMeta('name', 'twitter:description', shareMeta.description);
    upsertMeta('name', 'twitter:image', shareMeta.imageUrl);
    upsertMeta('name', 'twitter:image:alt', shareMeta.imageAlt);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', shareMeta.canonicalUrl);
  }, [data, view, location.pathname]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#19191E] flex flex-col items-center justify-center p-6 text-white">
        <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#F000A8] animate-spin mb-4" />
        <p className="text-sm text-white/70">Loading Laidby Richy Studio...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-editorial text-3xl font-semibold text-[#29292E] mb-3">
          Laidby Richy Studio
        </h1>
        <p className="text-sm text-[#29292E]/70 max-w-md mb-6">
          {error || 'We are refreshing our studio showcase. Please try again shortly.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const orderedPages = [...data.pages]
    .filter((p) => (previewMode ? p.isEnabled : p.isEnabled && p.status === 'published'))
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const pageBySlug = new Map<string, PageSection>(orderedPages.map((p) => [p.slug, p]));
  const enabledSlugs = new Set(orderedPages.map((p) => p.slug));

  const homePage = pageBySlug.get('home') || makeFallbackPage('home', 'Home', 'Where Beauty Meets Your Unique Style.');
  const aboutPage = pageBySlug.get('about');
  const servicesPage = pageBySlug.get('services');
  const trainingPage = pageBySlug.get('training');
  const galleryPage = pageBySlug.get('gallery');
  const videosPage = pageBySlug.get('videos');
  const contactPage = pageBySlug.get('contact');

  const renderMainContent = () => {
    switch (view) {
      case 'home':
        return (
          <>
            <HeroSection page={homePage} slides={data.heroSlides || []} settings={data.settings} />
            {aboutPage && <AboutSection page={aboutPage} settings={data.settings} compactPreview />}
            {servicesPage && (
              <ServicesSection
                page={servicesPage}
                categories={data.categories}
                services={data.services}
                settings={data.settings}
                compactPreview
              />
            )}
            <TrendingStylesSection
              styles={data.trendingStyles || []}
              settings={data.settings}
              eyebrow={homePage.extras?.trendingEyebrow}
              heading={homePage.extras?.trendingHeading}
              subheading={homePage.extras?.trendingSubheading}
            />
            {homePage.extras?.promoEnabled && homePage.extras?.promoHeading && (
              <section className="bg-[#19191E] text-white py-12 lg:py-16 border-b border-white/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="max-w-2xl">
                    {homePage.extras.promoEyebrow && (
                      <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#91D8F5] mb-2">
                        {homePage.extras.promoEyebrow}
                      </p>
                    )}
                    <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-white mb-2">
                      {homePage.extras.promoHeading}
                    </h2>
                    {homePage.extras.promoBody && (
                      <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                        {homePage.extras.promoBody}
                      </p>
                    )}
                  </div>
                  {homePage.extras.promoCtaLabel && (
                    <div className="shrink-0">
                      {(() => {
                        const promoHref = resolveCtaHref(
                          homePage.extras?.promoCtaLink || 'whatsapp-appointment',
                          data.settings.whatsapp,
                          data.settings.whatsappAppointmentMsg,
                          data.settings.whatsappTrainingMsg
                        );
                        const isExt = promoHref.startsWith('http') || promoHref.startsWith('tel:');
                        return isExt ? (
                          <a
                            href={promoHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-7 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] transition-colors rounded-md"
                          >
                            {homePage.extras.promoCtaLabel}
                          </a>
                        ) : (
                          <Link
                            to={promoHref}
                            className="inline-flex items-center gap-2 px-7 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] transition-colors rounded-md"
                          >
                            {homePage.extras.promoCtaLabel}
                          </Link>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </section>
            )}
            {videosPage && (
              <TikTokShowcaseSection
                page={videosPage}
                videos={data.tiktokVideos}
                settings={data.settings}
                compactPreview
              />
            )}
            {trainingPage && (
              <TrainingSection
                page={trainingPage}
                programs={data.trainingPrograms}
                settings={data.settings}
                compactPreview
              />
            )}
            {galleryPage && (
              <GallerySection page={galleryPage} images={data.gallery} compactPreview />
            )}
            {contactPage && (
              <ContactSection page={contactPage} settings={data.settings} compactPreview />
            )}
          </>
        );

      case 'about': {
        const activeAbout =
          aboutPage || makeFallbackPage('about', 'About Us', 'Beauty Is An Art. Let Us Create Yours.');
        return (
          <>
            <PageBanner
              eyebrow="About Our Studio"
              title={activeAbout.title || 'About Laidby Richy Studio'}
              description={activeAbout.subheading || data.settings.location}
            />
            <AboutSection page={activeAbout} settings={data.settings} />
            <CeoProfileSection ceoProfile={data.ceoProfile} />
          </>
        );
      }

      case 'services': {
        const activeServices =
          servicesPage ||
          makeFallbackPage('services', 'Our Services', 'Everything Beauty, All In One Place.');
        return (
          <>
            <PageBanner
              eyebrow="Beauty Menu"
              title={activeServices.title || 'Our Services'}
              description={activeServices.subheading}
            />
            <ServicesSection
              page={activeServices}
              categories={data.categories}
              services={data.services}
              settings={data.settings}
            />
          </>
        );
      }

      case 'service-detail':
        return <ServiceDetailPage data={data} />;

      case 'training': {
        const activeTraining =
          trainingPage ||
          makeFallbackPage('training', 'Beauty Training School', 'Learn Professional Beauty Skills.');
        return (
          <>
            <PageBanner
              eyebrow="Beauty Academy"
              title={activeTraining.title || 'Beauty Training School'}
              description={activeTraining.subheading}
            />
            <TrainingSection
              page={activeTraining}
              programs={data.trainingPrograms}
              settings={data.settings}
            />
          </>
        );
      }

      case 'gallery': {
        const activeGallery =
          galleryPage || makeFallbackPage('gallery', 'Studio Gallery', 'A Glimpse Of Our Artistry.');
        return (
          <>
            <PageBanner
              eyebrow="Portfolio"
              title={activeGallery.title || 'Studio Gallery'}
              description={activeGallery.subheading}
            />
            <GallerySection page={activeGallery} images={data.gallery} />
          </>
        );
      }

      case 'videos': {
        const activeVideos =
          videosPage ||
          makeFallbackPage('videos', 'TikTok Videos', 'Watch The Beauty Come To Life.');
        return (
          <>
            <PageBanner
              eyebrow="Studio Reels"
              title={activeVideos.title || 'TikTok Showcase'}
              description={activeVideos.subheading}
            />
            <TikTokShowcaseSection
              page={activeVideos}
              videos={data.tiktokVideos}
              settings={data.settings}
            />
          </>
        );
      }

      case 'contact': {
        const activeContact =
          contactPage ||
          makeFallbackPage('contact', 'Contact Us', 'Visit Or Message Laidby Richy Studio.');
        return (
          <>
            <PageBanner
              eyebrow="Appointments & Location"
              title={activeContact.title || 'Contact & Booking'}
              description={activeContact.subheading}
            />
            <ContactSection page={activeContact} settings={data.settings} />
          </>
        );
      }

      case 'not-found':
      default:
        return <NotFoundPage />;
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#29292E] flex flex-col">
      {previewMode && (
        <div className="bg-[#29292E] text-white px-4 py-2.5 text-xs flex items-center justify-between gap-4 border-b border-white/10">
          <span>
            Preview Mode — Showing saved drafts and unpublished content alongside published sections.
          </span>
          <Link
            to="/admin"
            className="font-semibold text-[#91D8F5] hover:text-white whitespace-nowrap shrink-0"
          >
            Return to Admin CMS →
          </Link>
        </div>
      )}

      <PublicHeader settings={data.settings} enabledSlugs={enabledSlugs} pages={orderedPages} />

      <main className="flex-1">{renderMainContent()}</main>

      <PublicFooter settings={data.settings} />
      <FloatingWhatsApp settings={data.settings} />
    </div>
  );
}

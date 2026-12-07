import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle } from 'lucide-react';
import type { PageSection, ServiceCategory, ServiceItem, SiteSettings } from '../../types/cms';
import { buildServiceWhatsAppUrl } from '../../lib/api';
import { SafeImage } from '../SafeImage';

interface ServicesSectionProps {
  page: PageSection;
  categories: ServiceCategory[];
  services: ServiceItem[];
  settings: SiteSettings;
  compactPreview?: boolean;
}

function ServiceImageCard({
  service,
  fallbackImage,
  settings,
  categoryLabel,
}: {
  service: ServiceItem;
  fallbackImage: string;
  settings: SiteSettings;
  categoryLabel?: string;
}) {
  const whatsAppHref = buildServiceWhatsAppUrl(settings, service);

  return (
    <article className="group relative aspect-[4/5] rounded-xl overflow-hidden bg-[#19191E] shadow-sm hover:shadow-xl transition-all duration-300">
      <SafeImage
        src={service.imageUrl || fallbackImage}
        alt={service.name}
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
      />

      {/* Subtle bottom-heavy gradient preserves image vibrancy while keeping bottom copy high-contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101015]/95 via-[#101015]/55 via-45% to-black/15 transition-opacity duration-300"
      />

      {/* Full-card subtle click target for service details (sits behind interactive buttons) */}
      <Link
        to={`/services/${service.slug}`}
        aria-label={`View details for ${service.name}`}
        className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F000A8] rounded-xl"
      />

      {categoryLabel && (
        <span className="pointer-events-none absolute top-4 left-4 z-20 px-2.5 py-1 rounded-md bg-[#141418]/75 backdrop-blur-sm border border-white/10 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#91D8F5]">
          {categoryLabel}
        </span>
      )}

      <div className="relative z-20 h-full flex flex-col justify-end p-5 sm:p-6 pointer-events-none">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-editorial text-2xl sm:text-[1.65rem] font-semibold text-white leading-tight drop-shadow-sm group-hover:text-[#91D8F5] transition-colors">
            <Link to={`/services/${service.slug}`} className="pointer-events-auto">
              {service.name}
            </Link>
          </h3>
          {service.showPrice && service.price && (
            <span className="text-xs font-semibold text-[#91D8F5] tabular-nums shrink-0">
              {service.price}
            </span>
          )}
        </div>

        {service.description && (
          <p className="mt-2 text-xs sm:text-sm text-white/85 leading-relaxed line-clamp-2">
            {service.description}
          </p>
        )}

        <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center justify-between gap-3 pointer-events-auto">
          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold tracking-wide text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] transition-colors rounded-md whitespace-nowrap shadow-sm"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Book Now</span>
          </a>

          <Link
            to={`/services/${service.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-[#91D8F5] transition-colors whitespace-nowrap"
          >
            <span>Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ServicesSection({
  page,
  categories,
  services,
  settings,
  compactPreview = false,
}: ServicesSectionProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');

  const visibleCategories = categories.filter((cat) =>
    services.some((s) => s.categoryId === cat.id)
  );
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const homeFeaturedServices = [...services]
    .filter((s) => s.showOnHome)
    .sort((a, b) => {
      const orderA = a.homeOrder > 0 ? a.homeOrder : 999;
      const orderB = b.homeOrder > 0 ? b.homeOrder : 999;
      if (orderA !== orderB) return orderA - orderB;
      if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
      return a.id - b.id;
    })
    .slice(0, 6);

  const homepageServices =
    homeFeaturedServices.length > 0 ? homeFeaturedServices : services.slice(0, 6);

  const activeGroups = visibleCategories
    .filter((cat) => selectedCategoryId === 'all' || cat.id === selectedCategoryId)
    .map((cat) => ({
      category: cat,
      items: services.filter((s) => s.categoryId === cat.id),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <section id="services" className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10 lg:mb-12">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <span className="h-[2px] w-8 bg-[#F000A8]" />
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-[#29292E]/65">
                Our Beauty Services
              </span>
            </div>
            <h2
              className="font-editorial font-semibold text-[#29292E] leading-[1.08] mb-4"
              style={{ fontSize: 'clamp(2.1rem, 3.8vw, 3.4rem)', textWrap: 'balance' }}
            >
              {page.heading}
            </h2>
            <p className="text-base text-[#29292E]/75 leading-relaxed">{page.subheading}</p>
          </div>

          {!compactPreview && visibleCategories.length > 1 && (
            <div
              className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F5F5F7] rounded-lg self-start lg:self-auto"
              role="tablist"
              aria-label="Filter services by category"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategoryId === 'all'}
                onClick={() => setSelectedCategoryId('all')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategoryId === 'all'
                    ? 'bg-[#29292E] text-white'
                    : 'text-[#29292E]/75 hover:text-[#29292E]'
                }`}
              >
                All Categories
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategoryId === cat.id}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#29292E] text-white'
                      : 'text-[#29292E]/75 hover:text-[#29292E]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {compactPreview ? (
          homepageServices.length === 0 ? (
            <div className="py-12 border-t border-b border-[#29292E]/10 text-center text-sm text-[#29292E]/65">
              Services are currently being updated. Contact us directly on WhatsApp for enquiries.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {homepageServices.map((svc) => (
                <ServiceImageCard
                  key={svc.id}
                  service={svc}
                  fallbackImage={page.imageUrl}
                  settings={settings}
                  categoryLabel={categoryNameById.get(svc.categoryId)}
                />
              ))}
            </div>
          )
        ) : activeGroups.length === 0 ? (
          <div className="py-12 border-t border-b border-[#29292E]/10 text-center text-sm text-[#29292E]/65">
            Services are currently being updated. Contact us directly on WhatsApp for enquiries.
          </div>
        ) : (
          <div className="space-y-14">
            {activeGroups.map(({ category, items }) => (
              <div key={category.id} className="pt-8 border-t border-[#29292E]/12">
                <div className="mb-6">
                  <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#F000A8] mb-1.5">
                    {category.name}
                  </p>
                  {category.description && (
                    <p className="text-sm text-[#29292E]/70 max-w-2xl">
                      {category.description}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {items.map((svc) => (
                    <ServiceImageCard
                      key={svc.id}
                      service={svc}
                      fallbackImage={page.imageUrl}
                      settings={settings}
                      categoryLabel={category.name}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {compactPreview && (
          <div className="mt-12 pt-8 border-t border-[#29292E]/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-[#29292E]/70">
              Explore all 11 studio treatments, brow &amp; lash enhancements, and custom wig artistry.
            </p>
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#29292E] hover:bg-[#F000A8] transition-colors rounded-md whitespace-nowrap"
            >
              <span>Explore All Services</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

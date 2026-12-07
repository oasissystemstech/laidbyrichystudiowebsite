import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { PublicSitePayload } from '../../types/cms';
import { buildServiceWhatsAppUrl, buildTelUrl } from '../../lib/api';
import { SafeImage } from '../../components/SafeImage';

interface ServiceDetailPageProps {
  data: PublicSitePayload;
}

export function ServiceDetailPage({ data }: ServiceDetailPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const service = data.services.find((s) => s.slug === slug);

  if (!service) {
    return (
      <section className="bg-white py-20 lg:py-28">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#F000A8] mb-3">
            Service Not Found
          </p>
          <h1 className="font-editorial text-4xl font-semibold text-[#29292E] mb-4">
            We Could Not Find That Service
          </h1>
          <p className="text-base text-[#29292E]/70 mb-8">
            The service you are looking for may have been renamed or updated. Browse our full beauty menu or message us on WhatsApp.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Browse All Services</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const category = data.categories.find((c) => c.id === service.categoryId);
  const related = data.services
    .filter((s) => s.categoryId === service.categoryId && s.id !== service.id)
    .slice(0, 3);
  const whatsAppHref = buildServiceWhatsAppUrl(data.settings, service);
  const telHref = buildTelUrl(data.settings.telephone);

  return (
    <>
      <div className="bg-[#19191E] text-white border-b border-white/10 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-white/60 flex flex-wrap items-center gap-2">
            <Link to="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/services" className="hover:text-white transition-colors">
              Services
            </Link>
            {category && (
              <>
                <span aria-hidden="true">/</span>
                <span className="text-white/75">{category.name}</span>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span className="text-[#91D8F5]">{service.name}</span>
          </nav>
        </div>
      </div>

      <section className="bg-white py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#F5F5F7] border border-[#29292E]/10">
                <SafeImage
                  src={service.imageUrl}
                  alt={service.name}
                  loading="eager"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6">
              {category && (
                <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#F000A8] mb-3">
                  {category.name}
                </p>
              )}

              <h1
                className="font-editorial font-semibold text-[#29292E] leading-[1.08] mb-4"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)' }}
              >
                {service.name}
              </h1>

              {service.showPrice && service.price && (
                <p className="text-lg font-semibold text-[#29292E] tabular-nums mb-5">
                  {service.price}
                </p>
              )}

              <div className="h-[1px] w-20 bg-gradient-to-r from-[#F000A8] to-[#91D8F5] mb-6" />

              {service.description && (
                <p className="text-base sm:text-lg text-[#29292E]/80 leading-relaxed mb-8">
                  {service.description}
                </p>
              )}

              <div className="bg-[#F5F5F7] border border-[#29292E]/8 rounded-xl p-5 mb-8 space-y-2.5 text-sm text-[#29292E]/80">
                <div className="flex items-center gap-2.5 font-medium text-[#29292E]">
                  <MapPin className="w-4 h-4 text-[#F000A8] shrink-0" />
                  <span>{data.settings.location}</span>
                </div>
                <p className="text-xs text-[#29292E]/65 pl-6">
                  Appointments are scheduled directly with our studio team via WhatsApp or telephone to match your preferred date and look.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-7 py-4 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-[#29292E] transition-colors rounded-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Book Now on WhatsApp</span>
                </a>

                <a
                  href={telHref}
                  className="inline-flex items-center gap-2 px-6 py-4 text-xs font-semibold tracking-[0.1em] uppercase text-[#29292E] bg-[#F5F5F7] hover:bg-[#91D8F5]/30 transition-colors rounded-md"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call {data.settings.telephone}</span>
                </a>
              </div>

              <div className="mt-8 pt-6 border-t border-[#29292E]/10">
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#29292E]/70 hover:text-[#F000A8] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to All Services</span>
                </Link>
              </div>
            </div>
          </div>

          {related.length > 0 && (
            <div className="mt-20 pt-12 border-t border-[#29292E]/10">
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29292E] mb-8">
                More in {category?.name || 'This Category'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {related.map((item) => (
                  <article
                    key={item.id}
                    className="group border border-[#29292E]/10 rounded-xl overflow-hidden bg-white flex flex-col justify-between"
                  >
                    <div>
                      <Link
                        to={`/services/${item.slug}`}
                        className="block aspect-[4/3] overflow-hidden bg-[#F5F5F7]"
                      >
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </Link>
                      <div className="p-5">
                        <h3 className="font-editorial text-2xl font-semibold text-[#29292E] group-hover:text-[#F000A8] transition-colors">
                          <Link to={`/services/${item.slug}`}>{item.name}</Link>
                        </h3>
                        <p className="mt-2 text-sm text-[#29292E]/70 line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <div className="px-5 py-3.5 border-t border-[#29292E]/8 flex items-center justify-between text-xs font-semibold">
                      <a
                        href={buildServiceWhatsAppUrl(data.settings, item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#F000A8] hover:text-[#29292E]"
                      >
                        Book Now
                      </a>
                      <Link
                        to={`/services/${item.slug}`}
                        className="inline-flex items-center gap-1 text-[#29292E]/75 hover:text-[#29292E]"
                      >
                        <span>View</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section className="bg-[#19191E] text-white py-24 lg:py-32">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
        <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#91D8F5] mb-4">
          404 · Page Not Found
        </p>
        <h1
          className="font-editorial font-medium text-white leading-tight mb-5"
          style={{ fontSize: 'clamp(2.5rem, 5vw, 4.25rem)' }}
        >
          This Page Could Not Be Found.
        </h1>
        <p className="text-base text-white/75 max-w-lg mx-auto leading-relaxed mb-10">
          The page you requested may have moved or is no longer available. Explore our beauty services or return to the Laidby Richy Studio homepage.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase text-white bg-[#F000A8] hover:bg-white hover:text-[#19191E] transition-colors rounded-md"
          >
            <span>Return Home</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase text-white border border-white/25 hover:border-[#91D8F5] hover:text-[#91D8F5] transition-colors rounded-md"
          >
            <span>Explore Services</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

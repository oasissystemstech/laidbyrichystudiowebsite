import React from 'react';
import { Link } from 'react-router-dom';

interface PageBannerProps {
  eyebrow: string;
  title: string;
  description?: string;
}

export function PageBanner({ eyebrow, title, description }: PageBannerProps) {
  return (
    <div className="bg-[#19191E] text-white border-b border-white/10 py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="text-xs text-white/55 mb-4 flex items-center gap-2">
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#91D8F5]">{eyebrow}</span>
        </nav>

        <h1
          className="font-editorial font-medium text-white leading-[1.06] tracking-tight mb-4"
          style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
        >
          {title}
        </h1>

        <div className="flex items-center gap-3 mb-4" aria-hidden="true">
          <span className="h-[1px] w-16 bg-gradient-to-r from-[#F000A8] to-[#91D8F5]" />
          <span className="w-1.5 h-1.5 rotate-45 bg-[#F000A8]" />
        </div>

        {description && (
          <p className="text-sm sm:text-base text-white/75 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

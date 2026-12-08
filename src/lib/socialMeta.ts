import type { HeroSlide, PageSection, PublicSitePayload, ServiceItem, SiteSettings } from '../types/cms';

export const DEFAULT_LIVE_HERO_SHARE_IMAGE =
  'https://qyqsaltqrpdckhewipjp.supabase.co/storage/v1/object/public/studio-media/website/1796723428761-c19abf40.jpg';

export const LEGACY_DEFAULT_OG_IMAGES = new Set<string>([
  '',
  '/src/assets/images/hero_dark_luxury_1_1796644910694.jpg',
  '/src/assets/images/hero_dark_luxury_2_1796644911497.jpg',
  '/src/assets/images/hero_beauty_editorial_1796643973194.jpg',
]);

export interface ResolvedSocialMeta {
  title: string;
  description: string;
  siteName: string;
  imageUrl: string;
  imageAlt: string;
  canonicalUrl: string;
  type: 'website';
  selectedSlide: HeroSlide | null;
}

export function isLegacyDefaultOgImage(url?: string): boolean {
  return LEGACY_DEFAULT_OG_IMAGES.has((url || '').trim());
}

export function resolveAbsoluteAssetUrl(rawUrl?: string, origin?: string): string {
  const clean = (rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  if (!origin) return clean;
  const base = origin.replace(/\/+$/, '');
  const path = clean.startsWith('/') ? clean : `/${clean}`;
  return `${base}${path}`;
}

export function pickPrimaryHeroSlide(
  heroSlides: HeroSlide[] = [],
  preferredUrl?: string
): HeroSlide | null {
  const cleanPref = (preferredUrl || '').trim();
  if (cleanPref) {
    const matched = heroSlides.find((s) => (s.imageUrl || '').trim() === cleanPref);
    if (matched) return matched;
  }

  return (
    heroSlides.find((s) => s.isEnabled && s.isPublished && s.isDefault && Boolean(s.imageUrl?.trim())) ||
    heroSlides.find((s) => s.isEnabled && s.isPublished && Boolean(s.imageUrl?.trim())) ||
    heroSlides.find((s) => Boolean(s.imageUrl?.trim())) ||
    heroSlides[0] ||
    null
  );
}

function clampDescription(raw: string, maxLen = 165): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`;
}

export function resolveSocialShareMetadata(input: {
  settings: SiteSettings;
  heroSlides?: HeroSlide[];
  pages?: PageSection[];
  services?: ServiceItem[];
  origin?: string;
  pathname?: string;
}): ResolvedSocialMeta {
  const { settings, heroSlides = [], pages = [], services = [], origin = '', pathname = '/' } = input;
  const cleanPath = pathname.split('?')[0] || '/';
  const businessName = settings.businessName?.trim() || 'Laidby Richy Studio';

  const customOg = (settings.ogImageUrl || '').trim();
  const hasExplicitCustomOg = Boolean(customOg) && !isLegacyDefaultOgImage(customOg);

  const primarySlide = pickPrimaryHeroSlide(heroSlides, hasExplicitCustomOg ? customOg : undefined);
  const homePage = pages.find((p) => p.slug === 'home');

  let chosenRawImage = '';
  if (hasExplicitCustomOg) {
    chosenRawImage = customOg;
  } else if (primarySlide?.imageUrl?.trim()) {
    chosenRawImage = primarySlide.imageUrl.trim();
  } else if (homePage?.imageUrl?.trim()) {
    chosenRawImage = homePage.imageUrl.trim();
  } else if (customOg) {
    chosenRawImage = customOg;
  } else if (settings.mainLogoUrl?.trim()) {
    chosenRawImage = settings.mainLogoUrl.trim();
  } else {
    chosenRawImage = DEFAULT_LIVE_HERO_SHARE_IMAGE;
  }

  let title = settings.siteTitle?.trim() || `${businessName} | Beauty Salon & Training School`;
  let description =
    settings.metaDescription?.trim() ||
    settings.description?.trim() ||
    'Where beauty meets artistry at Laidby Richy Studio in Weija Tetegu, Greater Accra.';
  let imageAlt = primarySlide?.headline?.trim()
    ? `${primarySlide.headline.trim()} — ${businessName}`
    : `${businessName} — Beauty Salon & Training School`;

  if (cleanPath === '/' || cleanPath === '') {
    if (primarySlide?.headline?.trim()) {
      const candidateTitle = `${businessName} — ${primarySlide.headline.trim()}`;
      title =
        candidateTitle.length <= 82
          ? candidateTitle
          : settings.siteTitle?.trim() || candidateTitle;
    }
    if (primarySlide?.supportingText?.trim()) {
      description = clampDescription(primarySlide.supportingText, 165);
    } else if (homePage?.subheading?.trim()) {
      description = clampDescription(homePage.subheading, 165);
    }
  } else if (cleanPath.startsWith('/services/')) {
    const slugPart = cleanPath.slice('/services/'.length).replace(/\/+$/, '');
    const svc = services.find((s) => s.slug === slugPart);
    if (svc) {
      title = `${svc.name} | ${businessName}`;
      description = clampDescription(svc.description || description, 165);
      if (svc.imageUrl?.trim()) {
        chosenRawImage = svc.imageUrl.trim();
        imageAlt = `${svc.name} — ${businessName}`;
      }
    }
  } else {
    const slug = cleanPath.replace(/^\/+|\/+$/g, '').split('/')[0] || 'home';
    const matchedPage = pages.find((p) => p.slug === slug);
    if (matchedPage) {
      title = matchedPage.seoTitle?.trim() || `${matchedPage.title} | ${businessName}`;
      description = clampDescription(
        matchedPage.seoDescription?.trim() ||
          matchedPage.subheading?.trim() ||
          matchedPage.heading?.trim() ||
          description,
        165
      );
      if (matchedPage.imageUrl?.trim() && !isLegacyDefaultOgImage(matchedPage.imageUrl)) {
        chosenRawImage = matchedPage.imageUrl.trim();
        imageAlt = `${matchedPage.heading || matchedPage.title} — ${businessName}`;
      }
    }
  }

  const absoluteImageUrl = resolveAbsoluteAssetUrl(chosenRawImage, origin) || DEFAULT_LIVE_HERO_SHARE_IMAGE;
  const canonicalUrl = origin
    ? `${origin.replace(/\/+$/, '')}${cleanPath === '/' ? '/' : cleanPath}`
    : cleanPath || '/';

  return {
    title,
    description: clampDescription(description, 165),
    siteName: businessName,
    imageUrl: absoluteImageUrl,
    imageAlt,
    canonicalUrl,
    type: 'website',
    selectedSlide: primarySlide,
  };
}

export function resolveShareMetaFromPayload(
  payload: PublicSitePayload,
  origin?: string,
  pathname?: string
): ResolvedSocialMeta {
  return resolveSocialShareMetadata({
    settings: payload.settings,
    heroSlides: payload.heroSlides,
    pages: payload.pages,
    services: payload.services,
    origin,
    pathname,
  });
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectSocialMetaIntoHtml(html: string, meta: ResolvedSocialMeta): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeSite = escapeHtmlAttr(meta.siteName);
  const safeImg = escapeHtmlAttr(meta.imageUrl);
  const safeAlt = escapeHtmlAttr(meta.imageAlt);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);

  const headTags = [
    `<title>${safeTitle}</title>`,
    `<meta name="description" content="${safeDesc}" />`,
    `<link rel="canonical" href="${safeUrl}" />`,
    `<meta property="og:type" content="${meta.type}" />`,
    `<meta property="og:site_name" content="${safeSite}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:image" content="${safeImg}" />`,
    `<meta property="og:image:secure_url" content="${safeImg}" />`,
    `<meta property="og:image:alt" content="${safeAlt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImg}" />`,
    `<meta name="twitter:image:alt" content="${safeAlt}" />`,
  ].join('\n    ');

  // Strip existing social/title/description/canonical tags so we avoid duplicates
  let cleaned = html
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+(?:name|property)=["'](?:description|og:[^"']+|twitter:[^"']+)["'][^>]*>\s*/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, '');

  // Also ensure JSON-LD has the resolved hero share image & URL
  cleaned = cleaned.replace(
    /(<script\s+type=["']application\/ld\+json["']>)([\s\S]*?)(<\/script>)/i,
    (_full, openTag: string, jsonText: string, closeTag: string) => {
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        parsed.image = meta.imageUrl;
        parsed.url = meta.canonicalUrl;
        parsed.description = meta.description;
        return `${openTag}\n      ${JSON.stringify(parsed, null, 2).replace(/\n/g, '\n      ')}\n    ${closeTag}`;
      } catch {
        return `${openTag}${jsonText}${closeTag}`;
      }
    }
  );

  return cleaned.replace(/<\/head>/i, `    ${headTags}\n  </head>`);
}

import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { db, logActivity, seedInitialContent, slugify } from './server/db.ts';
import {
  ALLOWED_BUCKETS,
  UPLOADS_DIR,
  deleteMediaAsset,
  ensureUploadBuckets,
  saveMediaBuffer,
} from './server/storage.ts';
import {
  fetchPublicSiteFromSupabase,
  getSupabaseHost,
  hasSupabaseServiceRole,
  isSupabaseConfigured,
} from './server/supabase.ts';
import {
  injectSocialMetaIntoHtml,
  isLegacyDefaultOgImage,
  resolveShareMetaFromPayload,
} from './src/lib/socialMeta.ts';
import {
  hashPassword,
  isSafeHttpUrl,
  parseTikTokUrl,
  requireAuth,
  requireSuperAdmin,
  signAuthToken,
  verifyPassword,
} from './server/auth.ts';
import type { AuthedRequest } from './server/auth.ts';
import type {
  AdminRole,
  BusinessDayHours,
  CeoProfile,
  GalleryImage,
  HeroSlide,
  HeroSlideDraft,
  MediaBucket,
  NavLinkItem,
  PageDraftContent,
  PageExtras,
  PageSection,
  PublicSitePayload,
  ServiceCategory,
  ServiceItem,
  SiteSettings,
  TikTokVideo,
  TrainingProgram,
  TrendingStyle,
} from './src/types/cms.ts';

seedInitialContent();
ensureUploadBuckets();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '15mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  try {
    if (!raw) return fallback;
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

async function fetchTikTokOembedMeta(
  normalizedUrl: string,
  parsedVideoId: string
): Promise<{ title: string; authorName: string; thumbnailUrl: string; videoId: string } | null> {
  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(normalizedUrl)}`;
    const upstream = await fetch(oembedUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!upstream.ok) return null;
    const data = (await upstream.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
      html?: string;
    };
    const htmlMatch = data.html ? data.html.match(/data-video-id="(\d{8,25})"/) : null;
    const resolvedVideoId = parsedVideoId || htmlMatch?.[1] || '';
    const thumb = data.thumbnail_url && isSafeHttpUrl(data.thumbnail_url) ? data.thumbnail_url : '';
    return {
      title: data.title || '',
      authorName: data.author_name || '',
      thumbnailUrl: thumb,
      videoId: resolvedVideoId,
    };
  } catch {
    return null;
  }
}

const DEFAULT_BUSINESS_HOURS: BusinessDayHours[] = [
  { day: 'Monday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Tuesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Wednesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Thursday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Friday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Saturday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
  { day: 'Sunday', isClosed: false, openTime: '1:00 PM', closeTime: '8:00 PM' },
];

function mapSettingsRow(row: Record<string, unknown>): SiteSettings {
  const defaultNav: NavLinkItem[] = [
    { label: 'Home', to: '/', slug: 'home', isEnabled: true },
    { label: 'About', to: '/about', slug: 'about', isEnabled: true },
    { label: 'Services', to: '/services', slug: 'services', isEnabled: true },
    { label: 'Training', to: '/training', slug: 'training', isEnabled: true },
    { label: 'Gallery', to: '/gallery', slug: 'gallery', isEnabled: true },
    { label: 'Videos', to: '/videos', slug: 'videos', isEnabled: true },
    { label: 'Contact', to: '/contact', slug: 'contact', isEnabled: true },
  ];
  const parsedNav = safeJsonParse<NavLinkItem[]>(row.nav_links_json, defaultNav);
  const parsedHours = safeJsonParse<BusinessDayHours[]>(row.business_hours_json, DEFAULT_BUSINESS_HOURS);
  return {
    id: Number(row.id),
    businessName: String(row.business_name),
    description: String(row.description),
    telephone: String(row.telephone),
    whatsapp: String(row.whatsapp),
    whatsappDefaultMsg: String(
      row.whatsapp_default_msg ||
        'Hello Laidby Richy Studio, I would like to make an enquiry about your services.'
    ),
    whatsappAppointmentMsg: String(row.whatsapp_appointment_msg),
    whatsappTrainingMsg: String(row.whatsapp_training_msg),
    whatsappServiceTemplate: String(
      row.whatsapp_service_template ||
        'Hello Laidby Richy Studio, I am interested in booking your {service} service. Kindly share your availability and booking information.'
    ),
    whatsappStyleTemplate: String(
      row.whatsapp_style_template ||
        'Hello Laidby Richy Studio, I saw the {style} in your Trending Styles section and would love to enquire about getting this look.'
    ),
    location: String(row.location),
    email: String(row.email || ''),
    instagramUrl: String(row.instagram_url),
    tiktokUrl: String(row.tiktok_url),
    snapchatUsername: String(row.snapchat_username),
    additionalSocials: safeJsonParse(row.additional_socials_json, []),
    navLinks: Array.isArray(parsedNav) && parsedNav.length > 0 ? parsedNav : defaultNav,
    globalCtaLabel: String(row.global_cta_label || 'Book Appointment'),
    globalCtaLink: String(row.global_cta_link || 'whatsapp-appointment'),
    mainLogoUrl: String(row.main_logo_url),
    altLogoUrl: String(row.alt_logo_url || ''),
    faviconUrl: String(row.favicon_url),
    brandColors: safeJsonParse(row.brand_colors_json, {
      hotPink: '#F000A8',
      lightBlue: '#91D8F5',
      charcoal: '#29292E',
      white: '#FFFFFF',
      softGrey: '#F5F5F7',
    }),
    siteTitle: String(row.site_title),
    metaDescription: String(row.meta_description),
    seoKeywords: String(row.seo_keywords),
    ogImageUrl: String(row.og_image_url),
    footerDescription: String(row.footer_description),
    copyrightText: String(row.copyright_text),
    mapUrl: String(row.map_url || ''),
    mapEmbedUrl: String(row.map_embed_url || ''),
    businessHours:
      Array.isArray(parsedHours) && parsedHours.length > 0 ? parsedHours : DEFAULT_BUSINESS_HOURS,
    updatedAt: String(row.updated_at),
  };
}

function mapHeroSlideRow(row: Record<string, unknown>): HeroSlide {
  const draftRaw = row.draft_json ? (JSON.parse(String(row.draft_json)) as HeroSlideDraft) : null;
  return {
    id: Number(row.id),
    eyebrow: String(row.eyebrow || ''),
    headline: String(row.headline),
    supportingText: String(row.supporting_text || ''),
    imageUrl: String(row.image_url || ''),
    ctaPrimaryLabel: String(row.cta_primary_label || ''),
    ctaPrimaryLink: String(row.cta_primary_link || ''),
    ctaSecondaryLabel: String(row.cta_secondary_label || ''),
    ctaSecondaryLink: String(row.cta_secondary_link || ''),
    isDefault: Number(row.is_default) === 1,
    isEnabled: Number(row.is_enabled) === 1,
    isPublished: Number(row.is_published) === 1,
    displayOrder: Number(row.display_order),
    hasUnpublishedDraft: Boolean(draftRaw),
    draftContent: draftRaw,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapPageRow(row: Record<string, unknown>): PageSection {
  const draftRaw = row.draft_json ? (JSON.parse(String(row.draft_json)) as PageDraftContent) : null;
  const extras = safeJsonParse<PageExtras>(row.extras_json, {});
  return {
    id: Number(row.id),
    slug: String(row.slug) as PageSection['slug'],
    title: String(row.title),
    heading: String(row.heading),
    subheading: String(row.subheading || ''),
    body: String(row.body || ''),
    ctaPrimaryLabel: String(row.cta_primary_label || ''),
    ctaPrimaryLink: String(row.cta_primary_link || ''),
    ctaSecondaryLabel: String(row.cta_secondary_label || ''),
    ctaSecondaryLink: String(row.cta_secondary_link || ''),
    imageUrl: String(row.image_url || ''),
    seoTitle: String(row.seo_title || ''),
    seoDescription: String(row.seo_description || ''),
    isEnabled: Number(row.is_enabled) === 1,
    status: String(row.status) as PageSection['status'],
    displayOrder: Number(row.display_order),
    hasUnpublishedDraft: Boolean(draftRaw),
    draftContent: draftRaw,
    extras,
    updatedAt: String(row.updated_at),
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

function mapCategoryRow(row: Record<string, unknown>): ServiceCategory {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ''),
    displayOrder: Number(row.display_order),
    isEnabled: Number(row.is_enabled) === 1,
    createdAt: String(row.created_at),
  };
}

function mapServiceRow(row: Record<string, unknown>): ServiceItem {
  return {
    id: Number(row.id),
    categoryId: Number(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    slug: String(row.slug || slugify(String(row.name))),
    name: String(row.name),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    price: String(row.price || ''),
    showPrice: Number(row.show_price) === 1,
    whatsappMessage: String(row.whatsapp_message || ''),
    showOnHome: row.show_on_home === undefined ? true : Number(row.show_on_home) === 1,
    homeOrder: Number(row.home_order || 0),
    isFeatured: Number(row.is_featured) === 1,
    isEnabled: Number(row.is_enabled) === 1,
    isPublished: Number(row.is_published) === 1,
    displayOrder: Number(row.display_order),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTrendingRow(row: Record<string, unknown>): TrendingStyle {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ''),
    category: String(row.category),
    imageUrl: String(row.image_url || ''),
    linkUrl: String(row.link_url || ''),
    isFeatured: Number(row.is_featured) === 1,
    isPublished: Number(row.is_published) === 1,
    displayOrder: Number(row.display_order),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapCeoRow(row: Record<string, unknown>): CeoProfile {
  return {
    id: Number(row.id),
    sectionHeading: String(row.section_heading),
    fullName: String(row.full_name || ''),
    title: String(row.title || 'Founder & CEO'),
    introCopy: String(row.intro_copy || ''),
    bio: String(row.bio || ''),
    statement: String(row.statement || ''),
    showStatement: row.show_statement === undefined ? true : Number(row.show_statement) === 1,
    imageUrl: String(row.image_url || ''),
    isEnabled: Number(row.is_enabled) === 1,
    isPublished: Number(row.is_published) === 1,
    displayOrder: Number(row.display_order),
    updatedAt: String(row.updated_at),
  };
}

function mapGalleryRow(row: Record<string, unknown>): GalleryImage {
  const mediaType = String(row.media_type || 'image') === 'video' ? 'video' : 'image';
  const rawProvider = String(row.storage_provider || 'local');
  const storageProvider: GalleryImage['storageProvider'] =
    rawProvider === 'supabase' ? 'supabase' : rawProvider === 'external' ? 'external' : 'local';

  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    category: String(row.category),
    mediaType,
    imageUrl: String(row.image_url || ''),
    videoUrl: String(row.video_url || ''),
    storageProvider,
    storagePath: String(row.storage_path || ''),
    isFeatured: Number(row.is_featured) === 1,
    showOnHome: row.show_on_home === undefined ? true : Number(row.show_on_home) === 1,
    homeOrder: Number(row.home_order || 0),
    isPublished: Number(row.is_published) === 1,
    isPlaceholder: Number(row.is_placeholder) === 1,
    displayOrder: Number(row.display_order),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTrainingRow(row: Record<string, unknown>): TrainingProgram {
  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    isPublished: Number(row.is_published) === 1,
    displayOrder: Number(row.display_order),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTikTokRow(row: Record<string, unknown>): TikTokVideo {
  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    videoUrl: String(row.video_url),
    videoId: String(row.video_id || ''),
    thumbnailUrl: String(row.thumbnail_url || ''),
    isFeatured: Number(row.is_featured) === 1,
    isPublished: Number(row.is_published) === 1,
    displayOrder: Number(row.display_order),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// =========================================================================
// PUBLIC API ROUTES (strictly published & enabled records only)
// =========================================================================

function getLocalPublicSitePayload(): PublicSitePayload {
  const settingsRow = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>;
  const heroRows = db
    .prepare(
      `SELECT * FROM hero_slides
       WHERE is_enabled = 1 AND is_published = 1
       ORDER BY is_default DESC, display_order ASC, id ASC`
    )
    .all() as Record<string, unknown>[];

  const pagesRows = db
    .prepare(
      `SELECT * FROM pages
       WHERE is_enabled = 1 AND status = 'published'
       ORDER BY display_order ASC, id ASC`
    )
    .all() as Record<string, unknown>[];

  const categoriesRows = db
    .prepare(
      `SELECT * FROM service_categories
       WHERE is_enabled = 1
       ORDER BY display_order ASC, id ASC`
    )
    .all() as Record<string, unknown>[];

  const servicesRows = db
    .prepare(
      `SELECT s.*, c.name AS category_name
       FROM services s
       INNER JOIN service_categories c ON s.category_id = c.id
       WHERE c.is_enabled = 1 AND s.is_enabled = 1 AND s.is_published = 1
       ORDER BY s.display_order ASC, s.id ASC`
    )
    .all() as Record<string, unknown>[];

  const trendingRows = db
    .prepare(
      `SELECT * FROM trending_styles
       WHERE is_published = 1
       ORDER BY is_featured DESC, display_order ASC, id DESC`
    )
    .all() as Record<string, unknown>[];

  const ceoRow = db.prepare('SELECT * FROM ceo_profile WHERE id = 1').get() as Record<string, unknown> | undefined;
  const mappedCeo = ceoRow ? mapCeoRow(ceoRow) : null;
  // Publicly display CEO profile ONLY when enabled, published, and administrator supplied a name
  const publicCeo =
    mappedCeo &&
    mappedCeo.isEnabled &&
    mappedCeo.isPublished &&
    mappedCeo.fullName.trim().length > 0
      ? mappedCeo
      : null;

  const galleryRows = db
    .prepare(
      `SELECT * FROM gallery_images
       WHERE is_published = 1
       ORDER BY display_order ASC, id DESC`
    )
    .all() as Record<string, unknown>[];

  const trainingRows = db
    .prepare(
      `SELECT * FROM training_programs
       WHERE is_published = 1
       ORDER BY display_order ASC, id ASC`
    )
    .all() as Record<string, unknown>[];

  const videoRows = db
    .prepare(
      `SELECT * FROM tiktok_videos
       WHERE is_published = 1
       ORDER BY is_featured DESC, display_order ASC, id DESC`
    )
    .all() as Record<string, unknown>[];

  const publicServices = servicesRows.map((row) => {
    const mapped = mapServiceRow(row);
    if (!mapped.showPrice) {
      mapped.price = '';
    }
    return mapped;
  });

  const publicPages = pagesRows.map((row) => {
    const p = mapPageRow(row);
    p.draftContent = null;
    p.hasUnpublishedDraft = false;
    return p;
  });

  const publicSlides = heroRows.map((row) => {
    const s = mapHeroSlideRow(row);
    s.draftContent = null;
    s.hasUnpublishedDraft = false;
    return s;
  });

  return {
    settings: mapSettingsRow(settingsRow),
    heroSlides: publicSlides,
    pages: publicPages,
    categories: categoriesRows.map(mapCategoryRow),
    services: publicServices,
    trendingStyles: trendingRows.map(mapTrendingRow),
    ceoProfile: publicCeo,
    gallery: galleryRows.map(mapGalleryRow),
    trainingPrograms: trainingRows.map(mapTrainingRow),
    tiktokVideos: videoRows.map(mapTikTokRow),
  };
}

let cachedSupabaseSocialPayload: { payload: PublicSitePayload; fetchedAt: number } | null = null;

async function getSocialPayloadForHtml(): Promise<PublicSitePayload> {
  const localPayload = getLocalPublicSitePayload();
  const localHeroImg = localPayload.heroSlides?.[0]?.imageUrl || '';
  const localHasCustomMedia =
    !isLegacyDefaultOgImage(localPayload.settings.ogImageUrl) ||
    (Boolean(localHeroImg) && !isLegacyDefaultOgImage(localHeroImg));

  if (localHasCustomMedia || !isSupabaseConfigured()) {
    return localPayload;
  }

  const now = Date.now();
  if (cachedSupabaseSocialPayload && now - cachedSupabaseSocialPayload.fetchedAt < 20_000) {
    return cachedSupabaseSocialPayload.payload;
  }

  try {
    const supaPayload = await Promise.race([
      fetchPublicSiteFromSupabase(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    if (supaPayload && (supaPayload.heroSlides?.length > 0 || supaPayload.settings)) {
      cachedSupabaseSocialPayload = { payload: supaPayload, fetchedAt: now };
      return supaPayload;
    }
  } catch {
    // Fall back to local payload cleanly
  }

  return localPayload;
}

function resolveRequestOrigin(req: express.Request): string {
  const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim();
  const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  if (hostHeader) {
    return `${forwardedProto || 'https'}://${hostHeader}`;
  }
  return String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
}

function isSpaHtmlRoute(req: express.Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const p = req.path;
  if (
    p.startsWith('/api/') ||
    p.startsWith('/uploads/') ||
    p.startsWith('/assets/') ||
    p.startsWith('/src/') ||
    p.startsWith('/@') ||
    p.startsWith('/node_modules/')
  ) {
    return false;
  }
  if (/\.[a-z0-9]{1,8}$/i.test(p) && !p.endsWith('.html')) {
    return false;
  }
  return true;
}

app.get('/api/public/site', (_req, res) => {
  try {
    res.json(getLocalPublicSitePayload());
  } catch (err) {
    console.error('Failed to load public site:', err);
    res.status(500).json({ error: 'Unable to load website content' });
  }
});

// Safe TikTok oEmbed proxy (strictly allowlisted to tiktok.com)
app.get('/api/tiktok/oembed', async (req, res) => {
  const rawUrl = String(req.query.url || '');
  const parsed = parseTikTokUrl(rawUrl);
  if (!parsed.valid) {
    res.status(400).json({ error: 'Valid TikTok video URL required' });
    return;
  }

  const meta = await fetchTikTokOembedMeta(parsed.normalizedUrl, parsed.videoId);
  if (!meta) {
    res.status(502).json({ error: 'TikTok metadata unavailable for this URL', videoId: parsed.videoId });
    return;
  }
  res.json(meta);
});

// =========================================================================
// ADMIN AUTH ROUTES
// =========================================================================

function getAdminSetupKey(): string {
  const raw = String(process.env.ADMIN_SETUP_KEY || '').trim();
  if (!raw || raw === 'MY_ADMIN_SETUP_KEY') return '';
  return raw;
}

app.get('/api/admin/auth/status', (_req, res) => {
  const count = (db.prepare('SELECT COUNT(*) as c FROM admin_profiles').get() as { c: number }).c;
  res.json({
    needsSetup: count === 0,
    requiresSetupKey: Boolean(getAdminSetupKey()),
  });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const count = (db.prepare('SELECT COUNT(*) as c FROM admin_profiles').get() as { c: number }).c;
  if (count > 0) {
    res.status(403).json({ error: 'Administrator setup has already been completed' });
    return;
  }

  const configuredKey = getAdminSetupKey();
  const { email, fullName, password, setupKey } = req.body as {
    email?: string;
    fullName?: string;
    password?: string;
    setupKey?: string;
  };

  if (configuredKey) {
    const a = Buffer.from(String(setupKey || ''));
    const b = Buffer.from(configuredKey);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Invalid setup key' });
      return;
    }
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const rawPassword = String(password || '');

  if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > 160) {
    res.status(400).json({ error: 'Please provide a valid email address' });
    return;
  }
  if (cleanName.length < 2 || cleanName.length > 120) {
    res.status(400).json({ error: 'Please enter your full name' });
    return;
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters' });
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = hashPassword(rawPassword);

  const insert = db
    .prepare(
      `INSERT INTO admin_profiles (email, full_name, password_hash, role, is_active, last_login_at, created_at)
       VALUES (?, ?, ?, 'super_admin', 1, ?, ?)`
    )
    .run(cleanEmail, cleanName, passwordHash, now, now);

  const newId = Number(insert.lastInsertRowid);
  logActivity(newId, cleanEmail, 'setup', 'admin_profile', newId, 'Initialized Super Administrator account');

  const token = signAuthToken({ id: newId, email: cleanEmail, role: 'super_admin' });
  res.status(201).json({
    token,
    admin: {
      id: newId,
      email: cleanEmail,
      fullName: cleanName,
      role: 'super_admin',
      isActive: true,
      lastLoginAt: now,
      createdAt: now,
    },
  });
});

app.post('/api/admin/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!cleanEmail || !rawPassword) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM admin_profiles WHERE email = ?')
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(rawPassword, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  if (Number(row.is_active) !== 1) {
    res.status(403).json({ error: 'This administrator account has been disabled' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE admin_profiles SET last_login_at = ? WHERE id = ?').run(now, Number(row.id));
  logActivity(Number(row.id), cleanEmail, 'login', 'session', Number(row.id), 'Signed in to Admin CMS');

  const token = signAuthToken({
    id: Number(row.id),
    email: cleanEmail,
    role: String(row.role) as AdminRole,
  });

  res.json({
    token,
    admin: {
      id: Number(row.id),
      email: cleanEmail,
      fullName: String(row.full_name),
      role: String(row.role),
      isActive: true,
      lastLoginAt: now,
      createdAt: String(row.created_at),
    },
  });
});

app.post('/api/admin/auth/reset-with-key', (req, res) => {
  const configuredKey = process.env.ADMIN_SETUP_KEY || '';
  if (!configuredKey) {
    res.status(400).json({
      error:
        'Self-service password reset requires ADMIN_SETUP_KEY to be set in server secrets, or ask your Super Administrator to reset your password inside the Administrators tab.',
    });
    return;
  }

  const { email, setupKey, newPassword } = req.body as {
    email?: string;
    setupKey?: string;
    newPassword?: string;
  };

  const a = Buffer.from(String(setupKey || ''));
  const b = Buffer.from(configuredKey);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(403).json({ error: 'Invalid recovery key' });
    return;
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(newPassword || '');
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    res.status(400).json({ error: 'New password must be 8–128 characters' });
    return;
  }

  const row = db
    .prepare('SELECT id FROM admin_profiles WHERE email = ?')
    .get(cleanEmail) as { id: number } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Administrator account not found' });
    return;
  }

  db.prepare('UPDATE admin_profiles SET password_hash = ? WHERE id = ?').run(hashPassword(rawPassword), row.id);
  logActivity(row.id, cleanEmail, 'password_reset', 'admin_profile', row.id, 'Password reset via recovery key');
  res.json({ ok: true });
});

app.get('/api/admin/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const row = db
    .prepare('SELECT id, email, full_name, role, is_active, last_login_at, created_at FROM admin_profiles WHERE id = ?')
    .get(req.admin!.id) as Record<string, unknown>;
  res.json({
    id: Number(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    role: String(row.role),
    isActive: Number(row.is_active) === 1,
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
    createdAt: String(row.created_at),
  });
});

app.post('/api/admin/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  const row = db
    .prepare('SELECT password_hash FROM admin_profiles WHERE id = ?')
    .get(req.admin!.id) as { password_hash: string };

  if (!verifyPassword(String(currentPassword || ''), row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect' });
    return;
  }
  const cleanNew = String(newPassword || '');
  if (cleanNew.length < 8 || cleanNew.length > 128) {
    res.status(400).json({ error: 'New password must be 8–128 characters' });
    return;
  }
  db.prepare('UPDATE admin_profiles SET password_hash = ? WHERE id = ?').run(
    hashPassword(cleanNew),
    req.admin!.id
  );
  logActivity(req.admin!.id, req.admin!.email, 'change_password', 'admin_profile', req.admin!.id, 'Updated own password');
  res.json({ ok: true });
});

// =========================================================================
// ADMIN DASHBOARD OVERVIEW & LIVE PREVIEW
// =========================================================================

app.get('/api/admin/overview', requireAuth, (_req, res) => {
  const publishedPages = (db.prepare("SELECT COUNT(*) as c FROM pages WHERE status = 'published' AND is_enabled = 1").get() as { c: number }).c;
  const totalPages = (db.prepare('SELECT COUNT(*) as c FROM pages').get() as { c: number }).c;
  const publishedServices = (db.prepare('SELECT COUNT(*) as c FROM services WHERE is_published = 1 AND is_enabled = 1').get() as { c: number }).c;
  const totalServices = (db.prepare('SELECT COUNT(*) as c FROM services').get() as { c: number }).c;
  const publishedHeroSlides = (db.prepare('SELECT COUNT(*) as c FROM hero_slides WHERE is_published = 1 AND is_enabled = 1').get() as { c: number }).c;
  const totalHeroSlides = (db.prepare('SELECT COUNT(*) as c FROM hero_slides').get() as { c: number }).c;
  const publishedTrending = (db.prepare('SELECT COUNT(*) as c FROM trending_styles WHERE is_published = 1').get() as { c: number }).c;
  const totalTrending = (db.prepare('SELECT COUNT(*) as c FROM trending_styles').get() as { c: number }).c;
  const publishedGallery = (db.prepare('SELECT COUNT(*) as c FROM gallery_images WHERE is_published = 1').get() as { c: number }).c;
  const totalGallery = (db.prepare('SELECT COUNT(*) as c FROM gallery_images').get() as { c: number }).c;
  const publishedVideos = (db.prepare('SELECT COUNT(*) as c FROM tiktok_videos WHERE is_published = 1').get() as { c: number }).c;
  const totalVideos = (db.prepare('SELECT COUNT(*) as c FROM tiktok_videos').get() as { c: number }).c;
  const totalMedia = (db.prepare('SELECT COUNT(*) as c FROM media_library').get() as { c: number }).c;
  const publishedTraining = (db.prepare('SELECT COUNT(*) as c FROM training_programs WHERE is_published = 1').get() as { c: number }).c;
  const logsRows = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12').all() as Record<string, unknown>[];

  res.json({
    publishedPages,
    totalPages,
    publishedServices,
    totalServices,
    publishedHeroSlides,
    totalHeroSlides,
    publishedTrending,
    totalTrending,
    publishedGallery,
    totalGallery,
    publishedVideos,
    totalVideos,
    totalMedia,
    publishedTraining,
    recentLogs: logsRows.map((l) => ({
      id: Number(l.id),
      adminId: l.admin_id ? Number(l.admin_id) : null,
      adminEmail: String(l.admin_email),
      action: String(l.action),
      entityType: String(l.entity_type),
      entityId: String(l.entity_id || ''),
      details: String(l.details || ''),
      createdAt: String(l.created_at),
    })),
  });
});

app.get('/api/admin/preview', requireAuth, (_req, res) => {
  const settingsRow = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>;
  const heroRows = db
    .prepare('SELECT * FROM hero_slides WHERE is_enabled = 1 ORDER BY is_default DESC, display_order ASC, id ASC')
    .all() as Record<string, unknown>[];
  const pagesRows = db.prepare('SELECT * FROM pages ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  const categoriesRows = db.prepare('SELECT * FROM service_categories ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  const servicesRows = db
    .prepare(
      `SELECT s.*, c.name AS category_name
       FROM services s
       INNER JOIN service_categories c ON s.category_id = c.id
       ORDER BY s.display_order ASC, s.id ASC`
    )
    .all() as Record<string, unknown>[];
  const trendingRows = db.prepare('SELECT * FROM trending_styles ORDER BY is_featured DESC, display_order ASC, id DESC').all() as Record<string, unknown>[];
  const ceoRow = db.prepare('SELECT * FROM ceo_profile WHERE id = 1').get() as Record<string, unknown> | undefined;
  const galleryRows = db.prepare('SELECT * FROM gallery_images ORDER BY is_featured DESC, display_order ASC, id DESC').all() as Record<string, unknown>[];
  const trainingRows = db.prepare('SELECT * FROM training_programs ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  const videoRows = db.prepare('SELECT * FROM tiktok_videos ORDER BY is_featured DESC, display_order ASC, id DESC').all() as Record<string, unknown>[];

  const previewPages = pagesRows.map((row) => {
    const p = mapPageRow(row);
    if (p.draftContent) {
      return { ...p, ...p.draftContent };
    }
    return p;
  });

  const previewSlides = heroRows.map((row) => {
    const s = mapHeroSlideRow(row);
    if (s.draftContent) {
      return { ...s, ...s.draftContent };
    }
    return s;
  });

  const previewCeo = ceoRow ? mapCeoRow(ceoRow) : null;

  res.json({
    isPreview: true,
    settings: mapSettingsRow(settingsRow),
    heroSlides: previewSlides,
    pages: previewPages,
    categories: categoriesRows.map(mapCategoryRow),
    services: servicesRows.map(mapServiceRow),
    trendingStyles: trendingRows.map(mapTrendingRow),
    ceoProfile: previewCeo && previewCeo.isEnabled ? previewCeo : null,
    gallery: galleryRows.map(mapGalleryRow),
    trainingPrograms: trainingRows.map(mapTrainingRow),
    tiktokVideos: videoRows.map(mapTikTokRow),
  });
});

// =========================================================================
// HERO SLIDES MANAGEMENT ROUTES
// =========================================================================

app.get('/api/admin/hero-slides', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM hero_slides ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  res.json(rows.map(mapHeroSlideRow));
});

app.post('/api/admin/hero-slides', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<HeroSlide>;
  const headline = String(body.headline || '').trim();
  if (!headline) {
    res.status(400).json({ error: 'Hero headline is required' });
    return;
  }
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid hero image URL' });
    return;
  }

  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM hero_slides').get() as { m: number }).m;
  const now = new Date().toISOString();

  if (body.isDefault) {
    db.prepare('UPDATE hero_slides SET is_default = 0').run();
  }

  const insert = db
    .prepare(
      `INSERT INTO hero_slides (
        eyebrow, headline, supporting_text, image_url,
        cta_primary_label, cta_primary_link, cta_secondary_label, cta_secondary_link,
        is_default, is_enabled, is_published, display_order, draft_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
    )
    .run(
      String(body.eyebrow || ''),
      headline,
      String(body.supportingText || ''),
      String(body.imageUrl || ''),
      String(body.ctaPrimaryLabel || 'BOOK AN APPOINTMENT'),
      String(body.ctaPrimaryLink || 'whatsapp-appointment'),
      String(body.ctaSecondaryLabel || 'EXPLORE OUR SERVICES'),
      String(body.ctaSecondaryLink || '/services'),
      body.isDefault ? 1 : 0,
      body.isEnabled === false ? 0 : 1,
      body.isPublished ? 1 : 0,
      maxOrder + 1,
      now,
      now
    );

  logActivity(req.admin!.id, req.admin!.email, 'create', 'hero_slide', insert.lastInsertRowid, `Added hero slide "${headline}"`);
  const row = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapHeroSlideRow(row));
});

app.put('/api/admin/hero-slides/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Hero slide not found' });
    return;
  }
  const existing = mapHeroSlideRow(existingRow);
  const body = req.body as Partial<HeroSlide> & {
    mode?: 'draft' | 'publish' | 'unpublish' | 'discard-draft';
  };

  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid hero image URL' });
    return;
  }

  const nextContent: HeroSlideDraft = {
    eyebrow: body.eyebrow ?? existing.eyebrow,
    headline: body.headline ?? existing.headline,
    supportingText: body.supportingText ?? existing.supportingText,
    imageUrl: body.imageUrl ?? existing.imageUrl,
    ctaPrimaryLabel: body.ctaPrimaryLabel ?? existing.ctaPrimaryLabel,
    ctaPrimaryLink: body.ctaPrimaryLink ?? existing.ctaPrimaryLink,
    ctaSecondaryLabel: body.ctaSecondaryLabel ?? existing.ctaSecondaryLabel,
    ctaSecondaryLink: body.ctaSecondaryLink ?? existing.ctaSecondaryLink,
  };

  const nextDefault = typeof body.isDefault === 'boolean' ? (body.isDefault ? 1 : 0) : existing.isDefault ? 1 : 0;
  const nextEnabled = typeof body.isEnabled === 'boolean' ? (body.isEnabled ? 1 : 0) : existing.isEnabled ? 1 : 0;
  const now = new Date().toISOString();

  if (nextDefault === 1) {
    db.prepare('UPDATE hero_slides SET is_default = 0 WHERE id != ?').run(id);
  }

  if (body.mode === 'draft') {
    db.prepare(
      `UPDATE hero_slides SET draft_json = ?, is_default = ?, is_enabled = ?, updated_at = ? WHERE id = ?`
    ).run(JSON.stringify(nextContent), nextDefault, nextEnabled, now, id);
    logActivity(req.admin!.id, req.admin!.email, 'save_draft', 'hero_slide', id, `Saved draft for hero slide #${id}`);
  } else if (body.mode === 'unpublish') {
    db.prepare(
      `UPDATE hero_slides SET is_published = 0, is_default = ?, is_enabled = ?, updated_at = ? WHERE id = ?`
    ).run(nextDefault, nextEnabled, now, id);
    logActivity(req.admin!.id, req.admin!.email, 'unpublish', 'hero_slide', id, `Unpublished hero slide #${id}`);
  } else if (body.mode === 'discard-draft') {
    db.prepare(`UPDATE hero_slides SET draft_json = NULL, updated_at = ? WHERE id = ?`).run(now, id);
    logActivity(req.admin!.id, req.admin!.email, 'discard_draft', 'hero_slide', id, `Discarded draft for hero slide #${id}`);
  } else {
    const nextPublished =
      body.mode === 'publish'
        ? 1
        : typeof body.isPublished === 'boolean'
        ? body.isPublished
          ? 1
          : 0
        : existing.isPublished
        ? 1
        : 0;
    db.prepare(
      `UPDATE hero_slides SET
        eyebrow = ?, headline = ?, supporting_text = ?, image_url = ?,
        cta_primary_label = ?, cta_primary_link = ?, cta_secondary_label = ?, cta_secondary_link = ?,
        is_default = ?, is_enabled = ?, is_published = ?, draft_json = NULL, updated_at = ?
       WHERE id = ?`
    ).run(
      nextContent.eyebrow,
      nextContent.headline,
      nextContent.supportingText,
      nextContent.imageUrl,
      nextContent.ctaPrimaryLabel,
      nextContent.ctaPrimaryLink,
      nextContent.ctaSecondaryLabel,
      nextContent.ctaSecondaryLink,
      nextDefault,
      nextEnabled,
      nextPublished,
      now,
      id
    );
    logActivity(req.admin!.id, req.admin!.email, 'update', 'hero_slide', id, `Updated hero slide "${nextContent.headline}"`);
  }

  const row = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapHeroSlideRow(row));
});

app.delete('/api/admin/hero-slides/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const count = (db.prepare('SELECT COUNT(*) as c FROM hero_slides').get() as { c: number }).c;
  if (count <= 1) {
    res.status(400).json({ error: 'Keep at least one hero slide in the database' });
    return;
  }
  db.prepare('DELETE FROM hero_slides WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'hero_slide', id, `Deleted hero slide #${id}`);
  res.json({ ok: true });
});

app.post('/api/admin/hero-slides/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE hero_slides SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'hero_slide', 'batch', 'Reordered hero slides');
  res.json({ ok: true });
});

// =========================================================================
// TRENDING STYLES ROUTES
// =========================================================================

app.get('/api/admin/trending-styles', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM trending_styles ORDER BY display_order ASC, id DESC').all() as Record<string, unknown>[];
  res.json(rows.map(mapTrendingRow));
});

app.post('/api/admin/trending-styles', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<TrendingStyle>;
  const name = String(body.name || '').trim();
  const category = String(body.category || 'Trending Hairstyles').trim();
  const imageUrl = String(body.imageUrl || '').trim();

  if (!name || !imageUrl || !isSafeHttpUrl(imageUrl)) {
    res.status(400).json({ error: 'Style name and valid image URL are required' });
    return;
  }
  if (body.linkUrl && !isSafeHttpUrl(body.linkUrl)) {
    res.status(400).json({ error: 'Invalid relevant link URL' });
    return;
  }
  const baseSlug = slugify(name);
  const existingSlug = db.prepare('SELECT id FROM trending_styles WHERE slug = ?').get(baseSlug);
  const finalSlug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM trending_styles').get() as { m: number }).m;
  const now = new Date().toISOString();

  const insert = db
    .prepare(
      `INSERT INTO trending_styles (
        name, slug, description, category, image_url, link_url,
        is_featured, is_published, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name,
      finalSlug,
      String(body.description || ''),
      category,
      imageUrl,
      String(body.linkUrl || ''),
      body.isFeatured ? 1 : 0,
      body.isPublished === false ? 0 : 1,
      maxOrder + 1,
      now,
      now
    );

  logActivity(req.admin!.id, req.admin!.email, 'create', 'trending_style', insert.lastInsertRowid, `Added trending style "${name}"`);
  const row = db.prepare('SELECT * FROM trending_styles WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapTrendingRow(row));
});

app.put('/api/admin/trending-styles/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM trending_styles WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Trending style not found' });
    return;
  }
  const existing = mapTrendingRow(existingRow);
  const body = req.body as Partial<TrendingStyle>;
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  if (body.linkUrl && !isSafeHttpUrl(body.linkUrl)) {
    res.status(400).json({ error: 'Invalid relevant link URL' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE trending_styles SET
      name = ?, description = ?, category = ?, image_url = ?, link_url = ?,
      is_featured = ?, is_published = ?, display_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    body.name ?? existing.name,
    body.description ?? existing.description,
    body.category ?? existing.category,
    body.imageUrl ?? existing.imageUrl,
    body.linkUrl ?? existing.linkUrl,
    typeof body.isFeatured === 'boolean' ? (body.isFeatured ? 1 : 0) : existing.isFeatured ? 1 : 0,
    typeof body.isPublished === 'boolean' ? (body.isPublished ? 1 : 0) : existing.isPublished ? 1 : 0,
    typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
    now,
    id
  );
  logActivity(req.admin!.id, req.admin!.email, 'update', 'trending_style', id, `Updated trending style "${body.name ?? existing.name}"`);
  const row = db.prepare('SELECT * FROM trending_styles WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapTrendingRow(row));
});

app.delete('/api/admin/trending-styles/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT name FROM trending_styles WHERE id = ?').get(id) as { name: string } | undefined;
  db.prepare('DELETE FROM trending_styles WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'trending_style', id, `Deleted trending style "${existing?.name || id}"`);
  res.json({ ok: true });
});

app.post('/api/admin/trending-styles/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE trending_styles SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'trending_style', 'batch', 'Reordered trending styles');
  res.json({ ok: true });
});

// =========================================================================
// CEO PROFILE ROUTES
// =========================================================================

app.get('/api/admin/ceo-profile', requireAuth, (_req, res) => {
  const row = db.prepare('SELECT * FROM ceo_profile WHERE id = 1').get() as Record<string, unknown>;
  res.json(mapCeoRow(row));
});

app.put('/api/admin/ceo-profile', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<CeoProfile>;
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid portrait URL' });
    return;
  }
  const current = mapCeoRow(
    db.prepare('SELECT * FROM ceo_profile WHERE id = 1').get() as Record<string, unknown>
  );
  const now = new Date().toISOString();
  const nextName = body.fullName ?? current.fullName;
  const nextPublished =
    typeof body.isPublished === 'boolean' ? (body.isPublished ? 1 : 0) : current.isPublished ? 1 : 0;

  if (nextPublished === 1 && !nextName.trim()) {
    res.status(400).json({ error: 'Please enter the CEO full name before publishing publicly.' });
    return;
  }

  db.prepare(
    `UPDATE ceo_profile SET
      section_heading = ?, full_name = ?, title = ?, intro_copy = ?,
      bio = ?, statement = ?, show_statement = ?, image_url = ?, is_enabled = ?, is_published = ?,
      display_order = ?, updated_at = ?
     WHERE id = 1`
  ).run(
    body.sectionHeading ?? current.sectionHeading,
    nextName,
    body.title ?? current.title,
    body.introCopy ?? current.introCopy,
    body.bio ?? current.bio,
    body.statement ?? current.statement,
    typeof body.showStatement === 'boolean' ? (body.showStatement ? 1 : 0) : current.showStatement ? 1 : 0,
    body.imageUrl ?? current.imageUrl,
    typeof body.isEnabled === 'boolean' ? (body.isEnabled ? 1 : 0) : current.isEnabled ? 1 : 0,
    nextPublished,
    typeof body.displayOrder === 'number' ? body.displayOrder : current.displayOrder,
    now
  );

  logActivity(req.admin!.id, req.admin!.email, 'update', 'ceo_profile', '1', 'Updated Founder & CEO profile');
  const updated = db.prepare('SELECT * FROM ceo_profile WHERE id = 1').get() as Record<string, unknown>;
  res.json(mapCeoRow(updated));
});

// =========================================================================
// ADMIN SETTINGS ROUTES
// =========================================================================

app.get('/api/admin/settings', requireAuth, (_req, res) => {
  const row = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>;
  res.json(mapSettingsRow(row));
});

app.put('/api/admin/settings', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<SiteSettings>;
  const urlsToCheck = [
    body.instagramUrl,
    body.tiktokUrl,
    body.mainLogoUrl,
    body.altLogoUrl,
    body.faviconUrl,
    body.ogImageUrl,
  ];
  for (const u of urlsToCheck) {
    if (u && !isSafeHttpUrl(u)) {
      res.status(400).json({ error: 'All URLs must use http://, https://, or relative paths' });
      return;
    }
  }
  for (const mapField of [body.mapUrl, body.mapEmbedUrl]) {
    if (mapField && /^(javascript|data|vbscript|ftp|file):/i.test(mapField.trim())) {
      res.status(400).json({ error: 'Invalid Google Maps link or GPS address' });
      return;
    }
  }
  if (body.email && body.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    res.status(400).json({ error: 'Please provide a valid business email address' });
    return;
  }
  if (
    body.globalCtaLink &&
    body.globalCtaLink !== 'whatsapp-appointment' &&
    body.globalCtaLink !== 'whatsapp-training' &&
    !isSafeHttpUrl(body.globalCtaLink)
  ) {
    res.status(400).json({ error: 'Invalid global CTA link' });
    return;
  }
  if (Array.isArray(body.additionalSocials)) {
    for (const s of body.additionalSocials) {
      if (s.url && !isSafeHttpUrl(s.url)) {
        res.status(400).json({ error: 'Invalid social media URL' });
        return;
      }
    }
  }
  if (Array.isArray(body.navLinks)) {
    for (const nav of body.navLinks) {
      if (nav.to && !isSafeHttpUrl(nav.to)) {
        res.status(400).json({ error: 'Invalid navigation menu destination' });
        return;
      }
    }
  }

  const now = new Date().toISOString();
  const current = mapSettingsRow(
    db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>
  );

  const nextBusinessHours = Array.isArray(body.businessHours)
    ? body.businessHours.map((h) => ({
        day: String(h.day || '').trim().slice(0, 40),
        isClosed: Boolean(h.isClosed),
        openTime: String(h.openTime || '').trim().slice(0, 24),
        closeTime: String(h.closeTime || '').trim().slice(0, 24),
      })).filter((h) => h.day)
    : current.businessHours;

  db.prepare(
    `UPDATE site_settings SET
      business_name = ?, description = ?, telephone = ?, whatsapp = ?,
      whatsapp_default_msg = ?, whatsapp_appointment_msg = ?, whatsapp_training_msg = ?,
      whatsapp_service_template = ?, whatsapp_style_template = ?,
      location = ?, email = ?,
      instagram_url = ?, tiktok_url = ?, snapchat_username = ?, additional_socials_json = ?,
      nav_links_json = ?, global_cta_label = ?, global_cta_link = ?,
      main_logo_url = ?, alt_logo_url = ?, favicon_url = ?, brand_colors_json = ?,
      site_title = ?, meta_description = ?, seo_keywords = ?, og_image_url = ?,
      footer_description = ?, copyright_text = ?, map_url = ?, map_embed_url = ?,
      business_hours_json = ?, updated_at = ?
     WHERE id = 1`
  ).run(
    body.businessName ?? current.businessName,
    body.description ?? current.description,
    body.telephone ?? current.telephone,
    body.whatsapp ?? current.whatsapp,
    body.whatsappDefaultMsg ?? current.whatsappDefaultMsg,
    body.whatsappAppointmentMsg ?? current.whatsappAppointmentMsg,
    body.whatsappTrainingMsg ?? current.whatsappTrainingMsg,
    body.whatsappServiceTemplate ?? current.whatsappServiceTemplate,
    body.whatsappStyleTemplate ?? current.whatsappStyleTemplate,
    body.location ?? current.location,
    body.email !== undefined ? body.email.trim() : current.email,
    body.instagramUrl ?? current.instagramUrl,
    body.tiktokUrl ?? current.tiktokUrl,
    body.snapchatUsername ?? current.snapchatUsername,
    JSON.stringify(body.additionalSocials ?? current.additionalSocials),
    JSON.stringify(body.navLinks ?? current.navLinks),
    body.globalCtaLabel ?? current.globalCtaLabel,
    body.globalCtaLink ?? current.globalCtaLink,
    body.mainLogoUrl ?? current.mainLogoUrl,
    body.altLogoUrl ?? current.altLogoUrl,
    body.faviconUrl ?? current.faviconUrl,
    JSON.stringify(body.brandColors ?? current.brandColors),
    body.siteTitle ?? current.siteTitle,
    body.metaDescription ?? current.metaDescription,
    body.seoKeywords ?? current.seoKeywords,
    body.ogImageUrl ?? current.ogImageUrl,
    body.footerDescription ?? current.footerDescription,
    body.copyrightText ?? current.copyrightText,
    body.mapUrl !== undefined ? body.mapUrl.trim() : current.mapUrl,
    body.mapEmbedUrl !== undefined ? body.mapEmbedUrl.trim() : current.mapEmbedUrl,
    JSON.stringify(nextBusinessHours.length > 0 ? nextBusinessHours : DEFAULT_BUSINESS_HOURS),
    now
  );

  logActivity(req.admin!.id, req.admin!.email, 'update', 'site_settings', '1', 'Updated brand & website settings');
  const updated = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>;
  res.json(mapSettingsRow(updated));
});

// =========================================================================
// ADMIN PAGES & SECTION PUBLISHING WORKFLOW
// =========================================================================

app.get('/api/admin/pages', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM pages ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  res.json(rows.map(mapPageRow));
});

app.put('/api/admin/pages/:slug', requireAuth, (req: AuthedRequest, res) => {
  const slug = String(req.params.slug || '');
  const existingRow = db.prepare('SELECT * FROM pages WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Page section not found' });
    return;
  }

  const body = req.body as {
    mode?: 'draft' | 'publish' | 'unpublish' | 'discard-draft' | 'toggle-enabled';
    title?: string;
    heading?: string;
    subheading?: string;
    body?: string;
    ctaPrimaryLabel?: string;
    ctaPrimaryLink?: string;
    ctaSecondaryLabel?: string;
    ctaSecondaryLink?: string;
    imageUrl?: string;
    seoTitle?: string;
    seoDescription?: string;
    extras?: PageExtras;
    isEnabled?: boolean;
    displayOrder?: number;
  };

  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }

  const existing = mapPageRow(existingRow);
  const now = new Date().toISOString();
  const nextExtras: PageExtras = body.extras ? { ...existing.extras, ...body.extras } : existing.extras;

  const nextContent: PageDraftContent = {
    title: body.title ?? existing.title,
    heading: body.heading ?? existing.heading,
    subheading: body.subheading ?? existing.subheading,
    body: body.body ?? existing.body,
    ctaPrimaryLabel: body.ctaPrimaryLabel ?? existing.ctaPrimaryLabel,
    ctaPrimaryLink: body.ctaPrimaryLink ?? existing.ctaPrimaryLink,
    ctaSecondaryLabel: body.ctaSecondaryLabel ?? existing.ctaSecondaryLabel,
    ctaSecondaryLink: body.ctaSecondaryLink ?? existing.ctaSecondaryLink,
    imageUrl: body.imageUrl ?? existing.imageUrl,
    seoTitle: body.seoTitle ?? existing.seoTitle,
    seoDescription: body.seoDescription ?? existing.seoDescription,
    extras: nextExtras,
  };

  const nextEnabled = typeof body.isEnabled === 'boolean' ? (body.isEnabled ? 1 : 0) : existing.isEnabled ? 1 : 0;
  const nextOrder = typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder;

  if (body.mode === 'draft') {
    db.prepare(
      `UPDATE pages SET draft_json = ?, is_enabled = ?, display_order = ?, updated_at = ? WHERE slug = ?`
    ).run(JSON.stringify(nextContent), nextEnabled, nextOrder, now, slug);
    logActivity(req.admin!.id, req.admin!.email, 'save_draft', 'page', slug, `Saved draft for ${slug} page`);
  } else if (body.mode === 'unpublish') {
    db.prepare(
      `UPDATE pages SET status = 'draft', is_enabled = ?, display_order = ?, updated_at = ? WHERE slug = ?`
    ).run(nextEnabled, nextOrder, now, slug);
    logActivity(req.admin!.id, req.admin!.email, 'unpublish', 'page', slug, `Unpublished ${slug} page`);
  } else if (body.mode === 'discard-draft') {
    db.prepare(`UPDATE pages SET draft_json = NULL, updated_at = ? WHERE slug = ?`).run(now, slug);
    logActivity(req.admin!.id, req.admin!.email, 'discard_draft', 'page', slug, `Discarded draft for ${slug}`);
  } else {
    db.prepare(
      `UPDATE pages SET
        title = ?, heading = ?, subheading = ?, body = ?,
        cta_primary_label = ?, cta_primary_link = ?, cta_secondary_label = ?, cta_secondary_link = ?,
        image_url = ?, seo_title = ?, seo_description = ?, extras_json = ?,
        is_enabled = ?, status = 'published', display_order = ?,
        draft_json = NULL, updated_at = ?, published_at = ?
       WHERE slug = ?`
    ).run(
      nextContent.title,
      nextContent.heading,
      nextContent.subheading,
      nextContent.body,
      nextContent.ctaPrimaryLabel,
      nextContent.ctaPrimaryLink,
      nextContent.ctaSecondaryLabel,
      nextContent.ctaSecondaryLink,
      nextContent.imageUrl,
      nextContent.seoTitle,
      nextContent.seoDescription,
      JSON.stringify(nextExtras),
      nextEnabled,
      nextOrder,
      now,
      now,
      slug
    );
    logActivity(req.admin!.id, req.admin!.email, 'publish', 'page', slug, `Published ${slug} page`);
  }

  const updated = db.prepare('SELECT * FROM pages WHERE slug = ?').get(slug) as Record<string, unknown>;
  res.json(mapPageRow(updated));
});

// =========================================================================
// SERVICE CATEGORIES & SERVICES ROUTES
// =========================================================================

app.get('/api/admin/service-categories', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM service_categories ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  res.json(rows.map(mapCategoryRow));
});

app.post('/api/admin/service-categories', requireAuth, (req: AuthedRequest, res) => {
  const { name, description, isEnabled } = req.body as {
    name?: string;
    description?: string;
    isEnabled?: boolean;
  };
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    res.status(400).json({ error: 'Category name is required' });
    return;
  }
  const slugBase = slugify(cleanName);
  const slug = `${slugBase}-${Date.now().toString(36)}`;
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM service_categories').get() as { m: number }).m;
  const now = new Date().toISOString();

  const insert = db
    .prepare(
      `INSERT INTO service_categories (name, slug, description, display_order, is_enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(cleanName, slug, String(description || ''), maxOrder + 1, isEnabled === false ? 0 : 1, now);

  logActivity(req.admin!.id, req.admin!.email, 'create', 'service_category', insert.lastInsertRowid, `Created category "${cleanName}"`);
  const row = db.prepare('SELECT * FROM service_categories WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapCategoryRow(row));
});

app.put('/api/admin/service-categories/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM service_categories WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }
  const body = req.body as Partial<ServiceCategory>;
  db.prepare(
    `UPDATE service_categories SET name = ?, description = ?, display_order = ?, is_enabled = ? WHERE id = ?`
  ).run(
    body.name ?? String(existing.name),
    body.description ?? String(existing.description),
    typeof body.displayOrder === 'number' ? body.displayOrder : Number(existing.display_order),
    typeof body.isEnabled === 'boolean' ? (body.isEnabled ? 1 : 0) : Number(existing.is_enabled),
    id
  );
  logActivity(req.admin!.id, req.admin!.email, 'update', 'service_category', id, `Updated category #${id}`);
  const row = db.prepare('SELECT * FROM service_categories WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapCategoryRow(row));
});

app.delete('/api/admin/service-categories/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const count = (db.prepare('SELECT COUNT(*) as c FROM services WHERE category_id = ?').get(id) as { c: number }).c;
  if (count > 0) {
    res.status(400).json({ error: 'Move or delete services inside this category before deleting it' });
    return;
  }
  db.prepare('DELETE FROM service_categories WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'service_category', id, `Deleted category #${id}`);
  res.json({ ok: true });
});

app.post('/api/admin/service-categories/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE service_categories SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'service_category', 'batch', 'Reordered service categories');
  res.json({ ok: true });
});

app.get('/api/admin/services', requireAuth, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, c.name AS category_name
       FROM services s
       INNER JOIN service_categories c ON s.category_id = c.id
       ORDER BY s.display_order ASC, s.id ASC`
    )
    .all() as Record<string, unknown>[];
  res.json(rows.map(mapServiceRow));
});

app.post('/api/admin/services', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<ServiceItem>;
  const name = String(body.name || '').trim();
  const categoryId = Number(body.categoryId);
  if (!name || !categoryId) {
    res.status(400).json({ error: 'Service name and category are required' });
    return;
  }
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const baseSlug = slugify(body.slug || name);
  const existingSlug = db.prepare('SELECT id FROM services WHERE slug = ?').get(baseSlug);
  const finalSlug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const now = new Date().toISOString();
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM services WHERE category_id = ?').get(categoryId) as { m: number }).m;
  const maxHomeOrder = (db.prepare('SELECT COALESCE(MAX(home_order), 0) as m FROM services WHERE show_on_home = 1').get() as { m: number }).m;
  const showOnHomeVal = body.showOnHome === true ? 1 : 0;
  const homeOrderVal = showOnHomeVal === 1 ? (typeof body.homeOrder === 'number' && body.homeOrder > 0 ? body.homeOrder : maxHomeOrder + 1) : 0;

  const insert = db
    .prepare(
      `INSERT INTO services (
        category_id, slug, name, description, image_url, price, show_price,
        whatsapp_message, show_on_home, home_order, is_featured, is_enabled, is_published, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      categoryId,
      finalSlug,
      name,
      String(body.description || ''),
      String(body.imageUrl || ''),
      String(body.price || ''),
      body.showPrice ? 1 : 0,
      String(body.whatsappMessage || ''),
      showOnHomeVal,
      homeOrderVal,
      body.isFeatured ? 1 : 0,
      body.isEnabled === false ? 0 : 1,
      body.isPublished === false ? 0 : 1,
      maxOrder + 1,
      now,
      now
    );

  logActivity(req.admin!.id, req.admin!.email, 'create', 'service', insert.lastInsertRowid, `Added service "${name}"`);
  const row = db
    .prepare('SELECT s.*, c.name AS category_name FROM services s INNER JOIN service_categories c ON s.category_id = c.id WHERE s.id = ?')
    .get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapServiceRow(row));
});

app.put('/api/admin/services/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Service not found' });
    return;
  }
  const existing = mapServiceRow(existingRow);
  const body = req.body as Partial<ServiceItem>;
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const nextSlug = body.slug ? slugify(body.slug) : existing.slug || slugify(body.name ?? existing.name);
  const now = new Date().toISOString();
  const nextShowOnHome = typeof body.showOnHome === 'boolean' ? body.showOnHome : existing.showOnHome;
  let nextHomeOrder = typeof body.homeOrder === 'number' ? body.homeOrder : existing.homeOrder;
  if (nextShowOnHome && nextHomeOrder <= 0) {
    const maxHomeOrder = (db.prepare('SELECT COALESCE(MAX(home_order), 0) as m FROM services WHERE show_on_home = 1').get() as { m: number }).m;
    nextHomeOrder = maxHomeOrder + 1;
  } else if (!nextShowOnHome) {
    nextHomeOrder = 0;
  }

  db.prepare(
    `UPDATE services SET
      category_id = ?, slug = ?, name = ?, description = ?, image_url = ?, price = ?, show_price = ?,
      whatsapp_message = ?, show_on_home = ?, home_order = ?, is_featured = ?, is_enabled = ?, is_published = ?, display_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    body.categoryId ?? existing.categoryId,
    nextSlug,
    body.name ?? existing.name,
    body.description ?? existing.description,
    body.imageUrl ?? existing.imageUrl,
    body.price ?? existing.price,
    typeof body.showPrice === 'boolean' ? (body.showPrice ? 1 : 0) : existing.showPrice ? 1 : 0,
    body.whatsappMessage ?? existing.whatsappMessage,
    nextShowOnHome ? 1 : 0,
    nextHomeOrder,
    typeof body.isFeatured === 'boolean' ? (body.isFeatured ? 1 : 0) : existing.isFeatured ? 1 : 0,
    typeof body.isEnabled === 'boolean' ? (body.isEnabled ? 1 : 0) : existing.isEnabled ? 1 : 0,
    typeof body.isPublished === 'boolean' ? (body.isPublished ? 1 : 0) : existing.isPublished ? 1 : 0,
    typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
    now,
    id
  );
  logActivity(req.admin!.id, req.admin!.email, 'update', 'service', id, `Updated service "${body.name ?? existing.name}"`);
  const row = db
    .prepare('SELECT s.*, c.name AS category_name FROM services s INNER JOIN service_categories c ON s.category_id = c.id WHERE s.id = ?')
    .get(id) as Record<string, unknown>;
  res.json(mapServiceRow(row));
});

app.delete('/api/admin/services/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT name FROM services WHERE id = ?').get(id) as { name: string } | undefined;
  db.prepare('DELETE FROM services WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'service', id, `Deleted service "${existing?.name || id}"`);
  res.json({ ok: true });
});

app.post('/api/admin/services/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE services SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'service', 'batch', 'Reordered services');
  res.json({ ok: true });
});

app.post('/api/admin/services/reorder-home', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE services SET home_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder_home', 'service', 'batch', 'Reordered homepage featured services');
  res.json({ ok: true });
});

// =========================================================================
// GALLERY & MEDIA LIBRARY ROUTES
// =========================================================================

app.get('/api/admin/gallery', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM gallery_images ORDER BY display_order ASC, id DESC').all() as Record<string, unknown>[];
  res.json(rows.map(mapGalleryRow));
});

app.post('/api/admin/gallery', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<GalleryImage>;
  const title = String(body.title || '').trim();
  const category = String(body.category || 'Makeup').trim();
  const mediaType = body.mediaType === 'video' ? 'video' : 'image';
  const imageUrl = String(body.imageUrl || '').trim();
  const videoUrl = String(body.videoUrl || '').trim();

  if (!title) {
    res.status(400).json({ error: 'Title is required' });
    return;
  }

  if (mediaType === 'image') {
    if (!imageUrl || !isSafeHttpUrl(imageUrl)) {
      res.status(400).json({ error: 'Valid image URL is required' });
      return;
    }
  } else {
    if (!videoUrl || !isSafeHttpUrl(videoUrl)) {
      res.status(400).json({ error: 'Valid video URL is required' });
      return;
    }
    if (imageUrl && !isSafeHttpUrl(imageUrl)) {
      res.status(400).json({ error: 'Invalid thumbnail image URL' });
      return;
    }
  }

  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM gallery_images').get() as { m: number }).m;
  const maxHomeOrder = (db.prepare('SELECT COALESCE(MAX(home_order), 0) as m FROM gallery_images WHERE show_on_home = 1').get() as { m: number }).m;
  const showOnHomeVal = mediaType === 'video' ? (body.showOnHome === true ? 1 : 0) : body.showOnHome === false ? 0 : 1;
  const homeOrderVal =
    showOnHomeVal === 1
      ? typeof body.homeOrder === 'number' && body.homeOrder > 0
        ? body.homeOrder
        : maxHomeOrder + 1
      : 0;
  const storageProvider =
    body.storageProvider ||
    (mediaType === 'video' && (videoUrl.startsWith('http://') || videoUrl.startsWith('https://'))
      ? 'external'
      : 'local');
  const storagePath = String(body.storagePath || '');
  const now = new Date().toISOString();

  const insert = db
    .prepare(
      `INSERT INTO gallery_images (
        title, description, category, media_type, image_url, video_url,
        storage_provider, storage_path, is_featured, show_on_home, home_order, is_published,
        is_placeholder, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
    )
    .run(
      title,
      String(body.description || ''),
      category,
      mediaType,
      imageUrl,
      mediaType === 'video' ? videoUrl : '',
      storageProvider,
      storagePath,
      body.isFeatured ? 1 : 0,
      showOnHomeVal,
      homeOrderVal,
      body.isPublished === false ? 0 : 1,
      maxOrder + 1,
      now,
      now
    );

  logActivity(
    req.admin!.id,
    req.admin!.email,
    'create',
    'gallery_image',
    insert.lastInsertRowid,
    `Added gallery ${mediaType} "${title}"`
  );
  const row = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapGalleryRow(row));
});

app.put('/api/admin/gallery/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Gallery item not found' });
    return;
  }
  const existing = mapGalleryRow(existingRow);
  const body = req.body as Partial<GalleryImage>;

  const nextMediaType = body.mediaType === 'video' ? 'video' : body.mediaType === 'image' ? 'image' : existing.mediaType;
  const nextImageUrl = body.imageUrl !== undefined ? String(body.imageUrl).trim() : existing.imageUrl;
  const nextVideoUrl = body.videoUrl !== undefined ? String(body.videoUrl).trim() : existing.videoUrl;

  if (nextImageUrl && !isSafeHttpUrl(nextImageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  if (nextMediaType === 'image' && !nextImageUrl) {
    res.status(400).json({ error: 'Image URL is required for gallery photographs' });
    return;
  }
  if (nextMediaType === 'video' && (!nextVideoUrl || !isSafeHttpUrl(nextVideoUrl))) {
    res.status(400).json({ error: 'Valid video URL is required for gallery videos' });
    return;
  }

  const nextShowOnHome = typeof body.showOnHome === 'boolean' ? body.showOnHome : existing.showOnHome;
  let nextHomeOrder = typeof body.homeOrder === 'number' ? body.homeOrder : existing.homeOrder;
  if (nextShowOnHome && nextHomeOrder <= 0) {
    const maxHomeOrder = (db.prepare('SELECT COALESCE(MAX(home_order), 0) as m FROM gallery_images WHERE show_on_home = 1').get() as { m: number }).m;
    nextHomeOrder = maxHomeOrder + 1;
  } else if (!nextShowOnHome) {
    nextHomeOrder = 0;
  }

  const nextStorageProvider =
    body.storageProvider ||
    (nextMediaType === 'video' && (nextVideoUrl.startsWith('http://') || nextVideoUrl.startsWith('https://'))
      ? 'external'
      : existing.storageProvider);
  const nextStoragePath = body.storagePath !== undefined ? String(body.storagePath) : existing.storagePath;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE gallery_images SET
      title = ?, description = ?, category = ?, media_type = ?, image_url = ?, video_url = ?,
      storage_provider = ?, storage_path = ?, is_featured = ?, show_on_home = ?, home_order = ?,
      is_published = ?, is_placeholder = ?, display_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    body.title ?? existing.title,
    body.description ?? existing.description,
    body.category ?? existing.category,
    nextMediaType,
    nextImageUrl,
    nextMediaType === 'video' ? nextVideoUrl : '',
    nextStorageProvider,
    nextStoragePath,
    typeof body.isFeatured === 'boolean' ? (body.isFeatured ? 1 : 0) : existing.isFeatured ? 1 : 0,
    nextShowOnHome ? 1 : 0,
    nextHomeOrder,
    typeof body.isPublished === 'boolean' ? (body.isPublished ? 1 : 0) : existing.isPublished ? 1 : 0,
    typeof body.isPlaceholder === 'boolean' ? (body.isPlaceholder ? 1 : 0) : existing.isPlaceholder ? 1 : 0,
    typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
    now,
    id
  );
  logActivity(req.admin!.id, req.admin!.email, 'update', 'gallery_image', id, `Updated gallery ${nextMediaType} "${body.title ?? existing.title}"`);
  const row = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapGalleryRow(row));
});

app.delete('/api/admin/gallery/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT title, media_type, video_url, storage_provider, storage_path FROM gallery_images WHERE id = ?')
      .get(id) as
      | {
          title: string;
          media_type?: string;
          video_url?: string;
          storage_provider?: string;
          storage_path?: string;
        }
      | undefined;
    db.prepare('DELETE FROM gallery_images WHERE id = ?').run(id);
    if (existing?.media_type === 'video' && existing.video_url) {
      const stillUsed = db
        .prepare('SELECT id FROM gallery_images WHERE video_url = ? LIMIT 1')
        .get(existing.video_url);
      if (!stillUsed) {
        await deleteMediaAsset(
          existing.video_url,
          existing.storage_provider,
          existing.storage_path
        );
        db.prepare('DELETE FROM media_library WHERE url = ?').run(existing.video_url);
      }
    }
    logActivity(req.admin!.id, req.admin!.email, 'delete', 'gallery_image', id, `Deleted gallery item "${existing?.title || id}"`);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete gallery item failed:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete gallery item' });
  }
});

app.post('/api/admin/gallery/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE gallery_images SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'gallery_image', 'batch', 'Reordered gallery items');
  res.json({ ok: true });
});

app.post('/api/admin/gallery/reorder-home', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE gallery_images SET home_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder_home', 'gallery_image', 'batch', 'Reordered homepage gallery preview items');
  res.json({ ok: true });
});

app.get('/api/admin/media', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM media_library ORDER BY id DESC').all() as Record<string, unknown>[];
  res.json(
    rows.map((r) => ({
      id: Number(r.id),
      filename: String(r.filename),
      originalName: String(r.original_name),
      mimeType: String(r.mime_type),
      sizeBytes: Number(r.size_bytes),
      bucket: String(r.bucket),
      url: String(r.url),
      altText: String(r.alt_text || ''),
      uploadedBy: String(r.uploaded_by),
      createdAt: String(r.created_at),
    }))
  );
});

app.post('/api/admin/media/upload', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { originalName, mimeType, dataBase64, bucket, altText } = req.body as {
      originalName?: string;
      mimeType?: string;
      dataBase64?: string;
      bucket?: MediaBucket;
      altText?: string;
    };

    const allowedMimes: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };

    const cleanMime = String(mimeType || '').toLowerCase();
    const ext = allowedMimes[cleanMime];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file type. Upload JPG, JPEG, PNG, or WebP.' });
      return;
    }

    const targetBucket: MediaBucket = ALLOWED_BUCKETS.includes(bucket as MediaBucket)
      ? (bucket as MediaBucket)
      : 'website';

    const rawB64 = String(dataBase64 || '').replace(/^data:image\/[a-z+]+;base64,/, '');
    if (!rawB64) {
      res.status(400).json({ error: 'Image payload is empty' });
      return;
    }

    const buffer = Buffer.from(rawB64, 'base64');
    const maxBytes = 8 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > maxBytes) {
      res.status(400).json({ error: 'Image size must be between 1 byte and 8 MB' });
      return;
    }

    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
    const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';

    if ((ext === 'jpg' && !isJpeg) || (ext === 'png' && !isPng) || (ext === 'webp' && !isWebp)) {
      res.status(400).json({ error: 'File contents do not match declared image format' });
      return;
    }

    const stored = await saveMediaBuffer(buffer, ext, targetBucket, cleanMime);
    const now = new Date().toISOString();
    const safeOriginal = path.basename(String(originalName || stored.filename)).slice(0, 140);

    const insert = db
      .prepare(
        `INSERT INTO media_library (filename, original_name, mime_type, size_bytes, bucket, url, alt_text, uploaded_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        stored.filename,
        safeOriginal,
        cleanMime,
        buffer.length,
        stored.bucket,
        stored.publicUrl,
        String(altText || safeOriginal),
        req.admin!.email,
        now
      );

    logActivity(req.admin!.id, req.admin!.email, 'upload', 'media_library', insert.lastInsertRowid, `Uploaded ${safeOriginal} (${stored.bucket})`);
    res.status(201).json({
      id: Number(insert.lastInsertRowid),
      filename: stored.filename,
      originalName: safeOriginal,
      mimeType: cleanMime,
      sizeBytes: buffer.length,
      bucket: stored.bucket,
      url: stored.publicUrl,
      altText: String(altText || safeOriginal),
      uploadedBy: req.admin!.email,
      createdAt: now,
    });
  } catch (err) {
    console.error('Image upload failed:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Image upload failed' });
  }
});

app.post(
  '/api/admin/media/upload-video',
  requireAuth,
  express.raw({
    type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
    limit: '52mb',
  }),
  async (req: AuthedRequest, res) => {
    try {
      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        res.status(400).json({ error: 'Video file payload is empty' });
        return;
      }
      const maxVideoBytes = 50 * 1024 * 1024;
      if (buffer.length > maxVideoBytes) {
        res.status(400).json({ error: 'Video file must be 50 MB or smaller' });
        return;
      }

      const rawMime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const rawNameHeader = decodeURIComponent(String(req.headers['x-file-name'] || 'studio-video.mp4'));
      const safeOriginal = path.basename(rawNameHeader).slice(0, 140) || 'studio-video.mp4';
      const extFromName = path.extname(safeOriginal).replace('.', '').toLowerCase();

      const isFtyp = buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
      const isWebm =
        buffer.length >= 4 &&
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3;

      let ext = '';
      let resolvedMime = rawMime;

      if (isWebm && (rawMime === 'video/webm' || extFromName === 'webm' || rawMime === 'application/octet-stream')) {
        ext = 'webm';
        resolvedMime = 'video/webm';
      } else if (isFtyp) {
        if (rawMime === 'video/quicktime' || extFromName === 'mov') {
          ext = 'mov';
          resolvedMime = 'video/quicktime';
        } else {
          ext = 'mp4';
          resolvedMime = 'video/mp4';
        }
      } else {
        res.status(400).json({ error: 'Unsupported or corrupted video file. Upload MP4, WebM, or MOV video.' });
        return;
      }

      const bucketHeader = String(req.headers['x-bucket'] || 'gallery');
      const stored = await saveMediaBuffer(buffer, ext, bucketHeader, resolvedMime);
      const now = new Date().toISOString();

      const insert = db
        .prepare(
          `INSERT INTO media_library (filename, original_name, mime_type, size_bytes, bucket, url, alt_text, uploaded_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          stored.filename,
          safeOriginal,
          resolvedMime,
          buffer.length,
          stored.bucket,
          stored.publicUrl,
          safeOriginal.replace(/\.[^/.]+$/, ''),
          req.admin!.email,
          now
        );

      logActivity(
        req.admin!.id,
        req.admin!.email,
        'upload',
        'media_library',
        insert.lastInsertRowid,
        `Uploaded video ${safeOriginal} (${stored.bucket})`
      );

      res.status(201).json({
        id: Number(insert.lastInsertRowid),
        filename: stored.filename,
        originalName: safeOriginal,
        mimeType: resolvedMime,
        sizeBytes: buffer.length,
        bucket: stored.bucket,
        url: stored.publicUrl,
        storageProvider: stored.storageProvider,
        storagePath: stored.storagePath,
        altText: safeOriginal.replace(/\.[^/.]+$/, ''),
        uploadedBy: req.admin!.email,
        createdAt: now,
      });
    } catch (err) {
      console.error('Video upload failed:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Video upload failed' });
    }
  }
);

app.delete('/api/admin/media/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM media_library WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }

    const url = String(row.url);
    await deleteMediaAsset(url, 'local', `${String(row.bucket || '')}/${String(row.filename || '')}`);
    db.prepare('DELETE FROM media_library WHERE id = ?').run(id);
    logActivity(req.admin!.id, req.admin!.email, 'delete', 'media_library', id, `Deleted media asset "${String(row.original_name)}"`);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete media asset failed:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete media asset' });
  }
});

// =========================================================================
// TRAINING PROGRAMS ROUTES
// =========================================================================

app.get('/api/admin/training', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM training_programs ORDER BY display_order ASC, id ASC').all() as Record<string, unknown>[];
  res.json(rows.map(mapTrainingRow));
});

app.post('/api/admin/training', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as Partial<TrainingProgram>;
  const title = String(body.title || '').trim();
  if (!title) {
    res.status(400).json({ error: 'Programme title is required' });
    return;
  }
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM training_programs').get() as { m: number }).m;
  const now = new Date().toISOString();
  const insert = db
    .prepare(
      `INSERT INTO training_programs (title, description, image_url, is_published, display_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      String(body.description || ''),
      String(body.imageUrl || ''),
      body.isPublished ? 1 : 0,
      maxOrder + 1,
      now,
      now
    );

  logActivity(req.admin!.id, req.admin!.email, 'create', 'training_program', insert.lastInsertRowid, `Added training programme "${title}"`);
  const row = db.prepare('SELECT * FROM training_programs WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapTrainingRow(row));
});

app.put('/api/admin/training/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM training_programs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Training programme not found' });
    return;
  }
  const existing = mapTrainingRow(existingRow);
  const body = req.body as Partial<TrainingProgram>;
  if (body.imageUrl && !isSafeHttpUrl(body.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE training_programs SET title = ?, description = ?, image_url = ?, is_published = ?, display_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    body.title ?? existing.title,
    body.description ?? existing.description,
    body.imageUrl ?? existing.imageUrl,
    typeof body.isPublished === 'boolean' ? (body.isPublished ? 1 : 0) : existing.isPublished ? 1 : 0,
    typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
    now,
    id
  );
  logActivity(req.admin!.id, req.admin!.email, 'update', 'training_program', id, `Updated training programme "${body.title ?? existing.title}"`);
  const row = db.prepare('SELECT * FROM training_programs WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapTrainingRow(row));
});

app.delete('/api/admin/training/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT title FROM training_programs WHERE id = ?').get(id) as { title: string } | undefined;
  db.prepare('DELETE FROM training_programs WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'training_program', id, `Deleted training programme "${existing?.title || id}"`);
  res.json({ ok: true });
});

app.post('/api/admin/training/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE training_programs SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'training_program', 'batch', 'Reordered training programmes');
  res.json({ ok: true });
});

// =========================================================================
// TIKTOK VIDEO MANAGEMENT ROUTES
// =========================================================================

app.get('/api/admin/tiktok', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM tiktok_videos ORDER BY display_order ASC, id DESC').all() as Record<string, unknown>[];
  res.json(rows.map(mapTikTokRow));
});

app.post('/api/admin/tiktok', requireAuth, async (req: AuthedRequest, res) => {
  const body = req.body as Partial<TikTokVideo>;
  const title = String(body.title || '').trim();
  const parsed = parseTikTokUrl(String(body.videoUrl || ''));

  if (!title) {
    res.status(400).json({ error: 'Video title is required' });
    return;
  }
  if (!parsed.valid) {
    res.status(400).json({ error: 'Please enter a valid TikTok URL (e.g. https://www.tiktok.com/@laidbyrichystudio/video/...)' });
    return;
  }
  if (body.thumbnailUrl && !isSafeHttpUrl(body.thumbnailUrl)) {
    res.status(400).json({ error: 'Invalid thumbnail URL' });
    return;
  }

  let resolvedVideoId = parsed.videoId;
  let resolvedThumbnail = String(body.thumbnailUrl || '').trim();
  if (!resolvedThumbnail || !resolvedVideoId) {
    const oembed = await fetchTikTokOembedMeta(parsed.normalizedUrl, parsed.videoId);
    if (oembed) {
      if (!resolvedThumbnail && oembed.thumbnailUrl) resolvedThumbnail = oembed.thumbnailUrl;
      if (!resolvedVideoId && oembed.videoId) resolvedVideoId = oembed.videoId;
    }
  }

  const maxOrder = (db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM tiktok_videos').get() as { m: number }).m;
  const now = new Date().toISOString();

  const insert = db
    .prepare(
      `INSERT INTO tiktok_videos (
        title, description, video_url, video_id, thumbnail_url,
        is_featured, is_published, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      String(body.description || ''),
      parsed.normalizedUrl,
      resolvedVideoId,
      resolvedThumbnail,
      body.isFeatured ? 1 : 0,
      body.isPublished === false ? 0 : 1,
      maxOrder + 1,
      now,
      now
    );

  logActivity(req.admin!.id, req.admin!.email, 'create', 'tiktok_video', insert.lastInsertRowid, `Added TikTok video "${title}"`);
  const row = db.prepare('SELECT * FROM tiktok_videos WHERE id = ?').get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json(mapTikTokRow(row));
});

app.put('/api/admin/tiktok/:id', requireAuth, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM tiktok_videos WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'TikTok video not found' });
    return;
  }
  const existing = mapTikTokRow(existingRow);
  const body = req.body as Partial<TikTokVideo>;

  let nextUrl = existing.videoUrl;
  let nextVideoId = existing.videoId;
  let urlChanged = false;
  if (typeof body.videoUrl === 'string') {
    const parsed = parseTikTokUrl(body.videoUrl);
    if (!parsed.valid) {
      res.status(400).json({ error: 'Invalid TikTok URL' });
      return;
    }
    urlChanged = parsed.normalizedUrl !== existing.videoUrl;
    nextUrl = parsed.normalizedUrl;
    nextVideoId = parsed.videoId;
  }

  if (body.thumbnailUrl && !isSafeHttpUrl(body.thumbnailUrl)) {
    res.status(400).json({ error: 'Invalid thumbnail URL' });
    return;
  }

  let nextThumb = body.thumbnailUrl !== undefined ? String(body.thumbnailUrl).trim() : existing.thumbnailUrl;
  if ((!nextThumb || urlChanged || !nextVideoId) && body.videoUrl !== undefined) {
    const oembed = await fetchTikTokOembedMeta(nextUrl, nextVideoId);
    if (oembed) {
      if (!nextThumb && oembed.thumbnailUrl) nextThumb = oembed.thumbnailUrl;
      if (!nextVideoId && oembed.videoId) nextVideoId = oembed.videoId;
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE tiktok_videos SET
      title = ?, description = ?, video_url = ?, video_id = ?, thumbnail_url = ?,
      is_featured = ?, is_published = ?, display_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    body.title ?? existing.title,
    body.description ?? existing.description,
    nextUrl,
    nextVideoId,
    nextThumb,
    typeof body.isFeatured === 'boolean' ? (body.isFeatured ? 1 : 0) : existing.isFeatured ? 1 : 0,
    typeof body.isPublished === 'boolean' ? (body.isPublished ? 1 : 0) : existing.isPublished ? 1 : 0,
    typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
    now,
    id
  );
  logActivity(req.admin!.id, req.admin!.email, 'update', 'tiktok_video', id, `Updated TikTok video "${body.title ?? existing.title}"`);
  const row = db.prepare('SELECT * FROM tiktok_videos WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapTikTokRow(row));
});

app.post('/api/admin/tiktok/:id/refresh-thumbnail', requireAuth, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existingRow = db.prepare('SELECT * FROM tiktok_videos WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'TikTok video not found' });
    return;
  }
  const existing = mapTikTokRow(existingRow);
  const parsed = parseTikTokUrl(existing.videoUrl);
  const meta = await fetchTikTokOembedMeta(parsed.normalizedUrl || existing.videoUrl, parsed.videoId || existing.videoId);
  if (!meta || (!meta.thumbnailUrl && !meta.videoId)) {
    res.status(502).json({ error: 'Could not retrieve live thumbnail from TikTok for this URL. You can upload a custom thumbnail image instead.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE tiktok_videos SET thumbnail_url = ?, video_id = ?, updated_at = ? WHERE id = ?`
  ).run(meta.thumbnailUrl || existing.thumbnailUrl, meta.videoId || existing.videoId, now, id);
  logActivity(req.admin!.id, req.admin!.email, 'refresh_thumbnail', 'tiktok_video', id, `Refreshed TikTok thumbnail for "${existing.title}"`);
  const row = db.prepare('SELECT * FROM tiktok_videos WHERE id = ?').get(id) as Record<string, unknown>;
  res.json(mapTikTokRow(row));
});

app.delete('/api/admin/tiktok/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT title FROM tiktok_videos WHERE id = ?').get(id) as { title: string } | undefined;
  db.prepare('DELETE FROM tiktok_videos WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'tiktok_video', id, `Deleted TikTok video "${existing?.title || id}"`);
  res.json({ ok: true });
});

app.post('/api/admin/tiktok/reorder', requireAuth, (req: AuthedRequest, res) => {
  const { orderedIds } = req.body as { orderedIds?: number[] };
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required' });
    return;
  }
  const stmt = db.prepare('UPDATE tiktok_videos SET display_order = ? WHERE id = ?');
  orderedIds.forEach((id, index) => {
    stmt.run(index + 1, Number(id));
  });
  logActivity(req.admin!.id, req.admin!.email, 'reorder', 'tiktok_video', 'batch', 'Reordered TikTok videos');
  res.json({ ok: true });
});

// =========================================================================
// SUPER ADMIN: ADMINISTRATOR MANAGEMENT & ACTIVITY LOGS
// =========================================================================

app.get('/api/admin/users', requireAuth, requireSuperAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT id, email, full_name, role, is_active, last_login_at, created_at FROM admin_profiles ORDER BY id ASC')
    .all() as Record<string, unknown>[];
  res.json(
    rows.map((r) => ({
      id: Number(r.id),
      email: String(r.email),
      fullName: String(r.full_name),
      role: String(r.role),
      isActive: Number(r.is_active) === 1,
      lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
      createdAt: String(r.created_at),
    }))
  );
});

app.post('/api/admin/users', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const { email, fullName, password, role } = req.body as {
    email?: string;
    fullName?: string;
    password?: string;
    role?: AdminRole;
  };
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const rawPassword = String(password || '');
  const cleanRole: AdminRole = role === 'super_admin' ? 'super_admin' : 'content_admin';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'Valid email is required' });
    return;
  }
  if (!cleanName || rawPassword.length < 8) {
    res.status(400).json({ error: 'Full name and a password of at least 8 characters are required' });
    return;
  }
  const exists = db.prepare('SELECT id FROM admin_profiles WHERE email = ?').get(cleanEmail);
  if (exists) {
    res.status(409).json({ error: 'An administrator with this email already exists' });
    return;
  }

  const now = new Date().toISOString();
  const insert = db
    .prepare(
      `INSERT INTO admin_profiles (email, full_name, password_hash, role, is_active, created_at)
       VALUES (?, ?, ?, ?, 1, ?)`
    )
    .run(cleanEmail, cleanName, hashPassword(rawPassword), cleanRole, now);

  logActivity(req.admin!.id, req.admin!.email, 'create', 'admin_profile', insert.lastInsertRowid, `Created ${cleanRole} account for ${cleanEmail}`);
  res.status(201).json({
    id: Number(insert.lastInsertRowid),
    email: cleanEmail,
    fullName: cleanName,
    role: cleanRole,
    isActive: true,
    lastLoginAt: null,
    createdAt: now,
  });
});

app.put('/api/admin/users/:id', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM admin_profiles WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Administrator not found' });
    return;
  }
  const body = req.body as {
    fullName?: string;
    role?: AdminRole;
    isActive?: boolean;
    newPassword?: string;
  };

  if (id === req.admin!.id && body.isActive === false) {
    res.status(400).json({ error: 'You cannot disable your own active administrator account' });
    return;
  }

  const nextRole: AdminRole =
    body.role === 'super_admin' || body.role === 'content_admin'
      ? body.role
      : (String(existing.role) as AdminRole);
  const nextActive = typeof body.isActive === 'boolean' ? (body.isActive ? 1 : 0) : Number(existing.is_active);
  const nextHash =
    body.newPassword && body.newPassword.length >= 8
      ? hashPassword(body.newPassword)
      : String(existing.password_hash);

  db.prepare(
    `UPDATE admin_profiles SET full_name = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?`
  ).run(body.fullName ?? String(existing.full_name), nextRole, nextActive, nextHash, id);

  logActivity(req.admin!.id, req.admin!.email, 'update', 'admin_profile', id, `Updated permissions/status for ${String(existing.email)}`);
  res.json({
    id,
    email: String(existing.email),
    fullName: body.fullName ?? String(existing.full_name),
    role: nextRole,
    isActive: nextActive === 1,
    lastLoginAt: existing.last_login_at ? String(existing.last_login_at) : null,
    createdAt: String(existing.created_at),
  });
});

app.delete('/api/admin/users/:id', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.admin!.id) {
    res.status(400).json({ error: 'You cannot delete your own active account' });
    return;
  }
  const existing = db.prepare('SELECT email FROM admin_profiles WHERE id = ?').get(id) as { email: string } | undefined;
  db.prepare('DELETE FROM admin_profiles WHERE id = ?').run(id);
  logActivity(req.admin!.id, req.admin!.email, 'delete', 'admin_profile', id, `Removed administrator ${existing?.email || id}`);
  res.json({ ok: true });
});

app.get('/api/admin/activity-logs', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 100').all() as Record<string, unknown>[];
  res.json(
    rows.map((l) => ({
      id: Number(l.id),
      adminId: l.admin_id ? Number(l.admin_id) : null,
      adminEmail: String(l.admin_email),
      action: String(l.action),
      entityType: String(l.entity_type),
      entityId: String(l.entity_id || ''),
      details: String(l.details || ''),
      createdAt: String(l.created_at),
    }))
  );
});

// Ensure Express API errors (e.g. PayloadTooLargeError, malformed JSON) always return JSON
app.use('/api', (err: { status?: number; type?: string; message?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = typeof err?.status === 'number' ? err.status : 500;
  const message =
    err?.type === 'entity.too.large'
      ? 'Uploaded file exceeds maximum allowed request size.'
      : err?.message || 'Internal server error';
  res.status(status).json({ error: message });
});

// =========================================================================
// VITE DEV / PRODUCTION STATIC ROUTING
// =========================================================================

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    const rootHtmlPath = path.resolve(process.cwd(), 'index.html');
    app.use(async (req, res, next) => {
      if (!isSpaHtmlRoute(req)) {
        next();
        return;
      }
      try {
        const template = fs.readFileSync(rootHtmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const payload = await getSocialPayloadForHtml();
        const meta = resolveShareMetaFromPayload(payload, resolveRequestOrigin(req), req.path);
        const finalHtml = injectSocialMetaIntoHtml(transformed, meta);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distHtmlPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      try {
        const template = fs.readFileSync(distHtmlPath, 'utf-8');
        const payload = await getSocialPayloadForHtml();
        const meta = resolveShareMetaFromPayload(payload, resolveRequestOrigin(req), req.path);
        const finalHtml = injectSocialMetaIntoHtml(template, meta);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(finalHtml);
      } catch {
        res.sendFile(distHtmlPath);
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Laidby Richy Studio server running on http://localhost:${PORT}`);
    if (isSupabaseConfigured()) {
      console.log(
        `Supabase connected (${getSupabaseHost()}) · Service role writes: ${
          hasSupabaseServiceRole() ? 'enabled' : 'disabled (read-only anon mode)'
        }`
      );
    }
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(() => {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        db.close();
      } catch {
        // Ignore shutdown errors
      }
      process.exit(0);
    });
    setTimeout(() => {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      } catch {
        // Ignore
      }
      process.exit(0);
    }, 2500).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BusinessDayHours,
  CeoProfile,
  GalleryImage,
  HeroSlide,
  NavLinkItem,
  PageExtras,
  PageSection,
  PublicSitePayload,
  ServiceCategory,
  ServiceItem,
  SiteSettings,
  TikTokVideo,
  TrainingProgram,
  TrendingStyle,
} from '../src/types/cms.ts';

export const SUPABASE_MEDIA_BUCKET = 'studio-media';

export function normalizeSupabaseUrl(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const resolvedUrl = normalizeSupabaseUrl(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
);
const resolvedAnonKey = String(
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
).trim();
const resolvedServiceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

export const supabaseAnon: SupabaseClient | null =
  resolvedUrl && resolvedAnonKey
    ? createClient(resolvedUrl, resolvedAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export const supabaseAdmin: SupabaseClient | null =
  resolvedUrl && resolvedServiceRoleKey
    ? createClient(resolvedUrl, resolvedServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseAnon);
}

export function hasSupabaseServiceRole(): boolean {
  return Boolean(supabaseAdmin);
}

export function getSupabaseHost(): string {
  if (!resolvedUrl) return '';
  try {
    return new URL(resolvedUrl).hostname;
  } catch {
    return '';
  }
}

export function getSupabasePublicUrl(): string {
  return resolvedUrl;
}

function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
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

const DEFAULT_NAV: NavLinkItem[] = [
  { label: 'Home', to: '/', slug: 'home', isEnabled: true },
  { label: 'About', to: '/about', slug: 'about', isEnabled: true },
  { label: 'Services', to: '/services', slug: 'services', isEnabled: true },
  { label: 'Training', to: '/training', slug: 'training', isEnabled: true },
  { label: 'Gallery', to: '/gallery', slug: 'gallery', isEnabled: true },
  { label: 'Videos', to: '/videos', slug: 'videos', isEnabled: true },
  { label: 'Contact', to: '/contact', slug: 'contact', isEnabled: true },
];

function mapPgSettingsRow(row: Record<string, unknown>): SiteSettings {
  const parsedNav = parseJsonField<NavLinkItem[]>(row.nav_links_json, DEFAULT_NAV);
  const parsedHours = parseJsonField<BusinessDayHours[]>(
    row.business_hours_json,
    DEFAULT_BUSINESS_HOURS
  );

  return {
    id: Number(row.id),
    businessName: String(row.business_name),
    description: String(row.description),
    telephone: String(row.telephone),
    whatsapp: String(row.whatsapp),
    whatsappDefaultMsg: String(row.whatsapp_default_msg || ''),
    whatsappAppointmentMsg: String(row.whatsapp_appointment_msg),
    whatsappTrainingMsg: String(row.whatsapp_training_msg),
    whatsappServiceTemplate: String(row.whatsapp_service_template || ''),
    whatsappStyleTemplate: String(row.whatsapp_style_template || ''),
    location: String(row.location),
    email: String(row.email || ''),
    instagramUrl: String(row.instagram_url),
    tiktokUrl: String(row.tiktok_url),
    snapchatUsername: String(row.snapchat_username),
    additionalSocials: parseJsonField(row.additional_socials_json, []),
    navLinks: Array.isArray(parsedNav) && parsedNav.length > 0 ? parsedNav : DEFAULT_NAV,
    globalCtaLabel: String(row.global_cta_label || 'Book Appointment'),
    globalCtaLink: String(row.global_cta_link || 'whatsapp-appointment'),
    mainLogoUrl: String(row.main_logo_url),
    altLogoUrl: String(row.alt_logo_url || ''),
    faviconUrl: String(row.favicon_url),
    brandColors: parseJsonField(row.brand_colors_json, {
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
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgHeroRow(row: Record<string, unknown>): HeroSlide {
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
    isDefault: Boolean(row.is_default),
    isEnabled: Boolean(row.is_enabled),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    hasUnpublishedDraft: false,
    draftContent: null,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgPageRow(row: Record<string, unknown>): PageSection {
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
    isEnabled: Boolean(row.is_enabled),
    status: String(row.status) as PageSection['status'],
    displayOrder: Number(row.display_order || 0),
    hasUnpublishedDraft: false,
    draftContent: null,
    extras: parseJsonField<PageExtras>(row.extras_json, {}),
    updatedAt: String(row.updated_at || ''),
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

function mapPgCategoryRow(row: Record<string, unknown>): ServiceCategory {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ''),
    displayOrder: Number(row.display_order || 0),
    isEnabled: Boolean(row.is_enabled),
    createdAt: String(row.created_at || ''),
  };
}

function mapPgServiceRow(
  row: Record<string, unknown>,
  catMap: Map<number, string>
): ServiceItem {
  const showPrice = Boolean(row.show_price);
  const categoryId = Number(row.category_id);
  return {
    id: Number(row.id),
    categoryId,
    categoryName: catMap.get(categoryId) || undefined,
    slug: String(row.slug || ''),
    name: String(row.name),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    price: showPrice ? String(row.price || '') : '',
    showPrice,
    whatsappMessage: String(row.whatsapp_message || ''),
    showOnHome: row.show_on_home === undefined ? true : Boolean(row.show_on_home),
    homeOrder: Number(row.home_order || 0),
    isFeatured: Boolean(row.is_featured),
    isEnabled: Boolean(row.is_enabled),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgTrendingRow(row: Record<string, unknown>): TrendingStyle {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ''),
    category: String(row.category),
    imageUrl: String(row.image_url || ''),
    linkUrl: String(row.link_url || ''),
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgCeoRow(row: Record<string, unknown>): CeoProfile {
  return {
    id: Number(row.id),
    sectionHeading: String(row.section_heading),
    fullName: String(row.full_name || ''),
    title: String(row.title || 'Founder & CEO'),
    introCopy: String(row.intro_copy || ''),
    bio: String(row.bio || ''),
    statement: String(row.statement || ''),
    showStatement: row.show_statement === undefined ? true : Boolean(row.show_statement),
    imageUrl: String(row.image_url || ''),
    isEnabled: Boolean(row.is_enabled),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 1),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgGalleryRow(row: Record<string, unknown>): GalleryImage {
  const mediaType = String(row.media_type || 'image') === 'video' ? 'video' : 'image';
  const rawProvider = String(row.storage_provider || 'supabase');
  const storageProvider: GalleryImage['storageProvider'] =
    rawProvider === 'local' ? 'local' : rawProvider === 'external' ? 'external' : 'supabase';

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
    isFeatured: Boolean(row.is_featured),
    showOnHome: row.show_on_home === undefined ? true : Boolean(row.show_on_home),
    homeOrder: Number(row.home_order || 0),
    isPublished: Boolean(row.is_published),
    isPlaceholder: Boolean(row.is_placeholder),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgTrainingRow(row: Record<string, unknown>): TrainingProgram {
  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPgTikTokRow(row: Record<string, unknown>): TikTokVideo {
  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    videoUrl: String(row.video_url),
    videoId: String(row.video_id || ''),
    thumbnailUrl: String(row.thumbnail_url || ''),
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

export async function fetchPublicSiteFromSupabase(): Promise<PublicSitePayload | null> {
  const client = supabaseAdmin || supabaseAnon;
  if (!client) return null;

  const [
    settingsRes,
    heroRes,
    pagesRes,
    catsRes,
    servicesRes,
    trendingRes,
    ceoRes,
    galleryRes,
    trainingRes,
    tiktokRes,
  ] = await Promise.all([
    client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    client
      .from('hero_slides')
      .select('*')
      .eq('is_enabled', true)
      .eq('is_published', true)
      .order('is_default', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('pages')
      .select('*')
      .eq('is_enabled', true)
      .eq('status', 'published')
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('service_categories')
      .select('*')
      .eq('is_enabled', true)
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('services')
      .select('*')
      .eq('is_enabled', true)
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('trending_styles')
      .select('*')
      .eq('is_published', true)
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: false }),
    client.from('ceo_profile').select('*').eq('id', 1).maybeSingle(),
    client
      .from('gallery_images')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('id', { ascending: false }),
    client
      .from('training_programs')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('tiktok_videos')
      .select('*')
      .eq('is_published', true)
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: false }),
  ]);

  if (settingsRes.error || !settingsRes.data || pagesRes.error || !pagesRes.data?.length) {
    return null;
  }

  const categories = (catsRes.data || []).map(mapPgCategoryRow);
  const enabledCatIds = new Set(categories.map((c) => c.id));
  const catNameMap = new Map(categories.map((c) => [c.id, c.name]));

  const services = (servicesRes.data || [])
    .filter((row) => enabledCatIds.has(Number(row.category_id)))
    .map((row) => mapPgServiceRow(row, catNameMap));

  const mappedCeo = ceoRes.data ? mapPgCeoRow(ceoRes.data) : null;
  const publicCeo =
    mappedCeo &&
    mappedCeo.isEnabled &&
    mappedCeo.isPublished &&
    mappedCeo.fullName.trim().length > 0
      ? mappedCeo
      : null;

  return {
    settings: mapPgSettingsRow(settingsRes.data),
    heroSlides: (heroRes.data || []).map(mapPgHeroRow),
    pages: pagesRes.data.map(mapPgPageRow),
    categories,
    services,
    trendingStyles: (trendingRes.data || []).map(mapPgTrendingRow),
    ceoProfile: publicCeo,
    gallery: (galleryRes.data || []).map(mapPgGalleryRow),
    trainingPrograms: (trainingRes.data || []).map(mapPgTrainingRow),
    tiktokVideos: (tiktokRes.data || []).map(mapPgTikTokRow),
  };
}

export async function uploadBufferToSupabaseStorage(
  buffer: Buffer,
  objectPath: string,
  contentType: string
): Promise<{ publicUrl: string; storagePath: string } | null> {
  if (!supabaseAdmin) return null;
  const { error } = await supabaseAdmin.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(objectPath, buffer, {
      contentType,
      upsert: true,
    });
  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }
  const { data } = supabaseAdmin.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(objectPath);
  return {
    publicUrl: data.publicUrl,
    storagePath: objectPath,
  };
}

export async function deleteFromSupabaseStorage(storagePath: string): Promise<void> {
  if (!supabaseAdmin || !storagePath) return;
  await supabaseAdmin.storage.from(SUPABASE_MEDIA_BUCKET).remove([storagePath]);
}

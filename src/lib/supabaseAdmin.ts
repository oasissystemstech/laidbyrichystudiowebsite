import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ActivityLog,
  AdminOverviewStats,
  AdminProfile,
  AdminRole,
  BusinessDayHours,
  CeoProfile,
  GalleryImage,
  HeroSlide,
  HeroSlideDraft,
  MediaAsset,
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
} from '../types/cms';
import { supabase } from './supabase';

let supabaseBackendMode = false;
let currentSupabaseAdmin: AdminProfile | null = null;

export function setSupabaseBackendMode(enabled: boolean): void {
  supabaseBackendMode = enabled;
}

export function isSupabaseBackendMode(): boolean {
  return supabaseBackendMode;
}

export function setCurrentSupabaseAdmin(admin: AdminProfile | null): void {
  currentSupabaseAdmin = admin;
}

export function getCurrentSupabaseAdmin(): AdminProfile | null {
  return currentSupabaseAdmin;
}

const ALLOWED_BUCKETS: MediaBucket[] = [
  'brand',
  'website',
  'services',
  'gallery',
  'training',
  'thumbnails',
];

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

function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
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

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now().toString(36)}`
  );
}

function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseTikTokUrl(raw: string): { valid: boolean; normalizedUrl: string; videoId: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, normalizedUrl: '', videoId: '' };
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isTikTok =
      host === 'tiktok.com' ||
      host.endsWith('.tiktok.com') ||
      host === 'vt.tiktok.com' ||
      host === 'vm.tiktok.com';
    if (!isTikTok || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      return { valid: false, normalizedUrl: trimmed, videoId: '' };
    }
    const match = parsed.pathname.match(/\/(?:video|photo)\/(\d{8,25})/);
    return {
      valid: true,
      normalizedUrl: trimmed,
      videoId: match?.[1] || '',
    };
  } catch {
    return { valid: false, normalizedUrl: trimmed, videoId: '' };
  }
}

async function fetchTikTokOembedClient(
  videoUrl: string,
  fallbackVideoId = ''
): Promise<{ title?: string; thumbnailUrl?: string; videoId?: string } | null> {
  try {
    const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`);
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      title?: string;
      thumbnail_url?: string;
      embed_product_id?: string;
    } | null;
    if (!data) return null;
    return {
      title: data.title,
      thumbnailUrl: data.thumbnail_url,
      videoId: data.embed_product_id || fallbackVideoId,
    };
  } catch {
    return null;
  }
}

function assertOk<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) {
    throw new Error(result.error.message || 'Database request failed');
  }
  return result.data as T;
}

async function logAdminActivity(
  action: string,
  entityType: string,
  entityId: string | number,
  details: string
): Promise<void> {
  if (!supabase || !currentSupabaseAdmin) return;
  try {
    await supabase.from('activity_logs').insert({
      admin_id: currentSupabaseAdmin.id > 0 ? currentSupabaseAdmin.id : null,
      admin_email: currentSupabaseAdmin.email,
      action,
      entity_type: entityType,
      entity_id: String(entityId),
      details,
    });
  } catch {
    // Non-blocking audit log
  }
}

function mapAdminProfileRow(row: Record<string, unknown>): AdminProfile {
  return {
    id: Number(row.id),
    email: String(row.email || ''),
    fullName: String(row.full_name || 'Studio Administrator'),
    role: row.role === 'content_admin' ? 'content_admin' : 'super_admin',
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapActivityLogRow(row: Record<string, unknown>): ActivityLog {
  return {
    id: Number(row.id),
    adminId: row.admin_id ? Number(row.admin_id) : null,
    adminEmail: String(row.admin_email || ''),
    action: String(row.action || ''),
    entityType: String(row.entity_type || ''),
    entityId: String(row.entity_id || ''),
    details: String(row.details || ''),
    createdAt: String(row.created_at || ''),
  };
}

function mapSettingsRow(row: Record<string, unknown>): SiteSettings {
  const parsedNav = parseJsonField<NavLinkItem[]>(row.nav_links_json, DEFAULT_NAV);
  const parsedHours = parseJsonField<BusinessDayHours[]>(
    row.business_hours_json,
    DEFAULT_BUSINESS_HOURS
  );

  return {
    id: Number(row.id),
    businessName: String(row.business_name || ''),
    description: String(row.description || ''),
    telephone: String(row.telephone || ''),
    whatsapp: String(row.whatsapp || ''),
    whatsappDefaultMsg: String(row.whatsapp_default_msg || ''),
    whatsappAppointmentMsg: String(row.whatsapp_appointment_msg || ''),
    whatsappTrainingMsg: String(row.whatsapp_training_msg || ''),
    whatsappServiceTemplate: String(row.whatsapp_service_template || ''),
    whatsappStyleTemplate: String(row.whatsapp_style_template || ''),
    location: String(row.location || ''),
    email: String(row.email || ''),
    instagramUrl: String(row.instagram_url || ''),
    tiktokUrl: String(row.tiktok_url || ''),
    snapchatUsername: String(row.snapchat_username || ''),
    additionalSocials: parseJsonField(row.additional_socials_json, []),
    navLinks: Array.isArray(parsedNav) && parsedNav.length > 0 ? parsedNav : DEFAULT_NAV,
    globalCtaLabel: String(row.global_cta_label || 'Book Appointment'),
    globalCtaLink: String(row.global_cta_link || 'whatsapp-appointment'),
    mainLogoUrl: String(row.main_logo_url || ''),
    altLogoUrl: String(row.alt_logo_url || ''),
    faviconUrl: String(row.favicon_url || ''),
    brandColors: parseJsonField(row.brand_colors_json, {
      hotPink: '#F000A8',
      lightBlue: '#91D8F5',
      charcoal: '#29292E',
      white: '#FFFFFF',
      softGrey: '#F5F5F7',
    }),
    siteTitle: String(row.site_title || ''),
    metaDescription: String(row.meta_description || ''),
    seoKeywords: String(row.seo_keywords || ''),
    ogImageUrl: String(row.og_image_url || ''),
    footerDescription: String(row.footer_description || ''),
    copyrightText: String(row.copyright_text || ''),
    mapUrl: String(row.map_url || ''),
    mapEmbedUrl: String(row.map_embed_url || ''),
    businessHours:
      Array.isArray(parsedHours) && parsedHours.length > 0 ? parsedHours : DEFAULT_BUSINESS_HOURS,
    updatedAt: String(row.updated_at || ''),
  };
}

function mapHeroRow(row: Record<string, unknown>): HeroSlide {
  const draft = parseJsonField<HeroSlideDraft | null>(row.draft_json, null);
  return {
    id: Number(row.id),
    eyebrow: String(row.eyebrow || ''),
    headline: String(row.headline || ''),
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
    hasUnpublishedDraft: Boolean(draft),
    draftContent: draft,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPageRow(row: Record<string, unknown>): PageSection {
  const draft = parseJsonField<PageDraftContent | null>(row.draft_json, null);
  return {
    id: Number(row.id),
    slug: String(row.slug) as PageSection['slug'],
    title: String(row.title || ''),
    heading: String(row.heading || ''),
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
    status: String(row.status || 'published') as PageSection['status'],
    displayOrder: Number(row.display_order || 0),
    hasUnpublishedDraft: Boolean(draft),
    draftContent: draft,
    extras: parseJsonField<PageExtras>(row.extras_json, {}),
    updatedAt: String(row.updated_at || ''),
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

function mapCategoryRow(row: Record<string, unknown>): ServiceCategory {
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    slug: String(row.slug || ''),
    description: String(row.description || ''),
    displayOrder: Number(row.display_order || 0),
    isEnabled: Boolean(row.is_enabled),
    createdAt: String(row.created_at || ''),
  };
}

function mapServiceRow(row: Record<string, unknown>, catMap?: Map<number, string>): ServiceItem {
  const categoryId = Number(row.category_id);
  return {
    id: Number(row.id),
    categoryId,
    categoryName: catMap?.get(categoryId),
    slug: String(row.slug || ''),
    name: String(row.name || ''),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    price: String(row.price || ''),
    showPrice: Boolean(row.show_price),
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

function mapTrendingRow(row: Record<string, unknown>): TrendingStyle {
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    slug: String(row.slug || ''),
    description: String(row.description || ''),
    category: String(row.category || ''),
    imageUrl: String(row.image_url || ''),
    linkUrl: String(row.link_url || ''),
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapCeoRow(row: Record<string, unknown>): CeoProfile {
  return {
    id: Number(row.id),
    sectionHeading: String(row.section_heading || ''),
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

function mapGalleryRow(row: Record<string, unknown>): GalleryImage {
  const mediaType = String(row.media_type || 'image') === 'video' ? 'video' : 'image';
  const rawProvider = String(row.storage_provider || 'supabase');
  const storageProvider: GalleryImage['storageProvider'] =
    rawProvider === 'local' ? 'local' : rawProvider === 'external' ? 'external' : 'supabase';
  return {
    id: Number(row.id),
    title: String(row.title || ''),
    description: String(row.description || ''),
    category: String(row.category || 'Makeup'),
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

function mapMediaRow(row: Record<string, unknown>): MediaAsset {
  return {
    id: Number(row.id),
    filename: String(row.filename || ''),
    originalName: String(row.original_name || ''),
    mimeType: String(row.mime_type || ''),
    sizeBytes: Number(row.size_bytes || 0),
    bucket: String(row.bucket || 'website') as MediaBucket,
    url: String(row.url || ''),
    altText: String(row.alt_text || ''),
    uploadedBy: String(row.uploaded_by || ''),
    createdAt: String(row.created_at || ''),
  };
}

function mapTrainingRow(row: Record<string, unknown>): TrainingProgram {
  return {
    id: Number(row.id),
    title: String(row.title || ''),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapTikTokRow(row: Record<string, unknown>): TikTokVideo {
  return {
    id: Number(row.id),
    title: String(row.title || ''),
    description: String(row.description || ''),
    videoUrl: String(row.video_url || ''),
    videoId: String(row.video_id || ''),
    thumbnailUrl: String(row.thumbnail_url || ''),
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    displayOrder: Number(row.display_order || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

export async function checkSupabaseHasAdmin(): Promise<{
  hasAdmin: boolean;
  setupApplied: boolean;
}> {
  if (!supabase) return { hasAdmin: false, setupApplied: false };
  try {
    const { data, error } = await supabase.rpc('studio_has_admin');
    if (error) {
      return { hasAdmin: true, setupApplied: false };
    }
    return { hasAdmin: Boolean(data), setupApplied: true };
  } catch {
    return { hasAdmin: true, setupApplied: false };
  }
}

export async function resolveSupabaseAdminProfile(
  authUserId: string,
  _email: string
): Promise<AdminProfile | null> {
  const client = requireSupabaseClient();

  // First try secure RPC that links pre-seeded email on first verified sign-in and updates last_login_at
  const rpcRes = await client.rpc('sync_my_admin_profile');
  if (!rpcRes.error && rpcRes.data) {
    const rows = Array.isArray(rpcRes.data) ? rpcRes.data : [rpcRes.data];
    if (rows[0]) {
      return mapAdminProfileRow(rows[0] as Record<string, unknown>);
    }
  }

  // Fallback direct RLS select when auth_user_id is already linked
  const { data, error } = await client
    .from('admin_profiles')
    .select('id, email, full_name, role, is_active, last_login_at, created_at')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapAdminProfileRow(data as Record<string, unknown>);
}

export async function uploadGalleryVideoViaSupabase(
  file: File,
  bucket: MediaBucket = 'gallery'
): Promise<MediaAsset & { storageProvider: 'supabase'; storagePath: string }> {
  const client = requireSupabaseClient();
  if (file.size === 0 || file.size > 50 * 1024 * 1024) {
    throw new Error('Video file must be between 1 byte and 50 MB.');
  }

  const extFromName = (file.name.split('.').pop() || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();
  let ext = 'mp4';
  let resolvedMime = 'video/mp4';

  if (mime === 'video/webm' || extFromName === 'webm') {
    ext = 'webm';
    resolvedMime = 'video/webm';
  } else if (mime === 'video/quicktime' || extFromName === 'mov') {
    ext = 'mov';
    resolvedMime = 'video/quicktime';
  } else if (mime === 'video/mp4' || extFromName === 'mp4' || extFromName === 'm4v') {
    ext = 'mp4';
    resolvedMime = 'video/mp4';
  } else {
    throw new Error('Unsupported video format. Upload MP4, WebM, or MOV video.');
  }

  const targetBucket: MediaBucket = ALLOWED_BUCKETS.includes(bucket) ? bucket : 'gallery';
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const storagePath = `${targetBucket}/${filename}`;

  const uploadRes = await client.storage.from('studio-media').upload(storagePath, file, {
    contentType: resolvedMime,
    upsert: false,
  });
  if (uploadRes.error) {
    throw new Error(uploadRes.error.message || 'Video storage upload failed');
  }

  const { data: urlData } = client.storage.from('studio-media').getPublicUrl(storagePath);
  const publicUrl = urlData.publicUrl;
  const safeOriginal = file.name.slice(0, 140) || filename;
  const altText = safeOriginal.replace(/\.[^/.]+$/, '');
  const uploadedBy = currentSupabaseAdmin?.email || 'admin';

  const row = assertOk(
    await client
      .from('media_library')
      .insert({
        filename,
        original_name: safeOriginal,
        mime_type: resolvedMime,
        size_bytes: file.size,
        bucket: targetBucket,
        url: publicUrl,
        storage_provider: 'supabase',
        storage_path: storagePath,
        alt_text: altText,
        uploaded_by: uploadedBy,
      })
      .select()
      .single()
  ) as Record<string, unknown>;

  await logAdminActivity('upload', 'media_library', row.id as number, `Uploaded video ${safeOriginal}`);

  return {
    ...mapMediaRow(row),
    storageProvider: 'supabase',
    storagePath,
  };
}

function decodeBase64Bytes(dataBase64: string): Uint8Array {
  const clean = dataBase64.replace(/^data:image\/[a-z+]+;base64,/i, '').trim();
  if (!clean) return new Uint8Array(0);
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function fetchAdminPreviewViaSupabase(): Promise<PublicSitePayload> {
  const client = requireSupabaseClient();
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
    client.from('site_settings').select('*').eq('id', 1).single(),
    client
      .from('hero_slides')
      .select('*')
      .eq('is_enabled', true)
      .order('is_default', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('pages')
      .select('*')
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('service_categories')
      .select('*')
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('services')
      .select('*')
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('trending_styles')
      .select('*')
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: false }),
    client.from('ceo_profile').select('*').eq('id', 1).maybeSingle(),
    client
      .from('gallery_images')
      .select('*')
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: false }),
    client
      .from('training_programs')
      .select('*')
      .order('display_order', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('tiktok_videos')
      .select('*')
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('id', { ascending: false }),
  ]);

  const settingsRow = assertOk(settingsRes) as Record<string, unknown>;
  const categories = (assertOk(catsRes) as Record<string, unknown>[]).map(mapCategoryRow);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const pages = (assertOk(pagesRes) as Record<string, unknown>[]).map((r) => {
    const p = mapPageRow(r);
    return p.draftContent ? { ...p, ...p.draftContent } : p;
  });

  const heroSlides = (assertOk(heroRes) as Record<string, unknown>[]).map((r) => {
    const s = mapHeroRow(r);
    return s.draftContent ? { ...s, ...s.draftContent } : s;
  });

  const ceo = ceoRes.data ? mapCeoRow(ceoRes.data as Record<string, unknown>) : null;

  return {
    isPreview: true,
    settings: mapSettingsRow(settingsRow),
    heroSlides,
    pages,
    categories,
    services: (assertOk(servicesRes) as Record<string, unknown>[]).map((r) =>
      mapServiceRow(r, catMap)
    ),
    trendingStyles: (assertOk(trendingRes) as Record<string, unknown>[]).map(mapTrendingRow),
    ceoProfile: ceo && ceo.isEnabled ? ceo : null,
    gallery: (assertOk(galleryRes) as Record<string, unknown>[]).map(mapGalleryRow),
    trainingPrograms: (assertOk(trainingRes) as Record<string, unknown>[]).map(mapTrainingRow),
    tiktokVideos: (assertOk(tiktokRes) as Record<string, unknown>[]).map(mapTikTokRow),
  };
}

export async function supabaseAdminFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const client = requireSupabaseClient();
  const method = (options.method || 'GET').toUpperCase();
  const cleanPath = path.split('?')[0];
  const body =
    typeof options.body === 'string' && options.body
      ? (JSON.parse(options.body) as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  // AUTH: CHANGE PASSWORD
  if (cleanPath === '/api/admin/auth/change-password' && method === 'POST') {
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 8 || newPassword.length > 128) {
      throw new Error('New password must be 8–128 characters');
    }
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message || 'Unable to update password');
    }
    await logAdminActivity(
      'change_password',
      'admin_profile',
      currentSupabaseAdmin?.id || '',
      'Updated own password'
    );
    return { ok: true } as T;
  }

  // OVERVIEW
  if (cleanPath === '/api/admin/overview' && method === 'GET') {
    const [pages, services, heroSlides, trending, gallery, videos, media, training, logs] =
      await Promise.all([
        client.from('pages').select('status, is_enabled'),
        client.from('services').select('is_published, is_enabled'),
        client.from('hero_slides').select('is_published, is_enabled'),
        client.from('trending_styles').select('is_published'),
        client.from('gallery_images').select('is_published'),
        client.from('tiktok_videos').select('is_published'),
        client.from('media_library').select('id', { count: 'exact', head: true }),
        client.from('training_programs').select('is_published'),
        client.from('activity_logs').select('*').order('id', { ascending: false }).limit(12),
      ]);

    const pagesData = assertOk(pages) as { status: string; is_enabled: boolean }[];
    const servicesData = assertOk(services) as { is_published: boolean; is_enabled: boolean }[];
    const heroData = assertOk(heroSlides) as { is_published: boolean; is_enabled: boolean }[];
    const trendingData = assertOk(trending) as { is_published: boolean }[];
    const galleryData = assertOk(gallery) as { is_published: boolean }[];
    const videosData = assertOk(videos) as { is_published: boolean }[];
    const trainingData = assertOk(training) as { is_published: boolean }[];
    const logsData = (logs.data || []) as Record<string, unknown>[];

    const stats: AdminOverviewStats = {
      publishedPages: pagesData.filter((p) => p.status === 'published' && p.is_enabled).length,
      totalPages: pagesData.length,
      publishedServices: servicesData.filter((s) => s.is_published && s.is_enabled).length,
      totalServices: servicesData.length,
      publishedHeroSlides: heroData.filter((h) => h.is_published && h.is_enabled).length,
      totalHeroSlides: heroData.length,
      publishedTrending: trendingData.filter((t) => t.is_published).length,
      totalTrending: trendingData.length,
      publishedGallery: galleryData.filter((g) => g.is_published).length,
      totalGallery: galleryData.length,
      publishedVideos: videosData.filter((v) => v.is_published).length,
      totalVideos: videosData.length,
      totalMedia: media.count ?? 0,
      publishedTraining: trainingData.filter((t) => t.is_published).length,
      recentLogs: logsData.map(mapActivityLogRow),
    };
    return stats as T;
  }

  // PREVIEW
  if (cleanPath === '/api/admin/preview' && method === 'GET') {
    return (await fetchAdminPreviewViaSupabase()) as T;
  }

  // HERO SLIDES
  if (cleanPath === '/api/admin/hero-slides' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('hero_slides')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
    ) as Record<string, unknown>[];
    return rows.map(mapHeroRow) as T;
  }

  if (cleanPath === '/api/admin/hero-slides' && method === 'POST') {
    const headline = String(body.headline || '').trim();
    if (!headline) throw new Error('Hero headline is required');
    if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
      throw new Error('Invalid hero image URL');
    }
    const existing = assertOk(
      await client
        .from('hero_slides')
        .select('display_order')
        .order('display_order', { ascending: false })
        .limit(1)
    ) as { display_order: number }[];
    const maxOrder = existing[0]?.display_order || 0;

    if (body.isDefault) {
      await client.from('hero_slides').update({ is_default: false }).neq('id', -1);
    }

    const row = assertOk(
      await client
        .from('hero_slides')
        .insert({
          eyebrow: String(body.eyebrow || ''),
          headline,
          supporting_text: String(body.supportingText || ''),
          image_url: String(body.imageUrl || ''),
          cta_primary_label: String(body.ctaPrimaryLabel || 'BOOK AN APPOINTMENT'),
          cta_primary_link: String(body.ctaPrimaryLink || 'whatsapp-appointment'),
          cta_secondary_label: String(body.ctaSecondaryLabel || 'EXPLORE OUR SERVICES'),
          cta_secondary_link: String(body.ctaSecondaryLink || '/services'),
          is_default: Boolean(body.isDefault),
          is_enabled: body.isEnabled !== false,
          is_published: Boolean(body.isPublished),
          display_order: maxOrder + 1,
          draft_json: null,
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity('create', 'hero_slide', row.id as number, `Added hero slide "${headline}"`);
    return mapHeroRow(row) as T;
  }

  if (cleanPath === '/api/admin/hero-slides/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('hero_slides').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'hero_slide', 'batch', 'Reordered hero slides');
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/admin/hero-slides/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existingRow = assertOk(
        await client.from('hero_slides').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const existing = mapHeroRow(existingRow);

      if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
        throw new Error('Invalid hero image URL');
      }

      const nextContent: HeroSlideDraft = {
        eyebrow: (body.eyebrow as string | undefined) ?? existing.eyebrow,
        headline: (body.headline as string | undefined) ?? existing.headline,
        supportingText: (body.supportingText as string | undefined) ?? existing.supportingText,
        imageUrl: (body.imageUrl as string | undefined) ?? existing.imageUrl,
        ctaPrimaryLabel: (body.ctaPrimaryLabel as string | undefined) ?? existing.ctaPrimaryLabel,
        ctaPrimaryLink: (body.ctaPrimaryLink as string | undefined) ?? existing.ctaPrimaryLink,
        ctaSecondaryLabel:
          (body.ctaSecondaryLabel as string | undefined) ?? existing.ctaSecondaryLabel,
        ctaSecondaryLink: (body.ctaSecondaryLink as string | undefined) ?? existing.ctaSecondaryLink,
      };
      const nextDefault =
        typeof body.isDefault === 'boolean' ? body.isDefault : existing.isDefault;
      const nextEnabled =
        typeof body.isEnabled === 'boolean' ? body.isEnabled : existing.isEnabled;

      if (nextDefault) {
        await client.from('hero_slides').update({ is_default: false }).neq('id', id);
      }

      const mode = body.mode as string | undefined;
      let updatePayload: Record<string, unknown>;
      if (mode === 'draft') {
        updatePayload = {
          draft_json: nextContent,
          is_default: nextDefault,
          is_enabled: nextEnabled,
        };
        await logAdminActivity('save_draft', 'hero_slide', id, `Saved draft for hero slide #${id}`);
      } else if (mode === 'unpublish') {
        updatePayload = {
          is_published: false,
          is_default: nextDefault,
          is_enabled: nextEnabled,
        };
        await logAdminActivity('unpublish', 'hero_slide', id, `Unpublished hero slide #${id}`);
      } else if (mode === 'discard-draft') {
        updatePayload = { draft_json: null };
        await logAdminActivity(
          'discard_draft',
          'hero_slide',
          id,
          `Discarded draft for hero slide #${id}`
        );
      } else {
        const nextPublished =
          mode === 'publish'
            ? true
            : typeof body.isPublished === 'boolean'
            ? body.isPublished
            : existing.isPublished;
        updatePayload = {
          eyebrow: nextContent.eyebrow,
          headline: nextContent.headline,
          supporting_text: nextContent.supportingText,
          image_url: nextContent.imageUrl,
          cta_primary_label: nextContent.ctaPrimaryLabel,
          cta_primary_link: nextContent.ctaPrimaryLink,
          cta_secondary_label: nextContent.ctaSecondaryLabel,
          cta_secondary_link: nextContent.ctaSecondaryLink,
          is_default: nextDefault,
          is_enabled: nextEnabled,
          is_published: nextPublished,
          draft_json: null,
        };
        await logAdminActivity(
          'update',
          'hero_slide',
          id,
          `Updated hero slide "${nextContent.headline}"`
        );
      }

      const updated = assertOk(
        await client.from('hero_slides').update(updatePayload).eq('id', id).select().single()
      ) as Record<string, unknown>;
      return mapHeroRow(updated) as T;
    }

    if (method === 'DELETE') {
      const countRes = await client.from('hero_slides').select('id', { count: 'exact', head: true });
      if ((countRes.count ?? 0) <= 1) {
        throw new Error('Keep at least one hero slide in the database');
      }
      assertOk(await client.from('hero_slides').delete().eq('id', id));
      await logAdminActivity('delete', 'hero_slide', id, `Deleted hero slide #${id}`);
      return { ok: true } as T;
    }
  }

  // PAGES
  if (cleanPath === '/api/admin/pages' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('pages')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
    ) as Record<string, unknown>[];
    return rows.map(mapPageRow) as T;
  }

  if (cleanPath.startsWith('/api/admin/pages/') && method === 'PUT') {
    const slug = decodeURIComponent(cleanPath.split('/').pop() || '');
    const existingRow = assertOk(
      await client.from('pages').select('*').eq('slug', slug).single()
    ) as Record<string, unknown>;
    const existing = mapPageRow(existingRow);

    if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
      throw new Error('Invalid image URL');
    }

    const nextExtras: PageExtras = body.extras
      ? { ...existing.extras, ...(body.extras as PageExtras) }
      : existing.extras;
    const nextContent: PageDraftContent = {
      title: (body.title as string | undefined) ?? existing.title,
      heading: (body.heading as string | undefined) ?? existing.heading,
      subheading: (body.subheading as string | undefined) ?? existing.subheading,
      body: (body.body as string | undefined) ?? existing.body,
      ctaPrimaryLabel: (body.ctaPrimaryLabel as string | undefined) ?? existing.ctaPrimaryLabel,
      ctaPrimaryLink: (body.ctaPrimaryLink as string | undefined) ?? existing.ctaPrimaryLink,
      ctaSecondaryLabel:
        (body.ctaSecondaryLabel as string | undefined) ?? existing.ctaSecondaryLabel,
      ctaSecondaryLink: (body.ctaSecondaryLink as string | undefined) ?? existing.ctaSecondaryLink,
      imageUrl: (body.imageUrl as string | undefined) ?? existing.imageUrl,
      seoTitle: (body.seoTitle as string | undefined) ?? existing.seoTitle,
      seoDescription: (body.seoDescription as string | undefined) ?? existing.seoDescription,
      extras: nextExtras,
    };
    const nextEnabled =
      typeof body.isEnabled === 'boolean' ? body.isEnabled : existing.isEnabled;
    const nextOrder =
      typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder;

    const mode = body.mode as string | undefined;
    let updatePayload: Record<string, unknown>;
    if (mode === 'draft') {
      updatePayload = {
        draft_json: nextContent,
        is_enabled: nextEnabled,
        display_order: nextOrder,
      };
      await logAdminActivity('save_draft', 'page', slug, `Saved draft for ${slug} page`);
    } else if (mode === 'unpublish') {
      updatePayload = {
        status: 'draft',
        is_enabled: nextEnabled,
        display_order: nextOrder,
      };
      await logAdminActivity('unpublish', 'page', slug, `Unpublished ${slug} page`);
    } else if (mode === 'discard-draft') {
      updatePayload = { draft_json: null };
      await logAdminActivity('discard_draft', 'page', slug, `Discarded draft for ${slug}`);
    } else {
      updatePayload = {
        title: nextContent.title,
        heading: nextContent.heading,
        subheading: nextContent.subheading,
        body: nextContent.body,
        cta_primary_label: nextContent.ctaPrimaryLabel,
        cta_primary_link: nextContent.ctaPrimaryLink,
        cta_secondary_label: nextContent.ctaSecondaryLabel,
        cta_secondary_link: nextContent.ctaSecondaryLink,
        image_url: nextContent.imageUrl,
        seo_title: nextContent.seoTitle,
        seo_description: nextContent.seoDescription,
        extras_json: nextExtras,
        is_enabled: nextEnabled,
        status: 'published',
        display_order: nextOrder,
        draft_json: null,
        published_at: new Date().toISOString(),
      };
      await logAdminActivity('publish', 'page', slug, `Published ${slug} page`);
    }

    const updated = assertOk(
      await client.from('pages').update(updatePayload).eq('slug', slug).select().single()
    ) as Record<string, unknown>;
    return mapPageRow(updated) as T;
  }

  // SERVICE CATEGORIES
  if (cleanPath === '/api/admin/service-categories' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('service_categories')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
    ) as Record<string, unknown>[];
    return rows.map(mapCategoryRow) as T;
  }

  if (cleanPath === '/api/admin/service-categories' && method === 'POST') {
    const name = String(body.name || '').trim();
    if (!name) throw new Error('Category name is required');
    const existing = assertOk(
      await client
        .from('service_categories')
        .select('display_order')
        .order('display_order', { ascending: false })
        .limit(1)
    ) as { display_order: number }[];
    const maxOrder = existing[0]?.display_order || 0;
    const slug = `${slugify(name)}-${Date.now().toString(36)}`;

    const row = assertOk(
      await client
        .from('service_categories')
        .insert({
          name,
          slug,
          description: String(body.description || ''),
          display_order: maxOrder + 1,
          is_enabled: body.isEnabled !== false,
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity('create', 'service_category', row.id as number, `Created category "${name}"`);
    return mapCategoryRow(row) as T;
  }

  if (cleanPath === '/api/admin/service-categories/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('service_categories').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'service_category', 'batch', 'Reordered service categories');
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/admin/service-categories/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existing = assertOk(
        await client.from('service_categories').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const updated = assertOk(
        await client
          .from('service_categories')
          .update({
            name: (body.name as string | undefined) ?? String(existing.name),
            description: (body.description as string | undefined) ?? String(existing.description),
            display_order:
              typeof body.displayOrder === 'number'
                ? body.displayOrder
                : Number(existing.display_order),
            is_enabled:
              typeof body.isEnabled === 'boolean' ? body.isEnabled : Boolean(existing.is_enabled),
          })
          .eq('id', id)
          .select()
          .single()
      ) as Record<string, unknown>;
      await logAdminActivity('update', 'service_category', id, `Updated category #${id}`);
      return mapCategoryRow(updated) as T;
    }

    if (method === 'DELETE') {
      const countRes = await client
        .from('services')
        .select('id', { count: 'exact', head: true })
        .eq('category_id', id);
      if ((countRes.count ?? 0) > 0) {
        throw new Error('Move or delete services inside this category before deleting it');
      }
      assertOk(await client.from('service_categories').delete().eq('id', id));
      await logAdminActivity('delete', 'service_category', id, `Deleted category #${id}`);
      return { ok: true } as T;
    }
  }

  // SERVICES
  if (cleanPath === '/api/admin/services' && method === 'GET') {
    const [svcRes, catRes] = await Promise.all([
      client
        .from('services')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: true }),
      client.from('service_categories').select('id, name'),
    ]);
    const catMap = new Map(
      ((catRes.data || []) as { id: number; name: string }[]).map((c) => [Number(c.id), c.name])
    );
    const rows = assertOk(svcRes) as Record<string, unknown>[];
    return rows.map((r) => mapServiceRow(r, catMap)) as T;
  }

  if (cleanPath === '/api/admin/services' && method === 'POST') {
    const name = String(body.name || '').trim();
    const categoryId = Number(body.categoryId);
    if (!name || !categoryId) throw new Error('Service name and category are required');
    if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
      throw new Error('Invalid image URL');
    }

    const [catRes, maxOrderRes, maxHomeRes] = await Promise.all([
      client.from('service_categories').select('id, name').eq('id', categoryId).single(),
      client
        .from('services')
        .select('display_order')
        .eq('category_id', categoryId)
        .order('display_order', { ascending: false })
        .limit(1),
      client
        .from('services')
        .select('home_order')
        .eq('show_on_home', true)
        .order('home_order', { ascending: false })
        .limit(1),
    ]);

    const maxOrder = ((maxOrderRes.data || [])[0] as { display_order?: number } | undefined)
      ?.display_order || 0;
    const maxHome = ((maxHomeRes.data || [])[0] as { home_order?: number } | undefined)
      ?.home_order || 0;
    const showOnHome = body.showOnHome === true;
    const homeOrder = showOnHome
      ? typeof body.homeOrder === 'number' && body.homeOrder > 0
        ? body.homeOrder
        : maxHome + 1
      : 0;
    const slug = `${slugify(String(body.slug || name))}-${Date.now().toString(36)}`;

    const row = assertOk(
      await client
        .from('services')
        .insert({
          category_id: categoryId,
          slug,
          name,
          description: String(body.description || ''),
          image_url: String(body.imageUrl || ''),
          price: String(body.price || ''),
          show_price: Boolean(body.showPrice),
          whatsapp_message: String(body.whatsappMessage || ''),
          show_on_home: showOnHome,
          home_order: homeOrder,
          is_featured: Boolean(body.isFeatured),
          is_enabled: body.isEnabled !== false,
          is_published: body.isPublished !== false,
          display_order: maxOrder + 1,
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    const catMap = new Map<number, string>();
    if (catRes.data) catMap.set(categoryId, String(catRes.data.name));
    await logAdminActivity('create', 'service', row.id as number, `Added service "${name}"`);
    return mapServiceRow(row, catMap) as T;
  }

  if (cleanPath === '/api/admin/services/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('services').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'service', 'batch', 'Reordered services');
    return { ok: true } as T;
  }

  if (cleanPath === '/api/admin/services/reorder-home' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('services').update({ home_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity(
      'reorder_home',
      'service',
      'batch',
      'Reordered homepage featured services'
    );
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/admin/services/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existingRow = assertOk(
        await client.from('services').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const existing = mapServiceRow(existingRow);

      if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
        throw new Error('Invalid image URL');
      }

      const nextShowOnHome =
        typeof body.showOnHome === 'boolean' ? body.showOnHome : existing.showOnHome;
      let nextHomeOrder =
        typeof body.homeOrder === 'number' ? body.homeOrder : existing.homeOrder;
      if (nextShowOnHome && nextHomeOrder <= 0) {
        const maxHomeRes = await client
          .from('services')
          .select('home_order')
          .eq('show_on_home', true)
          .order('home_order', { ascending: false })
          .limit(1);
        nextHomeOrder =
          (((maxHomeRes.data || [])[0] as { home_order?: number } | undefined)?.home_order || 0) +
          1;
      } else if (!nextShowOnHome) {
        nextHomeOrder = 0;
      }

      const nextCatId =
        typeof body.categoryId === 'number' ? body.categoryId : existing.categoryId;
      const updated = assertOk(
        await client
          .from('services')
          .update({
            category_id: nextCatId,
            slug: body.slug ? slugify(String(body.slug)) : existing.slug,
            name: (body.name as string | undefined) ?? existing.name,
            description: (body.description as string | undefined) ?? existing.description,
            image_url: (body.imageUrl as string | undefined) ?? existing.imageUrl,
            price: (body.price as string | undefined) ?? existing.price,
            show_price:
              typeof body.showPrice === 'boolean' ? body.showPrice : existing.showPrice,
            whatsapp_message:
              (body.whatsappMessage as string | undefined) ?? existing.whatsappMessage,
            show_on_home: nextShowOnHome,
            home_order: nextHomeOrder,
            is_featured:
              typeof body.isFeatured === 'boolean' ? body.isFeatured : existing.isFeatured,
            is_enabled: typeof body.isEnabled === 'boolean' ? body.isEnabled : existing.isEnabled,
            is_published:
              typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished,
            display_order:
              typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
          })
          .eq('id', id)
          .select()
          .single()
      ) as Record<string, unknown>;

      const catRes = await client
        .from('service_categories')
        .select('name')
        .eq('id', nextCatId)
        .maybeSingle();
      const catMap = new Map<number, string>();
      if (catRes.data) catMap.set(nextCatId, String(catRes.data.name));
      await logAdminActivity(
        'update',
        'service',
        id,
        `Updated service "${String(updated.name)}"`
      );
      return mapServiceRow(updated, catMap) as T;
    }

    if (method === 'DELETE') {
      assertOk(await client.from('services').delete().eq('id', id));
      await logAdminActivity('delete', 'service', id, `Deleted service #${id}`);
      return { ok: true } as T;
    }
  }

  // TRENDING STYLES
  if (cleanPath === '/api/admin/trending-styles' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('trending_styles')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: false })
    ) as Record<string, unknown>[];
    return rows.map(mapTrendingRow) as T;
  }

  if (cleanPath === '/api/admin/trending-styles' && method === 'POST') {
    const name = String(body.name || '').trim();
    const imageUrl = String(body.imageUrl || '').trim();
    if (!name || !imageUrl || !isSafeHttpUrl(imageUrl)) {
      throw new Error('Style name and valid image URL are required');
    }
    if (body.linkUrl && !isSafeHttpUrl(String(body.linkUrl))) {
      throw new Error('Invalid relevant link URL');
    }
    const maxRes = await client
      .from('trending_styles')
      .select('display_order')
      .order('display_order', { ascending: false })
      .limit(1);
    const maxOrder = ((maxRes.data || [])[0] as { display_order?: number } | undefined)
      ?.display_order || 0;

    const row = assertOk(
      await client
        .from('trending_styles')
        .insert({
          name,
          slug: `${slugify(name)}-${Date.now().toString(36)}`,
          description: String(body.description || ''),
          category: String(body.category || 'Trending Hairstyles'),
          image_url: imageUrl,
          link_url: String(body.linkUrl || ''),
          is_featured: Boolean(body.isFeatured),
          is_published: body.isPublished !== false,
          display_order: maxOrder + 1,
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity('create', 'trending_style', row.id as number, `Added trending style "${name}"`);
    return mapTrendingRow(row) as T;
  }

  if (cleanPath === '/api/admin/trending-styles/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('trending_styles').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'trending_style', 'batch', 'Reordered trending styles');
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/admin/trending-styles/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existingRow = assertOk(
        await client.from('trending_styles').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const existing = mapTrendingRow(existingRow);

      if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
        throw new Error('Invalid image URL');
      }
      if (body.linkUrl && !isSafeHttpUrl(String(body.linkUrl))) {
        throw new Error('Invalid relevant link URL');
      }

      const updated = assertOk(
        await client
          .from('trending_styles')
          .update({
            name: (body.name as string | undefined) ?? existing.name,
            description: (body.description as string | undefined) ?? existing.description,
            category: (body.category as string | undefined) ?? existing.category,
            image_url: (body.imageUrl as string | undefined) ?? existing.imageUrl,
            link_url: (body.linkUrl as string | undefined) ?? existing.linkUrl,
            is_featured:
              typeof body.isFeatured === 'boolean' ? body.isFeatured : existing.isFeatured,
            is_published:
              typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished,
            display_order:
              typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
          })
          .eq('id', id)
          .select()
          .single()
      ) as Record<string, unknown>;
      await logAdminActivity(
        'update',
        'trending_style',
        id,
        `Updated trending style "${String(updated.name)}"`
      );
      return mapTrendingRow(updated) as T;
    }

    if (method === 'DELETE') {
      assertOk(await client.from('trending_styles').delete().eq('id', id));
      await logAdminActivity('delete', 'trending_style', id, `Deleted trending style #${id}`);
      return { ok: true } as T;
    }
  }

  // CEO PROFILE
  if (cleanPath === '/api/admin/ceo-profile' && method === 'GET') {
    const row = assertOk(
      await client.from('ceo_profile').select('*').eq('id', 1).single()
    ) as Record<string, unknown>;
    return mapCeoRow(row) as T;
  }

  if (cleanPath === '/api/admin/ceo-profile' && method === 'PUT') {
    if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
      throw new Error('Invalid portrait URL');
    }
    const existingRow = assertOk(
      await client.from('ceo_profile').select('*').eq('id', 1).single()
    ) as Record<string, unknown>;
    const existing = mapCeoRow(existingRow);

    const nextName = (body.fullName as string | undefined) ?? existing.fullName;
    const nextPublished =
      typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished;
    if (nextPublished && !nextName.trim()) {
      throw new Error('Please enter the CEO full name before publishing publicly.');
    }

    const updated = assertOk(
      await client
        .from('ceo_profile')
        .update({
          section_heading:
            (body.sectionHeading as string | undefined) ?? existing.sectionHeading,
          full_name: nextName,
          title: (body.title as string | undefined) ?? existing.title,
          intro_copy: (body.introCopy as string | undefined) ?? existing.introCopy,
          bio: (body.bio as string | undefined) ?? existing.bio,
          statement: (body.statement as string | undefined) ?? existing.statement,
          show_statement:
            typeof body.showStatement === 'boolean' ? body.showStatement : existing.showStatement,
          image_url: (body.imageUrl as string | undefined) ?? existing.imageUrl,
          is_enabled: typeof body.isEnabled === 'boolean' ? body.isEnabled : existing.isEnabled,
          is_published: nextPublished,
          display_order:
            typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
        })
        .eq('id', 1)
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity('update', 'ceo_profile', '1', 'Updated Founder & CEO profile');
    return mapCeoRow(updated) as T;
  }

  // GALLERY
  if (cleanPath === '/api/admin/gallery' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('gallery_images')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: false })
    ) as Record<string, unknown>[];
    return rows.map(mapGalleryRow) as T;
  }

  if (cleanPath === '/api/admin/gallery' && method === 'POST') {
    const title = String(body.title || '').trim();
    const mediaType = body.mediaType === 'video' ? 'video' : 'image';
    const imageUrl = String(body.imageUrl || '').trim();
    const videoUrl = String(body.videoUrl || '').trim();
    if (!title) throw new Error('Title is required');
    if (mediaType === 'image' && (!imageUrl || !isSafeHttpUrl(imageUrl))) {
      throw new Error('Valid image URL is required');
    }
    if (mediaType === 'video' && (!videoUrl || !isSafeHttpUrl(videoUrl))) {
      throw new Error('Valid video URL is required');
    }
    if (mediaType === 'video' && imageUrl && !isSafeHttpUrl(imageUrl)) {
      throw new Error('Invalid thumbnail image URL');
    }

    const [maxOrderRes, maxHomeRes] = await Promise.all([
      client
        .from('gallery_images')
        .select('display_order')
        .order('display_order', { ascending: false })
        .limit(1),
      client
        .from('gallery_images')
        .select('home_order')
        .eq('show_on_home', true)
        .order('home_order', { ascending: false })
        .limit(1),
    ]);
    const maxOrder = ((maxOrderRes.data || [])[0] as { display_order?: number } | undefined)
      ?.display_order || 0;
    const maxHome = ((maxHomeRes.data || [])[0] as { home_order?: number } | undefined)
      ?.home_order || 0;

    const showOnHome = mediaType === 'video' ? body.showOnHome === true : body.showOnHome !== false;
    const homeOrder = showOnHome
      ? typeof body.homeOrder === 'number' && body.homeOrder > 0
        ? body.homeOrder
        : maxHome + 1
      : 0;

    const row = assertOk(
      await client
        .from('gallery_images')
        .insert({
          title,
          description: String(body.description || ''),
          category: String(body.category || 'Makeup'),
          media_type: mediaType,
          image_url: imageUrl,
          video_url: mediaType === 'video' ? videoUrl : '',
          storage_provider:
            (body.storageProvider as string | undefined) ||
            (mediaType === 'video' && !videoUrl.includes('/storage/v1/object/')
              ? 'external'
              : 'supabase'),
          storage_path: String(body.storagePath || ''),
          is_featured: Boolean(body.isFeatured),
          show_on_home: showOnHome,
          home_order: homeOrder,
          is_published: body.isPublished !== false,
          is_placeholder: false,
          display_order: maxOrder + 1,
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity(
      'create',
      'gallery_image',
      row.id as number,
      `Added gallery ${mediaType} "${title}"`
    );
    return mapGalleryRow(row) as T;
  }

  if (cleanPath === '/api/admin/gallery/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('gallery_images').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'gallery_image', 'batch', 'Reordered gallery items');
    return { ok: true } as T;
  }

  if (cleanPath === '/api/admin/gallery/reorder-home' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('gallery_images').update({ home_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity(
      'reorder_home',
      'gallery_image',
      'batch',
      'Reordered homepage gallery preview items'
    );
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/admin/gallery/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existingRow = assertOk(
        await client.from('gallery_images').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const existing = mapGalleryRow(existingRow);

      const nextMediaType =
        body.mediaType === 'video'
          ? 'video'
          : body.mediaType === 'image'
          ? 'image'
          : existing.mediaType;
      const nextImageUrl =
        body.imageUrl !== undefined ? String(body.imageUrl).trim() : existing.imageUrl;
      const nextVideoUrl =
        body.videoUrl !== undefined ? String(body.videoUrl).trim() : existing.videoUrl;

      if (nextImageUrl && !isSafeHttpUrl(nextImageUrl)) {
        throw new Error('Invalid image URL');
      }
      if (nextMediaType === 'image' && !nextImageUrl) {
        throw new Error('Image URL is required for gallery photographs');
      }
      if (nextMediaType === 'video' && (!nextVideoUrl || !isSafeHttpUrl(nextVideoUrl))) {
        throw new Error('Valid video URL is required for gallery videos');
      }

      const nextShowOnHome =
        typeof body.showOnHome === 'boolean' ? body.showOnHome : existing.showOnHome;
      let nextHomeOrder =
        typeof body.homeOrder === 'number' ? body.homeOrder : existing.homeOrder;
      if (nextShowOnHome && nextHomeOrder <= 0) {
        const maxHomeRes = await client
          .from('gallery_images')
          .select('home_order')
          .eq('show_on_home', true)
          .order('home_order', { ascending: false })
          .limit(1);
        nextHomeOrder =
          (((maxHomeRes.data || [])[0] as { home_order?: number } | undefined)?.home_order || 0) +
          1;
      } else if (!nextShowOnHome) {
        nextHomeOrder = 0;
      }

      const updated = assertOk(
        await client
          .from('gallery_images')
          .update({
            title: (body.title as string | undefined) ?? existing.title,
            description: (body.description as string | undefined) ?? existing.description,
            category: (body.category as string | undefined) ?? existing.category,
            media_type: nextMediaType,
            image_url: nextImageUrl,
            video_url: nextMediaType === 'video' ? nextVideoUrl : '',
            storage_provider:
              (body.storageProvider as string | undefined) || existing.storageProvider,
            storage_path:
              body.storagePath !== undefined ? String(body.storagePath) : existing.storagePath,
            is_featured:
              typeof body.isFeatured === 'boolean' ? body.isFeatured : existing.isFeatured,
            show_on_home: nextShowOnHome,
            home_order: nextHomeOrder,
            is_published:
              typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished,
            is_placeholder:
              typeof body.isPlaceholder === 'boolean'
                ? body.isPlaceholder
                : existing.isPlaceholder,
            display_order:
              typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
          })
          .eq('id', id)
          .select()
          .single()
      ) as Record<string, unknown>;

      await logAdminActivity(
        'update',
        'gallery_image',
        id,
        `Updated gallery ${nextMediaType} "${String(updated.title)}"`
      );
      return mapGalleryRow(updated) as T;
    }

    if (method === 'DELETE') {
      const existing = await client
        .from('gallery_images')
        .select('title, media_type, video_url, storage_provider, storage_path')
        .eq('id', id)
        .maybeSingle();
      assertOk(await client.from('gallery_images').delete().eq('id', id));

      const data = existing.data as {
        title?: string;
        media_type?: string;
        video_url?: string;
        storage_provider?: string;
        storage_path?: string;
      } | null;

      if (data?.media_type === 'video' && data.storage_provider === 'supabase' && data.storage_path) {
        await client.storage.from('studio-media').remove([data.storage_path]).catch(() => {});
        if (data.video_url) {
          await client.from('media_library').delete().eq('url', data.video_url);
        }
      }
      await logAdminActivity(
        'delete',
        'gallery_image',
        id,
        `Deleted gallery item "${data?.title || id}"`
      );
      return { ok: true } as T;
    }
  }

  // MEDIA LIBRARY
  if (cleanPath === '/api/admin/media' && method === 'GET') {
    const rows = assertOk(
      await client.from('media_library').select('*').order('id', { ascending: false })
    ) as Record<string, unknown>[];
    return rows.map(mapMediaRow) as T;
  }

  if (cleanPath === '/api/admin/media/upload' && method === 'POST') {
    const allowedMimes: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    const cleanMime = String(body.mimeType || '').toLowerCase();
    const ext = allowedMimes[cleanMime];
    if (!ext) {
      throw new Error('Unsupported file type. Upload JPG, JPEG, PNG, or WebP.');
    }

    const bytes = decodeBase64Bytes(String(body.dataBase64 || ''));
    if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
      throw new Error('Image size must be between 1 byte and 8 MB');
    }

    const rawBucket = String(body.bucket || 'website') as MediaBucket;
    const targetBucket: MediaBucket = ALLOWED_BUCKETS.includes(rawBucket) ? rawBucket : 'website';
    const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const storagePath = `${targetBucket}/${filename}`;

    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: cleanMime });
    const uploadRes = await client.storage.from('studio-media').upload(storagePath, blob, {
      contentType: cleanMime,
      upsert: false,
    });
    if (uploadRes.error) {
      throw new Error(uploadRes.error.message || 'Image storage upload failed');
    }

    const { data: urlData } = client.storage.from('studio-media').getPublicUrl(storagePath);
    const safeOriginal = String(body.originalName || filename).slice(0, 140);
    const altText = String(body.altText || safeOriginal);

    const row = assertOk(
      await client
        .from('media_library')
        .insert({
          filename,
          original_name: safeOriginal,
          mime_type: cleanMime,
          size_bytes: bytes.length,
          bucket: targetBucket,
          url: urlData.publicUrl,
          storage_provider: 'supabase',
          storage_path: storagePath,
          alt_text: altText,
          uploaded_by: currentSupabaseAdmin?.email || 'admin',
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity(
      'upload',
      'media_library',
      row.id as number,
      `Uploaded ${safeOriginal} (${targetBucket})`
    );
    return mapMediaRow(row) as T;
  }

  if (cleanPath.startsWith('/api/admin/media/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/').pop());
    const rowRes = await client.from('media_library').select('*').eq('id', id).maybeSingle();
    const row = rowRes.data as Record<string, unknown> | null;
    if (!row) throw new Error('Media item not found');

    const storagePath =
      String(row.storage_path || '') ||
      (row.bucket && row.filename ? `${String(row.bucket)}/${String(row.filename)}` : '');
    if (storagePath && String(row.storage_provider || 'supabase') === 'supabase') {
      await client.storage.from('studio-media').remove([storagePath]).catch(() => {});
    }
    assertOk(await client.from('media_library').delete().eq('id', id));
    await logAdminActivity(
      'delete',
      'media_library',
      id,
      `Deleted media asset "${String(row.original_name || id)}"`
    );
    return { ok: true } as T;
  }

  // TRAINING PROGRAMS
  if (cleanPath === '/api/admin/training' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('training_programs')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
    ) as Record<string, unknown>[];
    return rows.map(mapTrainingRow) as T;
  }

  if (cleanPath === '/api/admin/training' && method === 'POST') {
    const title = String(body.title || '').trim();
    if (!title) throw new Error('Programme title is required');
    if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
      throw new Error('Invalid image URL');
    }
    const maxRes = await client
      .from('training_programs')
      .select('display_order')
      .order('display_order', { ascending: false })
      .limit(1);
    const maxOrder = ((maxRes.data || [])[0] as { display_order?: number } | undefined)
      ?.display_order || 0;

    const row = assertOk(
      await client
        .from('training_programs')
        .insert({
          title,
          description: String(body.description || ''),
          image_url: String(body.imageUrl || ''),
          is_published: Boolean(body.isPublished),
          display_order: maxOrder + 1,
        })
        .select()
        .single()
    ) as Record<string, unknown>;
    await logAdminActivity(
      'create',
      'training_program',
      row.id as number,
      `Added training programme "${title}"`
    );
    return mapTrainingRow(row) as T;
  }

  if (cleanPath === '/api/admin/training/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('training_programs').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'training_program', 'batch', 'Reordered training programmes');
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/api/admin/training/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existingRow = assertOk(
        await client.from('training_programs').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const existing = mapTrainingRow(existingRow);
      if (body.imageUrl && !isSafeHttpUrl(String(body.imageUrl))) {
        throw new Error('Invalid image URL');
      }
      const updated = assertOk(
        await client
          .from('training_programs')
          .update({
            title: (body.title as string | undefined) ?? existing.title,
            description: (body.description as string | undefined) ?? existing.description,
            image_url: (body.imageUrl as string | undefined) ?? existing.imageUrl,
            is_published:
              typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished,
            display_order:
              typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
          })
          .eq('id', id)
          .select()
          .single()
      ) as Record<string, unknown>;
      await logAdminActivity(
        'update',
        'training_program',
        id,
        `Updated training programme "${String(updated.title)}"`
      );
      return mapTrainingRow(updated) as T;
    }
    if (method === 'DELETE') {
      assertOk(await client.from('training_programs').delete().eq('id', id));
      await logAdminActivity('delete', 'training_program', id, `Deleted training programme #${id}`);
      return { ok: true } as T;
    }
  }

  // TIKTOK VIDEOS
  if (cleanPath === '/api/admin/tiktok' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('tiktok_videos')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: false })
    ) as Record<string, unknown>[];
    return rows.map(mapTikTokRow) as T;
  }

  if (cleanPath === '/api/admin/tiktok' && method === 'POST') {
    const title = String(body.title || '').trim();
    const parsed = parseTikTokUrl(String(body.videoUrl || ''));
    if (!title) throw new Error('Video title is required');
    if (!parsed.valid) {
      throw new Error(
        'Please enter a valid TikTok URL (e.g. https://www.tiktok.com/@laidbyrichystudio/video/...)'
      );
    }
    if (body.thumbnailUrl && !isSafeHttpUrl(String(body.thumbnailUrl))) {
      throw new Error('Invalid thumbnail URL');
    }

    let videoId = parsed.videoId;
    let thumbnailUrl = String(body.thumbnailUrl || '').trim();
    if (!thumbnailUrl || !videoId) {
      const oembed = await fetchTikTokOembedClient(parsed.normalizedUrl, videoId);
      if (oembed) {
        if (!thumbnailUrl && oembed.thumbnailUrl) thumbnailUrl = oembed.thumbnailUrl;
        if (!videoId && oembed.videoId) videoId = oembed.videoId;
      }
    }

    const maxRes = await client
      .from('tiktok_videos')
      .select('display_order')
      .order('display_order', { ascending: false })
      .limit(1);
    const maxOrder = ((maxRes.data || [])[0] as { display_order?: number } | undefined)
      ?.display_order || 0;

    const row = assertOk(
      await client
        .from('tiktok_videos')
        .insert({
          title,
          description: String(body.description || ''),
          video_url: parsed.normalizedUrl,
          video_id: videoId,
          thumbnail_url: thumbnailUrl,
          is_featured: Boolean(body.isFeatured),
          is_published: body.isPublished !== false,
          display_order: maxOrder + 1,
        })
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity('create', 'tiktok_video', row.id as number, `Added TikTok video "${title}"`);
    return mapTikTokRow(row) as T;
  }

  if (cleanPath === '/api/admin/tiktok/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as number[]) : [];
    await Promise.all(
      orderedIds.map((id, idx) =>
        client.from('tiktok_videos').update({ display_order: idx + 1 }).eq('id', Number(id))
      )
    );
    await logAdminActivity('reorder', 'tiktok_video', 'batch', 'Reordered TikTok videos');
    return { ok: true } as T;
  }

  if (cleanPath.endsWith('/refresh-thumbnail') && cleanPath.startsWith('/api/admin/tiktok/') && method === 'POST') {
    const id = Number(cleanPath.split('/')[4]);
    const existingRow = assertOk(
      await client.from('tiktok_videos').select('*').eq('id', id).single()
    ) as Record<string, unknown>;
    const existing = mapTikTokRow(existingRow);
    const parsed = parseTikTokUrl(existing.videoUrl);
    const meta = await fetchTikTokOembedClient(
      parsed.normalizedUrl || existing.videoUrl,
      parsed.videoId || existing.videoId
    );
    if (!meta || (!meta.thumbnailUrl && !meta.videoId)) {
      throw new Error(
        'Could not retrieve live thumbnail from TikTok for this URL. You can upload a custom thumbnail image instead.'
      );
    }
    const updated = assertOk(
      await client
        .from('tiktok_videos')
        .update({
          thumbnail_url: meta.thumbnailUrl || existing.thumbnailUrl,
          video_id: meta.videoId || existing.videoId,
        })
        .eq('id', id)
        .select()
        .single()
    ) as Record<string, unknown>;
    await logAdminActivity(
      'refresh_thumbnail',
      'tiktok_video',
      id,
      `Refreshed TikTok thumbnail for "${existing.title}"`
    );
    return mapTikTokRow(updated) as T;
  }

  if (cleanPath.startsWith('/api/admin/tiktok/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      const existingRow = assertOk(
        await client.from('tiktok_videos').select('*').eq('id', id).single()
      ) as Record<string, unknown>;
      const existing = mapTikTokRow(existingRow);

      let nextUrl = existing.videoUrl;
      let nextVideoId = existing.videoId;
      let urlChanged = false;
      if (typeof body.videoUrl === 'string') {
        const parsed = parseTikTokUrl(body.videoUrl);
        if (!parsed.valid) throw new Error('Invalid TikTok URL');
        urlChanged = parsed.normalizedUrl !== existing.videoUrl;
        nextUrl = parsed.normalizedUrl;
        nextVideoId = parsed.videoId;
      }
      if (body.thumbnailUrl && !isSafeHttpUrl(String(body.thumbnailUrl))) {
        throw new Error('Invalid thumbnail URL');
      }
      let nextThumb =
        body.thumbnailUrl !== undefined ? String(body.thumbnailUrl).trim() : existing.thumbnailUrl;
      if ((!nextThumb || urlChanged || !nextVideoId) && body.videoUrl !== undefined) {
        const meta = await fetchTikTokOembedClient(nextUrl, nextVideoId);
        if (meta) {
          if (!nextThumb && meta.thumbnailUrl) nextThumb = meta.thumbnailUrl;
          if (!nextVideoId && meta.videoId) nextVideoId = meta.videoId;
        }
      }

      const updated = assertOk(
        await client
          .from('tiktok_videos')
          .update({
            title: (body.title as string | undefined) ?? existing.title,
            description: (body.description as string | undefined) ?? existing.description,
            video_url: nextUrl,
            video_id: nextVideoId,
            thumbnail_url: nextThumb,
            is_featured:
              typeof body.isFeatured === 'boolean' ? body.isFeatured : existing.isFeatured,
            is_published:
              typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished,
            display_order:
              typeof body.displayOrder === 'number' ? body.displayOrder : existing.displayOrder,
          })
          .eq('id', id)
          .select()
          .single()
      ) as Record<string, unknown>;
      await logAdminActivity(
        'update',
        'tiktok_video',
        id,
        `Updated TikTok video "${String(updated.title)}"`
      );
      return mapTikTokRow(updated) as T;
    }

    if (method === 'DELETE') {
      assertOk(await client.from('tiktok_videos').delete().eq('id', id));
      await logAdminActivity('delete', 'tiktok_video', id, `Deleted TikTok video #${id}`);
      return { ok: true } as T;
    }
  }

  // SITE SETTINGS
  if (cleanPath === '/api/admin/settings' && method === 'GET') {
    const row = assertOk(
      await client.from('site_settings').select('*').eq('id', 1).single()
    ) as Record<string, unknown>;
    return mapSettingsRow(row) as T;
  }

  if (cleanPath === '/api/admin/settings' && method === 'PUT') {
    const s = body as Partial<SiteSettings>;
    const urlsToCheck = [
      s.instagramUrl,
      s.tiktokUrl,
      s.mainLogoUrl,
      s.altLogoUrl,
      s.faviconUrl,
      s.ogImageUrl,
    ];
    for (const u of urlsToCheck) {
      if (u && !isSafeHttpUrl(u)) {
        throw new Error('All URLs must use http://, https://, or relative paths');
      }
    }
    for (const mapField of [s.mapUrl, s.mapEmbedUrl]) {
      if (mapField && /^(javascript|data|vbscript|ftp|file):/i.test(mapField.trim())) {
        throw new Error('Invalid Google Maps link or GPS address');
      }
    }
    if (s.email && s.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())) {
      throw new Error('Please provide a valid business email address');
    }
    if (
      s.globalCtaLink &&
      s.globalCtaLink !== 'whatsapp-appointment' &&
      s.globalCtaLink !== 'whatsapp-training' &&
      !isSafeHttpUrl(s.globalCtaLink)
    ) {
      throw new Error('Invalid global CTA link');
    }
    if (Array.isArray(s.additionalSocials)) {
      for (const item of s.additionalSocials) {
        if (item.url && !isSafeHttpUrl(item.url)) {
          throw new Error('Invalid social media URL');
        }
      }
    }
    if (Array.isArray(s.navLinks)) {
      for (const nav of s.navLinks) {
        if (nav.to && !isSafeHttpUrl(nav.to)) {
          throw new Error('Invalid navigation menu destination');
        }
      }
    }

    const currentRow = assertOk(
      await client.from('site_settings').select('*').eq('id', 1).single()
    ) as Record<string, unknown>;
    const current = mapSettingsRow(currentRow);

    const nextHours = Array.isArray(s.businessHours)
      ? s.businessHours
          .map((h) => ({
            day: String(h.day || '').trim().slice(0, 40),
            isClosed: Boolean(h.isClosed),
            openTime: String(h.openTime || '').trim().slice(0, 24),
            closeTime: String(h.closeTime || '').trim().slice(0, 24),
          }))
          .filter((h) => h.day)
      : current.businessHours;

    const updated = assertOk(
      await client
        .from('site_settings')
        .update({
          business_name: s.businessName ?? current.businessName,
          description: s.description ?? current.description,
          telephone: s.telephone ?? current.telephone,
          whatsapp: s.whatsapp ?? current.whatsapp,
          whatsapp_default_msg: s.whatsappDefaultMsg ?? current.whatsappDefaultMsg,
          whatsapp_appointment_msg: s.whatsappAppointmentMsg ?? current.whatsappAppointmentMsg,
          whatsapp_training_msg: s.whatsappTrainingMsg ?? current.whatsappTrainingMsg,
          whatsapp_service_template:
            s.whatsappServiceTemplate ?? current.whatsappServiceTemplate,
          whatsapp_style_template: s.whatsappStyleTemplate ?? current.whatsappStyleTemplate,
          location: s.location ?? current.location,
          email: s.email !== undefined ? s.email.trim() : current.email,
          instagram_url: s.instagramUrl ?? current.instagramUrl,
          tiktok_url: s.tiktokUrl ?? current.tiktokUrl,
          snapchat_username: s.snapchatUsername ?? current.snapchatUsername,
          additional_socials_json: s.additionalSocials ?? current.additionalSocials,
          nav_links_json: s.navLinks ?? current.navLinks,
          global_cta_label: s.globalCtaLabel ?? current.globalCtaLabel,
          global_cta_link: s.globalCtaLink ?? current.globalCtaLink,
          main_logo_url: s.mainLogoUrl ?? current.mainLogoUrl,
          alt_logo_url: s.altLogoUrl ?? current.altLogoUrl,
          favicon_url: s.faviconUrl ?? current.faviconUrl,
          brand_colors_json: s.brandColors ?? current.brandColors,
          site_title: s.siteTitle ?? current.siteTitle,
          meta_description: s.metaDescription ?? current.metaDescription,
          seo_keywords: s.seoKeywords ?? current.seoKeywords,
          og_image_url: s.ogImageUrl ?? current.ogImageUrl,
          footer_description: s.footerDescription ?? current.footerDescription,
          copyright_text: s.copyrightText ?? current.copyrightText,
          map_url: s.mapUrl !== undefined ? s.mapUrl.trim() : current.mapUrl,
          map_embed_url: s.mapEmbedUrl !== undefined ? s.mapEmbedUrl.trim() : current.mapEmbedUrl,
          business_hours_json: nextHours.length > 0 ? nextHours : DEFAULT_BUSINESS_HOURS,
        })
        .eq('id', 1)
        .select()
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity('update', 'site_settings', '1', 'Updated brand & website settings');
    return mapSettingsRow(updated) as T;
  }

  // ADMINISTRATOR ACCOUNTS & ACTIVITY LOGS
  if (cleanPath === '/api/admin/users' && method === 'GET') {
    const rows = assertOk(
      await client
        .from('admin_profiles')
        .select('id, email, full_name, role, is_active, last_login_at, created_at')
        .order('id', { ascending: true })
    ) as Record<string, unknown>[];
    return rows.map(mapAdminProfileRow) as T;
  }

  if (cleanPath === '/api/admin/users' && method === 'POST') {
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const cleanName = String(body.fullName || '').trim();
    const role: AdminRole = body.role === 'super_admin' ? 'super_admin' : 'content_admin';
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Valid email is required');
    }
    if (!cleanName) {
      throw new Error('Full name is required');
    }

    const row = assertOk(
      await client
        .from('admin_profiles')
        .insert({
          email: cleanEmail,
          full_name: cleanName,
          password_hash: '',
          role,
          is_active: true,
        })
        .select('id, email, full_name, role, is_active, last_login_at, created_at')
        .single()
    ) as Record<string, unknown>;

    await logAdminActivity(
      'create',
      'admin_profile',
      row.id as number,
      `Authorized ${role} account for ${cleanEmail}`
    );
    return mapAdminProfileRow(row) as T;
  }

  if (cleanPath.startsWith('/api/admin/users/')) {
    const id = Number(cleanPath.split('/').pop());
    if (method === 'PUT') {
      if (body.newPassword) {
        if (currentSupabaseAdmin && id === currentSupabaseAdmin.id) {
          const { error } = await client.auth.updateUser({
            password: String(body.newPassword),
          });
          if (error) throw new Error(error.message);
        } else {
          throw new Error(
            'To reset another administrator password on cloud hosting, ask them to use "Forgot password?" on the sign-in screen or update it in Supabase Authentication.'
          );
        }
      }

      if (currentSupabaseAdmin && id === currentSupabaseAdmin.id && body.isActive === false) {
        throw new Error('You cannot disable your own active administrator account');
      }

      const existingRow = assertOk(
        await client
          .from('admin_profiles')
          .select('id, email, full_name, role, is_active, last_login_at, created_at')
          .eq('id', id)
          .single()
      ) as Record<string, unknown>;

      const nextRole: AdminRole =
        body.role === 'super_admin' || body.role === 'content_admin'
          ? body.role
          : existingRow.role === 'content_admin'
          ? 'content_admin'
          : 'super_admin';
      const nextActive =
        typeof body.isActive === 'boolean' ? body.isActive : Boolean(existingRow.is_active);
      const nextName = (body.fullName as string | undefined) ?? String(existingRow.full_name);

      const updated = assertOk(
        await client
          .from('admin_profiles')
          .update({
            full_name: nextName,
            role: nextRole,
            is_active: nextActive,
          })
          .eq('id', id)
          .select('id, email, full_name, role, is_active, last_login_at, created_at')
          .single()
      ) as Record<string, unknown>;

      await logAdminActivity(
        'update',
        'admin_profile',
        id,
        `Updated permissions/status for ${String(existingRow.email)}`
      );
      return mapAdminProfileRow(updated) as T;
    }

    if (method === 'DELETE') {
      if (currentSupabaseAdmin && id === currentSupabaseAdmin.id) {
        throw new Error('You cannot delete your own active account');
      }
      assertOk(await client.from('admin_profiles').delete().eq('id', id));
      await logAdminActivity('delete', 'admin_profile', id, `Removed administrator #${id}`);
      return { ok: true } as T;
    }
  }

  if (cleanPath === '/api/admin/activity-logs' && method === 'GET') {
    const rows = assertOk(
      await client.from('activity_logs').select('*').order('id', { ascending: false }).limit(100)
    ) as Record<string, unknown>[];
    return rows.map(mapActivityLogRow) as T;
  }

  throw new Error(`Unsupported admin operation: ${method} ${cleanPath}`);
}

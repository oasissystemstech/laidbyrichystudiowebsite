export type AdminRole = 'super_admin' | 'content_admin';
export type ContentStatus = 'published' | 'draft';

export interface SocialLinkItem {
  label: string;
  url: string;
}

export interface NavLinkItem {
  label: string;
  to: string;
  slug: string;
  isEnabled: boolean;
}

export interface BusinessDayHours {
  day: string;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
}

export interface BrandColors {
  hotPink: string;
  lightBlue: string;
  charcoal: string;
  white: string;
  softGrey: string;
}

export interface SiteSettings {
  id: number;
  businessName: string;
  description: string;
  telephone: string;
  whatsapp: string;
  whatsappDefaultMsg: string;
  whatsappAppointmentMsg: string;
  whatsappTrainingMsg: string;
  whatsappServiceTemplate: string;
  whatsappStyleTemplate: string;
  location: string;
  email: string;
  instagramUrl: string;
  tiktokUrl: string;
  snapchatUsername: string;
  additionalSocials: SocialLinkItem[];
  navLinks: NavLinkItem[];
  globalCtaLabel: string;
  globalCtaLink: string;
  mainLogoUrl: string;
  altLogoUrl: string;
  faviconUrl: string;
  brandColors: BrandColors;
  siteTitle: string;
  metaDescription: string;
  seoKeywords: string;
  ogImageUrl: string;
  footerDescription: string;
  copyrightText: string;
  mapUrl: string;
  mapEmbedUrl: string;
  businessHours: BusinessDayHours[];
  updatedAt: string;
}

export interface HeroSlideDraft {
  eyebrow: string;
  headline: string;
  supportingText: string;
  imageUrl: string;
  ctaPrimaryLabel: string;
  ctaPrimaryLink: string;
  ctaSecondaryLabel: string;
  ctaSecondaryLink: string;
}

export interface HeroSlide extends HeroSlideDraft {
  id: number;
  isDefault: boolean;
  isEnabled: boolean;
  isPublished: boolean;
  displayOrder: number;
  hasUnpublishedDraft: boolean;
  draftContent: HeroSlideDraft | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudioPillar {
  title: string;
  description: string;
}

export interface PageExtras {
  missionTitle?: string;
  missionText?: string;
  visionTitle?: string;
  visionText?: string;
  pillars?: StudioPillar[];
  trendingEyebrow?: string;
  trendingHeading?: string;
  trendingSubheading?: string;
  promoEnabled?: boolean;
  promoEyebrow?: string;
  promoHeading?: string;
  promoBody?: string;
  promoCtaLabel?: string;
  promoCtaLink?: string;
  hoursText?: string;
  directionsNote?: string;
}

export interface PageDraftContent {
  title: string;
  heading: string;
  subheading: string;
  body: string;
  ctaPrimaryLabel: string;
  ctaPrimaryLink: string;
  ctaSecondaryLabel: string;
  ctaSecondaryLink: string;
  imageUrl: string;
  seoTitle: string;
  seoDescription: string;
  extras?: PageExtras;
}

export interface PageSection extends PageDraftContent {
  id: number;
  slug: 'home' | 'about' | 'services' | 'training' | 'gallery' | 'videos' | 'contact';
  isEnabled: boolean;
  status: ContentStatus;
  displayOrder: number;
  hasUnpublishedDraft: boolean;
  draftContent: PageDraftContent | null;
  extras: PageExtras;
  updatedAt: string;
  publishedAt: string | null;
}

export interface ServiceCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  isEnabled: boolean;
  createdAt: string;
}

export interface ServiceItem {
  id: number;
  categoryId: number;
  categoryName?: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  price: string;
  showPrice: boolean;
  whatsappMessage: string;
  showOnHome: boolean;
  homeOrder: number;
  isFeatured: boolean;
  isEnabled: boolean;
  isPublished: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type TrendingStyleCategory =
  | 'Trending Hairstyles'
  | 'Wig Styles'
  | 'Frontal Styles'
  | 'Braiding Inspiration'
  | 'Makeup Looks'
  | 'Nail Designs'
  | 'Lash Styles'
  | 'Other Beauty Trends';

export interface TrendingStyle {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: TrendingStyleCategory | string;
  imageUrl: string;
  linkUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CeoProfile {
  id: number;
  sectionHeading: string;
  fullName: string;
  title: string;
  introCopy: string;
  bio: string;
  statement: string;
  showStatement: boolean;
  imageUrl: string;
  isEnabled: boolean;
  isPublished: boolean;
  displayOrder: number;
  updatedAt: string;
}

export type GalleryCategory =
  | 'Makeup'
  | 'Hair'
  | 'Wigs'
  | 'Braiding'
  | 'Nails'
  | 'Lashes'
  | 'Brows';

export type GalleryMediaType = 'image' | 'video';

export interface GalleryImage {
  id: number;
  title: string;
  description: string;
  category: GalleryCategory | string;
  mediaType: GalleryMediaType;
  imageUrl: string;
  videoUrl: string;
  storageProvider: 'local' | 'supabase' | 'external';
  storagePath: string;
  isFeatured: boolean;
  showOnHome: boolean;
  homeOrder: number;
  isPublished: boolean;
  isPlaceholder: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type MediaBucket =
  | 'brand'
  | 'website'
  | 'services'
  | 'gallery'
  | 'training'
  | 'thumbnails';

export interface MediaAsset {
  id: number;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  bucket: MediaBucket;
  url: string;
  altText: string;
  uploadedBy: string;
  createdAt: string;
}

export interface TrainingProgram {
  id: number;
  title: string;
  description: string;
  imageUrl: string;
  isPublished: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TikTokVideo {
  id: number;
  title: string;
  description: string;
  videoUrl: string;
  videoId: string;
  thumbnailUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProfile {
  id: number;
  email: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface ActivityLog {
  id: number;
  adminId: number | null;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface PublicSitePayload {
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  pages: PageSection[];
  categories: ServiceCategory[];
  services: ServiceItem[];
  trendingStyles: TrendingStyle[];
  ceoProfile: CeoProfile | null;
  gallery: GalleryImage[];
  trainingPrograms: TrainingProgram[];
  tiktokVideos: TikTokVideo[];
  isPreview?: boolean;
}

export interface AdminOverviewStats {
  publishedPages: number;
  totalPages: number;
  publishedServices: number;
  totalServices: number;
  publishedHeroSlides: number;
  totalHeroSlides: number;
  publishedTrending: number;
  totalTrending: number;
  publishedGallery: number;
  totalGallery: number;
  publishedVideos: number;
  totalVideos: number;
  totalMedia: number;
  publishedTraining: number;
  recentLogs: ActivityLog[];
}

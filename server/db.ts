import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'laidby_richy.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA wal_autocheckpoint = 100;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    business_name TEXT NOT NULL,
    description TEXT NOT NULL,
    telephone TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    whatsapp_appointment_msg TEXT NOT NULL,
    whatsapp_training_msg TEXT NOT NULL,
    location TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    instagram_url TEXT NOT NULL,
    tiktok_url TEXT NOT NULL,
    snapchat_username TEXT NOT NULL,
    additional_socials_json TEXT NOT NULL DEFAULT '[]',
    main_logo_url TEXT NOT NULL,
    alt_logo_url TEXT NOT NULL DEFAULT '',
    favicon_url TEXT NOT NULL,
    brand_colors_json TEXT NOT NULL,
    site_title TEXT NOT NULL,
    meta_description TEXT NOT NULL,
    seo_keywords TEXT NOT NULL,
    og_image_url TEXT NOT NULL,
    footer_description TEXT NOT NULL,
    copyright_text TEXT NOT NULL,
    map_embed_url TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    heading TEXT NOT NULL,
    subheading TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    cta_primary_label TEXT NOT NULL DEFAULT '',
    cta_primary_link TEXT NOT NULL DEFAULT '',
    cta_secondary_label TEXT NOT NULL DEFAULT '',
    cta_secondary_link TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    is_enabled INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'published',
    display_order INTEGER NOT NULL DEFAULT 0,
    draft_json TEXT DEFAULT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT DEFAULT NULL
  );

  CREATE TABLE IF NOT EXISTS service_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    price TEXT NOT NULL DEFAULT '',
    show_price INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    is_published INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gallery_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    image_url TEXT NOT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    is_placeholder INTEGER NOT NULL DEFAULT 0,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media_library (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    bucket TEXT NOT NULL,
    url TEXT NOT NULL,
    alt_text TEXT NOT NULL DEFAULT '',
    uploaded_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS training_programs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    is_published INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tiktok_videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    video_url TEXT NOT NULL,
    video_id TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('super_admin', 'content_admin')),
    is_active INTEGER NOT NULL DEFAULT 1,
    last_login_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id INTEGER DEFAULT NULL,
    admin_email TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  -- Version 2.0 tables
  CREATE TABLE IF NOT EXISTS hero_slides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eyebrow TEXT NOT NULL DEFAULT '',
    headline TEXT NOT NULL,
    supporting_text TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    cta_primary_label TEXT NOT NULL DEFAULT '',
    cta_primary_link TEXT NOT NULL DEFAULT '',
    cta_secondary_label TEXT NOT NULL DEFAULT '',
    cta_secondary_link TEXT NOT NULL DEFAULT '',
    is_default INTEGER NOT NULL DEFAULT 0,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    is_published INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    draft_json TEXT DEFAULT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS trending_styles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ceo_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    section_heading TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT 'Founder & CEO',
    intro_copy TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    statement TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    is_enabled INTEGER NOT NULL DEFAULT 1,
    is_published INTEGER NOT NULL DEFAULT 0,
    display_order INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_migrations (
    key TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_services_category ON services(category_id);
  CREATE INDEX IF NOT EXISTS idx_gallery_category ON gallery_images(category);
  CREATE INDEX IF NOT EXISTS idx_tiktok_order ON tiktok_videos(display_order);
  CREATE INDEX IF NOT EXISTS idx_trending_order ON trending_styles(display_order);
  CREATE INDEX IF NOT EXISTS idx_hero_order ON hero_slides(display_order);
  CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Incremental migrations on existing tables
ensureColumn(
  'site_settings',
  'whatsapp_default_msg',
  "TEXT NOT NULL DEFAULT 'Hello Laidby Richy Studio, I would like to make an enquiry about your services.'"
);
ensureColumn(
  'site_settings',
  'whatsapp_service_template',
  "TEXT NOT NULL DEFAULT 'Hello Laidby Richy Studio, I am interested in booking your {service} service. Kindly share your availability and booking information.'"
);
ensureColumn(
  'site_settings',
  'whatsapp_style_template',
  "TEXT NOT NULL DEFAULT 'Hello Laidby Richy Studio, I saw the {style} in your Trending Styles section and would love to enquire about getting this look.'"
);
ensureColumn('pages', 'seo_title', "TEXT NOT NULL DEFAULT ''");
ensureColumn('pages', 'seo_description', "TEXT NOT NULL DEFAULT ''");
ensureColumn('pages', 'extras_json', "TEXT NOT NULL DEFAULT '{}'");
ensureColumn('services', 'slug', "TEXT NOT NULL DEFAULT ''");
ensureColumn('services', 'whatsapp_message', "TEXT NOT NULL DEFAULT ''");
ensureColumn('services', 'show_on_home', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('services', 'home_order', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('trending_styles', 'link_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('gallery_images', 'show_on_home', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('gallery_images', 'media_type', "TEXT NOT NULL DEFAULT 'image'");
ensureColumn('gallery_images', 'video_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('gallery_images', 'storage_provider', "TEXT NOT NULL DEFAULT 'local'");
ensureColumn('gallery_images', 'storage_path', "TEXT NOT NULL DEFAULT ''");
ensureColumn('gallery_images', 'home_order', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('ceo_profile', 'show_statement', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('site_settings', 'nav_links_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('site_settings', 'global_cta_label', "TEXT NOT NULL DEFAULT 'Book Appointment'");
ensureColumn('site_settings', 'global_cta_link', "TEXT NOT NULL DEFAULT 'whatsapp-appointment'");
ensureColumn('site_settings', 'map_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('site_settings', 'business_hours_json', "TEXT NOT NULL DEFAULT '[]'");

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

export function logActivity(
  adminId: number | null,
  adminEmail: string,
  action: string,
  entityType: string,
  entityId: string | number | bigint,
  details: string
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO activity_logs (admin_id, admin_email, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(adminId, adminEmail, action, entityType, String(entityId), details, now);
}

export function seedInitialContent(): void {
  const now = new Date().toISOString();
  const logoPath = '/assets/aistudio/Glossy_Laidby_Richy_Studio_Logo_-_Removed__1__bbd9b176.png';
  const heroImg = '/src/assets/images/hero_dark_luxury_1_1796644910694.jpg';
  const heroImg2 = '/src/assets/images/hero_dark_luxury_2_1796644911497.jpg';
  const heroLightImg = '/src/assets/images/hero_beauty_editorial_1796643973194.jpg';
  const aboutImg = '/src/assets/images/about_studio_interior_1796643974827.jpg';
  const makeupImg = '/src/assets/images/service_makeup_glam_1796643975873.jpg';
  const wigImg = '/src/assets/images/service_wig_frontal_1796643974820.jpg';
  const nailsImg = '/src/assets/images/service_nails_luxury_1796644910296.jpg';
  const lashesBrowsImg = '/src/assets/images/service_lashes_brows_1796644911772.jpg';
  const trendingWigImg = '/src/assets/images/trending_editorial_wig_1796644911417.jpg';
  const trainingImg = '/src/assets/images/training_school_session_1796643975685.jpg';
  const braidsNailsImg = '/src/assets/images/gallery_braids_nails_1796643974681.jpg';

  const existingSettings = db.prepare('SELECT id FROM site_settings WHERE id = 1').get();
  if (!existingSettings) {
    db.prepare(
      `INSERT INTO site_settings (
        id, business_name, description, telephone, whatsapp,
        whatsapp_default_msg, whatsapp_appointment_msg, whatsapp_training_msg,
        whatsapp_service_template, whatsapp_style_template,
        location, email, instagram_url, tiktok_url, snapchat_username, additional_socials_json,
        main_logo_url, alt_logo_url, favicon_url, brand_colors_json,
        site_title, meta_description, seo_keywords, og_image_url,
        footer_description, copyright_text, map_embed_url, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      1,
      'Laidby Richy Studio',
      'Beauty salon and professional beauty training establishment at Weija Tetegu, Greater Accra, Ghana.',
      '0541410773',
      '+233541410773',
      'Hello Laidby Richy Studio, I would like to make an enquiry about your services.',
      'Hello Laidby Richy Studio, I would like to enquire about booking an appointment. Kindly share more information.',
      'Hello Laidby Richy Studio, I am interested in your Beauty Training School. Kindly provide more information.',
      'Hello Laidby Richy Studio, I am interested in booking your {service} service. Kindly share your availability and booking information.',
      'Hello Laidby Richy Studio, I saw the {style} in your Trending Styles section and would love to enquire about getting this look.',
      'Weija Tetegu, Greater Accra, Ghana',
      'imrichlove0883@icloud.com',
      'https://www.instagram.com/laidby_richybeautystudio?fqnt=MXN6b2MwMWU4eHdpbA==',
      'https://www.tiktok.com/@laidbyrichystudio?_r=1&_t=ZS-9ByNynGzcGN',
      'richys_bstudio',
      '[]',
      logoPath,
      logoPath,
      logoPath,
      JSON.stringify({
        hotPink: '#F000A8',
        lightBlue: '#91D8F5',
        charcoal: '#29292E',
        white: '#FFFFFF',
        softGrey: '#F5F5F7',
      }),
      'Laidby Richy Studio | Beauty Salon & Training School in Weija, Accra',
      'Where beauty meets artistry. Discover professional hair, frontal wig installations, makeup, nails, lashes, brows, and beauty training at Laidby Richy Studio in Weija Tetegu, Greater Accra.',
      'Beauty salon in Weija, Makeup artist in Weija, Wig installation in Weija, Wig making in Accra, Hair and beauty services in Accra, Beauty training in Greater Accra',
      heroImg,
      'Beauty, creativity and confidence — all in one place.',
      `© ${new Date().getFullYear()} Laidby Richy Studio. All rights reserved.`,
      '',
      now
    );
  }

  const pageCount = (db.prepare('SELECT COUNT(*) as c FROM pages').get() as { c: number }).c;
  if (pageCount === 0) {
    const pagesData = [
      {
        slug: 'home',
        title: 'Home',
        heading: 'Where Beauty Meets Your Unique Style.',
        subheading:
          'From flawless makeup and beautiful hair transformations to expert beauty services, discover a space where your beauty and individuality take centre stage.',
        body: 'DISCOVER THE ART OF BEAUTY',
        ctaPrimaryLabel: 'BOOK AN APPOINTMENT',
        ctaPrimaryLink: 'whatsapp-appointment',
        ctaSecondaryLabel: 'EXPLORE OUR SERVICES',
        ctaSecondaryLink: '/services',
        imageUrl: heroImg,
        seoTitle: 'Laidby Richy Studio | Luxury Beauty Salon & Training School in Weija, Accra',
        seoDescription:
          'Discover professional makeup, frontal wig installations, braiding, nails, lashes, brows, and beauty training at Laidby Richy Studio in Weija Tetegu, Greater Accra.',
        displayOrder: 1,
      },
      {
        slug: 'about',
        title: 'About',
        heading: 'Beauty Is An Art. Let Us Create Yours.',
        subheading: 'Weija Tetegu, Greater Accra',
        body: 'Welcome to Laidby Richy Studio, your beauty destination at Weija Tetegu. We bring together creativity, professional beauty services and a passion for helping every client look and feel their best.\n\nFrom hair transformations and flawless makeup to nails, lashes and brows, we offer a range of beauty services designed to celebrate your individual style.\n\nWhether you are preparing for a special occasion, refreshing your look or learning a new beauty skill, Laidby Richy Studio welcomes you.',
        ctaPrimaryLabel: 'Book an Appointment',
        ctaPrimaryLink: 'whatsapp-appointment',
        ctaSecondaryLabel: 'Explore Services',
        ctaSecondaryLink: '/services',
        imageUrl: aboutImg,
        seoTitle: 'About Us | Laidby Richy Studio Weija Tetegu',
        seoDescription:
          'Learn about Laidby Richy Studio in Weija Tetegu, Greater Accra — our beauty philosophy, personalized care, and creative craftsmanship.',
        displayOrder: 2,
      },
      {
        slug: 'services',
        title: 'Services',
        heading: 'Everything Beauty, All In One Place.',
        subheading:
          'Explore our range of beauty services, carefully presented to help you find the perfect treatment and style.',
        body: 'Thoughtfully tailored hair, wig artistry, makeup, and finishing treatments delivered with precision and care.',
        ctaPrimaryLabel: 'Book Appointment on WhatsApp',
        ctaPrimaryLink: 'whatsapp-appointment',
        ctaSecondaryLabel: '',
        ctaSecondaryLink: '',
        imageUrl: makeupImg,
        seoTitle: 'Beauty Services | Makeup, Wig Installations & Hair Styling – Laidby Richy Studio',
        seoDescription:
          'Professional makeup, nail services, lash extensions, semi-permanent brows, frontal installations, wig making, braiding, and sew-in services in Weija, Accra.',
        displayOrder: 3,
      },
      {
        slug: 'videos',
        title: 'Videos',
        heading: 'Watch The Beauty Come To Life.',
        subheading:
          'Get inspired by our latest beauty transformations, hairstyles, makeup artistry and behind-the-scenes moments. Explore what is happening at Laidby Richy Studio.',
        body: 'Follow our studio moments, transformations, and hair & makeup reels straight from TikTok.',
        ctaPrimaryLabel: 'Follow Us on TikTok',
        ctaPrimaryLink: 'https://www.tiktok.com/@laidbyrichystudio?_r=1&_t=ZS-9ByNynGzcGN',
        ctaSecondaryLabel: '',
        ctaSecondaryLink: '',
        imageUrl: wigImg,
        seoTitle: 'TikTok Studio Videos | Laidby Richy Studio',
        seoDescription:
          'Watch hair transformations, frontal installations, makeup looks, and behind-the-scenes reels from Laidby Richy Studio on TikTok.',
        displayOrder: 4,
      },
      {
        slug: 'gallery',
        title: 'Gallery',
        heading: 'A Glimpse Of Our Artistry.',
        subheading:
          'Explore studio lookbook inspiration across makeup, frontal installations, wig styling, braiding, nails, lashes, and brows.',
        body: 'Actual salon client photographs uploaded by our studio team appear here dynamically.',
        ctaPrimaryLabel: 'Book Your Look',
        ctaPrimaryLink: 'whatsapp-appointment',
        ctaSecondaryLabel: '',
        ctaSecondaryLink: '',
        imageUrl: braidsNailsImg,
        seoTitle: 'Beauty Portfolio & Gallery | Laidby Richy Studio',
        seoDescription:
          'Browse makeup transformations, frontal installations, custom wigs, braids, nails, lashes, and brow work from Laidby Richy Studio.',
        displayOrder: 5,
      },
      {
        slug: 'training',
        title: 'Training',
        heading: 'Turn Your Passion For Beauty Into A Skill.',
        subheading:
          'Take your interest in beauty further. Laidby Richy Studio also offers professional beauty training for individuals looking to develop their creativity and practical skills in the beauty industry.',
        body: 'Hands-on studio guidance crafted for aspiring beauty professionals ready to refine technique, artistry, and client confidence.',
        ctaPrimaryLabel: 'Enquire About Training',
        ctaPrimaryLink: 'whatsapp-training',
        ctaSecondaryLabel: '',
        ctaSecondaryLink: '',
        imageUrl: trainingImg,
        seoTitle: 'Beauty Training School | Laidby Richy Studio Greater Accra',
        seoDescription:
          'Develop practical skills in makeup artistry, wig making, frontal customization, and hair styling at Laidby Richy Studio in Weija Tetegu.',
        displayOrder: 6,
      },
      {
        slug: 'contact',
        title: 'Contact',
        heading: 'Ready For Your Next Beauty Experience?',
        subheading:
          'We would love to hear from you. Get in touch with Laidby Richy Studio to make an appointment or enquire about our services and beauty training.',
        body: 'Weija Tetegu, Greater Accra, Ghana',
        ctaPrimaryLabel: 'Message on WhatsApp',
        ctaPrimaryLink: 'whatsapp-appointment',
        ctaSecondaryLabel: 'Call 0541410773',
        ctaSecondaryLink: 'tel:0541410773',
        imageUrl: '',
        seoTitle: 'Contact & Book Appointment | Laidby Richy Studio Weija',
        seoDescription:
          'Book an appointment or enquire about beauty training at Laidby Richy Studio in Weija Tetegu, Greater Accra. Call 0541410773 or message us on WhatsApp.',
        displayOrder: 7,
      },
    ];

    const insertPage = db.prepare(
      `INSERT INTO pages (
        slug, title, heading, subheading, body, cta_primary_label, cta_primary_link,
        cta_secondary_label, cta_secondary_link, image_url, seo_title, seo_description,
        is_enabled, status, display_order, draft_json, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', ?, NULL, ?, ?)`
    );
    for (const p of pagesData) {
      insertPage.run(
        p.slug,
        p.title,
        p.heading,
        p.subheading,
        p.body,
        p.ctaPrimaryLabel,
        p.ctaPrimaryLink,
        p.ctaSecondaryLabel,
        p.ctaSecondaryLink,
        p.imageUrl,
        p.seoTitle,
        p.seoDescription,
        p.displayOrder,
        now,
        now
      );
    }
  }

  // Ensure global navigation links default is populated when empty
  const settingsNavCheck = db
    .prepare('SELECT nav_links_json FROM site_settings WHERE id = 1')
    .get() as { nav_links_json?: string } | undefined;
  if (settingsNavCheck && (!settingsNavCheck.nav_links_json || settingsNavCheck.nav_links_json === '[]')) {
    const defaultNavLinks = [
      { label: 'Home', to: '/', slug: 'home', isEnabled: true },
      { label: 'About', to: '/about', slug: 'about', isEnabled: true },
      { label: 'Services', to: '/services', slug: 'services', isEnabled: true },
      { label: 'Training', to: '/training', slug: 'training', isEnabled: true },
      { label: 'Gallery', to: '/gallery', slug: 'gallery', isEnabled: true },
      { label: 'Videos', to: '/videos', slug: 'videos', isEnabled: true },
      { label: 'Contact', to: '/contact', slug: 'contact', isEnabled: true },
    ];
    db.prepare('UPDATE site_settings SET nav_links_json = ? WHERE id = 1').run(
      JSON.stringify(defaultNavLinks)
    );
  }

  // Ensure About and Home pages have structured default extras_json when empty
  const aboutPageRow = db
    .prepare("SELECT extras_json FROM pages WHERE slug = 'about'")
    .get() as { extras_json?: string } | undefined;
  if (aboutPageRow && (!aboutPageRow.extras_json || aboutPageRow.extras_json === '{}')) {
    db.prepare("UPDATE pages SET extras_json = ? WHERE slug = 'about'").run(
      JSON.stringify({
        missionTitle: 'Our Mission',
        missionText:
          'To deliver thoughtful, confidence-inspiring beauty transformations in a warm, welcoming studio environment at Weija Tetegu.',
        visionTitle: 'Our Vision',
        visionText:
          'To be Greater Accra’s trusted beauty destination for bespoke hair, flawless makeup artistry, and practical beauty training.',
        pillars: [
          {
            title: 'Personalized Artistry',
            description:
              'Every appointment begins with understanding your features, preferences, and occasion so the finished look feels authentically yours.',
          },
          {
            title: 'Complete Beauty Under One Roof',
            description:
              'Seamless coordination across makeup artistry, frontal wig installation, braiding, nail care, lash extensions, and semi-permanent brows.',
          },
          {
            title: 'Dedicated Training Studio',
            description:
              'Alongside client services, our Beauty Training School mentors aspiring artists through practical, studio-based sessions.',
          },
        ],
      })
    );
  }

  const homePageRow = db
    .prepare("SELECT extras_json FROM pages WHERE slug = 'home'")
    .get() as { extras_json?: string } | undefined;
  if (homePageRow && (!homePageRow.extras_json || homePageRow.extras_json === '{}')) {
    db.prepare("UPDATE pages SET extras_json = ? WHERE slug = 'home'").run(
      JSON.stringify({
        trendingEyebrow: 'Lookbook Inspiration',
        trendingHeading: 'Trending Styles & Inspiration',
        trendingSubheading:
          'Explore signature wigs, frontal installs, braids, makeup looks, nail sets, and lash styles curated to inspire your next appointment.',
        promoEnabled: false,
        promoEyebrow: 'Studio Appointments',
        promoHeading: 'Ready For Your Next Transformation?',
        promoBody:
          'Reserve your salon visit or practical beauty training session directly with our Weija Tetegu team on WhatsApp.',
        promoCtaLabel: 'Message Us on WhatsApp',
        promoCtaLink: 'whatsapp-appointment',
      })
    );
  }

  // Seed up to 4 unique hero slides without overwriting existing edited slides
  const heroSlidesExisting = db
    .prepare('SELECT id, headline FROM hero_slides ORDER BY display_order ASC, id ASC')
    .all() as { id: number; headline: string }[];

  const defaultFourSlides = [
    {
      eyebrow: 'DISCOVER THE ART OF BEAUTY',
      headline: 'Where Beauty Meets Your Unique Style.',
      supportingText:
        'From flawless makeup and beautiful hair transformations to expert beauty services, discover a space where your beauty and individuality take centre stage.',
      imageUrl: heroImg,
      ctaPrimaryLabel: 'BOOK AN APPOINTMENT',
      ctaPrimaryLink: 'whatsapp-appointment',
      ctaSecondaryLabel: 'EXPLORE OUR SERVICES',
      ctaSecondaryLink: '/services',
      isDefault: 1,
      displayOrder: 1,
    },
    {
      eyebrow: 'WEIJA TETEGU · GREATER ACCRA',
      headline: 'Precision Wigs, Radiant Glam & Confidence.',
      supportingText:
        'Experience seamless HD lace frontal installations, bespoke wig making, braids, nails, lashes, and brows tailored around you.',
      imageUrl: heroImg2,
      ctaPrimaryLabel: 'BOOK AN APPOINTMENT',
      ctaPrimaryLink: 'whatsapp-appointment',
      ctaSecondaryLabel: 'VIEW TRENDING STYLES',
      ctaSecondaryLink: '#trending-styles',
      isDefault: 0,
      displayOrder: 2,
    },
    {
      eyebrow: 'SIGNATURE HAIR & WIG ARTISTRY',
      headline: 'Bespoke Frontals, Custom Units & Revamps.',
      supportingText:
        'Invisible lace melts, glueless wig customization, hand-tied ventilation, and restorative hair treatments built for effortless daily wear.',
      imageUrl: heroLightImg,
      ctaPrimaryLabel: 'BOOK HAIR & WIGS',
      ctaPrimaryLink: 'whatsapp-appointment',
      ctaSecondaryLabel: 'EXPLORE OUR GALLERY',
      ctaSecondaryLink: '/gallery',
      isDefault: 0,
      displayOrder: 3,
    },
    {
      eyebrow: 'BEAUTY TRAINING ACADEMY',
      headline: 'Learn The Craft. Master Modern Beauty.',
      supportingText:
        'Turn your creative passion into real studio expertise with hands-on training in makeup artistry, wig making, frontal customization, and styling.',
      imageUrl: trainingImg,
      ctaPrimaryLabel: 'ENQUIRE ABOUT TRAINING',
      ctaPrimaryLink: 'whatsapp-training',
      ctaSecondaryLabel: 'EXPLORE TRAINING SCHOOL',
      ctaSecondaryLink: '/training',
      isDefault: 0,
      displayOrder: 4,
    },
  ];

  if (heroSlidesExisting.length < 4) {
    const insertSlide = db.prepare(
      `INSERT INTO hero_slides (
        eyebrow, headline, supporting_text, image_url,
        cta_primary_label, cta_primary_link, cta_secondary_label, cta_secondary_link,
        is_default, is_enabled, is_published, display_order, draft_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, NULL, ?, ?)`
    );
    const existingHeadlines = new Set(heroSlidesExisting.map((s) => s.headline.trim().toLowerCase()));
    const hasDefault = heroSlidesExisting.length > 0;
    let orderCursor = heroSlidesExisting.length;
    for (const s of defaultFourSlides) {
      if (orderCursor >= 4) break;
      if (existingHeadlines.has(s.headline.trim().toLowerCase())) continue;
      orderCursor += 1;
      insertSlide.run(
        s.eyebrow,
        s.headline,
        s.supportingText,
        s.imageUrl,
        s.ctaPrimaryLabel,
        s.ctaPrimaryLink,
        s.ctaSecondaryLabel,
        s.ctaSecondaryLink,
        hasDefault ? 0 : s.isDefault,
        orderCursor,
        now,
        now
      );
    }
  }

  const catCount = (db.prepare('SELECT COUNT(*) as c FROM service_categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insertCat = db.prepare(
      `INSERT INTO service_categories (name, slug, description, display_order, is_enabled, created_at)
       VALUES (?, ?, ?, ?, 1, ?)`
    );
    const cat1 = insertCat.run(
      'Makeup & Beauty',
      'makeup-and-beauty',
      'Luminous artistry for bridal, occasion, and everyday radiance, paired with refined nail, lash, and brow care.',
      1,
      now
    );
    const cat2 = insertCat.run(
      'Hair & Wig Services',
      'hair-and-wig-services',
      'Precision frontal installations, bespoke wig making, glueless customization, revamps, and hair ventilation.',
      2,
      now
    );
    const cat3 = insertCat.run(
      'Hair Styling',
      'hair-styling',
      'Neat, protective braiding and seamless sew-in styling tailored to your look and comfort.',
      3,
      now
    );

    const insertService = db.prepare(
      `INSERT INTO services (
        category_id, slug, name, description, image_url, price, show_price,
        is_featured, is_enabled, is_published, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, '', 0, ?, 1, 1, ?, ?, ?)`
    );

    const makeupServices = [
      {
        name: 'Professional Makeup',
        desc: 'Soft glam, editorial, and occasion makeup tailored to enhance your natural features with a lasting finish.',
        img: makeupImg,
        featured: 1,
      },
      {
        name: 'Nail Services',
        desc: 'Clean manicure care, extensions, and custom polish artistry crafted for effortless elegance.',
        img: nailsImg,
        featured: 1,
      },
      {
        name: 'Lash Extensions',
        desc: 'Lightweight, custom-mapped lash sets from subtle classic definition to fuller expressive volume.',
        img: lashesBrowsImg,
        featured: 0,
      },
      {
        name: 'Semi-Permanent Brows',
        desc: 'Balanced, natural-looking brow shaping and semi-permanent definition framed to your facial structure.',
        img: lashesBrowsImg,
        featured: 0,
      },
    ];
    makeupServices.forEach((s, idx) =>
      insertService.run(
        cat1.lastInsertRowid,
        slugify(s.name),
        s.name,
        s.desc,
        s.img,
        s.featured,
        idx + 1,
        now,
        now
      )
    );

    const wigServices = [
      {
        name: 'Frontal Installation',
        desc: 'Seamless lace melting, natural hairline sculpting, and polished styling designed for confident wear.',
        img: wigImg,
        featured: 1,
      },
      {
        name: 'Wig Making',
        desc: 'Custom-measured wig construction built for comfort, natural movement, and lasting quality.',
        img: trendingWigImg,
        featured: 1,
      },
      {
        name: 'Glueless Customization',
        desc: 'Ready-to-wear customized units with bleached knots, plucked hairlines, and secure elastic fit.',
        img: heroLightImg,
        featured: 0,
      },
      {
        name: 'Hair Revamp & Treatment',
        desc: 'Deep cleansing, restorative conditioning, lace maintenance, and restyling to revive treasured units.',
        img: aboutImg,
        featured: 0,
      },
      {
        name: 'Hair Ventilation',
        desc: 'Delicate hand-knotted ventilation work to restore or customize closures, frontals, and hairlines.',
        img: wigImg,
        featured: 0,
      },
    ];
    wigServices.forEach((s, idx) =>
      insertService.run(
        cat2.lastInsertRowid,
        slugify(s.name),
        s.name,
        s.desc,
        s.img,
        s.featured,
        idx + 1,
        now,
        now
      )
    );

    const stylingServices = [
      {
        name: 'Braiding Services',
        desc: 'Neat knotless braids, twists, and protective styles executed with care for scalp comfort.',
        img: braidsNailsImg,
        featured: 1,
      },
      {
        name: 'Sew-In Services',
        desc: 'Flat, secure weaves and closure sew-ins styled for natural volume and smooth blending.',
        img: heroImg,
        featured: 0,
      },
    ];
    stylingServices.forEach((s, idx) =>
      insertService.run(
        cat3.lastInsertRowid,
        slugify(s.name),
        s.name,
        s.desc,
        s.img,
        s.featured,
        idx + 1,
        now,
        now
      )
    );
  }

  // Ensure existing services have slugs, default tailored WhatsApp booking messages, and updated specific imagery where safe
  const defaultServiceMessages: Record<string, string> = {
    'Professional Makeup':
      'Hello, I would like to book a Professional Makeup appointment. Kindly share your available dates and pricing.',
    'Nail Services':
      'Hello, I would like to book a Nail Service appointment. Kindly share your available options and pricing.',
    'Lash Extensions':
      'Hello, I am interested in booking a Lash Extensions session. Please let me know your availability and styling options.',
    'Semi-Permanent Brows':
      'Hello, I would like to enquire about Semi-Permanent Brows. Kindly share your available dates and booking information.',
    'Frontal Installation':
      'Hello, I am interested in booking a Frontal Installation. Please share your available dates and booking information.',
    'Wig Making':
      'Hello, I would like to enquire about your Wig Making service. Kindly provide more information about your options and pricing.',
    'Glueless Customization':
      'Hello, I am interested in your Glueless Customization service. Kindly share turnaround times and booking info.',
    'Hair Revamp & Treatment':
      'Hello, I am interested in booking a Hair Revamp & Treatment session. Please share the available treatment options and prices.',
    'Hair Ventilation':
      'Hello, I would like to enquire about Hair Ventilation for my wig unit. Please share more details.',
    'Braiding Services':
      'Hello, I am interested in booking a Braiding or Sew-in appointment. Please share your available styles, dates, and pricing.',
    'Braiding & Sew-in Services':
      'Hello, I am interested in booking a Braiding or Sew-in appointment. Please share your available styles, dates, and pricing.',
    'Sew-In Services':
      'Hello, I would like to book a Sew-In Services appointment. Kindly share your availability and pricing details.',
  };

  const existingServices = db
    .prepare('SELECT id, name, slug, image_url, whatsapp_message FROM services')
    .all() as { id: number; name: string; slug: string; image_url: string; whatsapp_message: string }[];
  const usedSlugs = new Set(existingServices.map((s) => s.slug).filter(Boolean));
  for (const svc of existingServices) {
    if (!svc.slug) {
      let candidate = slugify(svc.name);
      if (usedSlugs.has(candidate)) {
        candidate = `${candidate}-${svc.id}`;
      }
      usedSlugs.add(candidate);
      db.prepare('UPDATE services SET slug = ? WHERE id = ?').run(candidate, svc.id);
    }
    if (!svc.whatsapp_message) {
      const msg =
        defaultServiceMessages[svc.name] ||
        `Hello, I am interested in booking your ${svc.name} service. Kindly share your available dates and booking information.`;
      db.prepare('UPDATE services SET whatsapp_message = ? WHERE id = ?').run(msg, svc.id);
    }
    if (svc.name === 'Nail Services' && svc.image_url === braidsNailsImg) {
      db.prepare('UPDATE services SET image_url = ? WHERE id = ?').run(nailsImg, svc.id);
    }
    if (
      (svc.name === 'Lash Extensions' || svc.name === 'Semi-Permanent Brows') &&
      (svc.image_url === makeupImg || svc.image_url === heroLightImg)
    ) {
      db.prepare('UPDATE services SET image_url = ? WHERE id = ?').run(lashesBrowsImg, svc.id);
    }
  }

  // One-time migration for v2.2: 6 featured homepage services, official email, and official business hours
  const migrationV22 = db
    .prepare("SELECT key FROM app_migrations WHERE key = 'v2_2_services_contact_refinement'")
    .get();
  if (!migrationV22) {
    const defaultHours = [
      { day: 'Monday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
      { day: 'Tuesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
      { day: 'Wednesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
      { day: 'Thursday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
      { day: 'Friday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
      { day: 'Saturday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
      { day: 'Sunday', isClosed: false, openTime: '1:00 PM', closeTime: '8:00 PM' },
    ];
    const currentSettingsRow = db
      .prepare('SELECT email, business_hours_json FROM site_settings WHERE id = 1')
      .get() as { email?: string; business_hours_json?: string } | undefined;

    if (currentSettingsRow) {
      if (!currentSettingsRow.email || !currentSettingsRow.email.trim()) {
        db.prepare('UPDATE site_settings SET email = ? WHERE id = 1').run('imrichlove0883@icloud.com');
      }
      if (!currentSettingsRow.business_hours_json || currentSettingsRow.business_hours_json === '[]') {
        db.prepare('UPDATE site_settings SET business_hours_json = ? WHERE id = 1').run(
          JSON.stringify(defaultHours)
        );
      }
    }

    // Rename default seeded 'Braiding Services' to 'Braiding & Sew-in Services' (keeping slug safe)
    db.prepare(
      "UPDATE services SET name = 'Braiding & Sew-in Services' WHERE slug = 'braiding-services' AND name = 'Braiding Services'"
    ).run();

    // Mark only the 6 core services for homepage display in exact configured order, keeping all 11 active on /services
    const featuredHomeOrder: { matchNames: string[]; order: number; msg: string }[] = [
      {
        matchNames: ['Professional Makeup'],
        order: 1,
        msg: defaultServiceMessages['Professional Makeup'],
      },
      {
        matchNames: ['Frontal Installation'],
        order: 2,
        msg: defaultServiceMessages['Frontal Installation'],
      },
      {
        matchNames: ['Wig Making'],
        order: 3,
        msg: defaultServiceMessages['Wig Making'],
      },
      {
        matchNames: ['Hair Revamp & Treatment'],
        order: 4,
        msg: defaultServiceMessages['Hair Revamp & Treatment'],
      },
      {
        matchNames: ['Nail Services'],
        order: 5,
        msg: defaultServiceMessages['Nail Services'],
      },
      {
        matchNames: ['Braiding & Sew-in Services', 'Braiding Services'],
        order: 6,
        msg: defaultServiceMessages['Braiding & Sew-in Services'],
      },
    ];

    db.prepare('UPDATE services SET show_on_home = 0, home_order = 0').run();
    for (const item of featuredHomeOrder) {
      for (const name of item.matchNames) {
        db.prepare(
          'UPDATE services SET show_on_home = 1, is_featured = 1, home_order = ?, whatsapp_message = ? WHERE name = ?'
        ).run(item.order, item.msg, name);
      }
    }

    db.prepare('INSERT INTO app_migrations (key, applied_at) VALUES (?, ?)').run(
      'v2_2_services_contact_refinement',
      now
    );
  }

  // Seed Trending Styles if empty
  const trendingCount = (db.prepare('SELECT COUNT(*) as c FROM trending_styles').get() as { c: number }).c;
  if (trendingCount === 0) {
    const insertStyle = db.prepare(
      `INSERT INTO trending_styles (
        name, slug, description, category, image_url,
        is_featured, is_published, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    );
    const styles = [
      {
        name: 'Sculpted Layered Frontal Bob',
        cat: 'Wig Styles',
        desc: 'Soft face-framing layered bob with invisible HD lace hairline and natural movement.',
        img: trendingWigImg,
        featured: 1,
      },
      {
        name: 'Glossy Hollywood Wave Frontal',
        cat: 'Frontal Styles',
        desc: 'Deep side-parted cascading body waves paired with radiant complexion makeup.',
        img: wigImg,
        featured: 1,
      },
      {
        name: 'Waist-Length Knotless Braids',
        cat: 'Braiding Inspiration',
        desc: 'Clean geometric parting with lightweight tension-free braids and polished finish.',
        img: braidsNailsImg,
        featured: 1,
      },
      {
        name: 'Soft-Glam Luminous Skin',
        cat: 'Makeup Looks',
        desc: 'Seamless radiant skin finish with warm bronze shimmer and feathered brows.',
        img: makeupImg,
        featured: 1,
      },
      {
        name: 'Pearl Chrome & Blush Almond Nails',
        cat: 'Nail Designs',
        desc: 'Glossy sheer pink and soft pearl chrome manicure shaped in a classic almond silhouette.',
        img: nailsImg,
        featured: 0,
      },
      {
        name: 'Feathered Brow & Wispy Lash Set',
        cat: 'Lash Styles',
        desc: 'Lightweight airy lashes paired with softly lifted, natural-textured brows.',
        img: lashesBrowsImg,
        featured: 0,
      },
    ];
    styles.forEach((st, idx) => {
      insertStyle.run(
        st.name,
        slugify(st.name),
        st.desc,
        st.cat,
        st.img,
        st.featured,
        idx + 1,
        now,
        now
      );
    });
  }

  // Seed CEO profile placeholder (unpublished until admin supplies real name/bio/photo)
  const existingCeo = db.prepare('SELECT id FROM ceo_profile WHERE id = 1').get();
  if (!existingCeo) {
    db.prepare(
      `INSERT INTO ceo_profile (
        id, section_heading, full_name, title, intro_copy, bio, statement,
        image_url, is_enabled, is_published, display_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1, ?)`
    ).run(
      1,
      'Meet The Vision Behind The Beauty.',
      '',
      'Founder & CEO',
      'Behind every beautiful transformation is a passion for creativity, confidence and attention to detail. At Laidby Richy Studio, our vision is to create beauty experiences that celebrate individuality and inspire confidence.',
      '',
      '',
      '',
      now
    );
  }

  const galleryCount = (db.prepare('SELECT COUNT(*) as c FROM gallery_images').get() as { c: number }).c;
  if (galleryCount === 0) {
    const insertGallery = db.prepare(
      `INSERT INTO gallery_images (
        title, description, category, image_url, is_featured, is_published,
        is_placeholder, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`
    );
    const items = [
      {
        title: 'Sleek Lace Frontal Finish',
        desc: 'Studio lookbook preview — natural hairline melt and silk-straight styling.',
        cat: 'Wigs',
        url: heroLightImg,
        featured: 1,
      },
      {
        title: 'Luminous Soft Glam Artistry',
        desc: 'Studio lookbook preview — radiant skin prep, warm shimmer eyes, and balanced contour.',
        cat: 'Makeup',
        url: makeupImg,
        featured: 1,
      },
      {
        title: 'Body Wave HD Frontal Installation',
        desc: 'Studio lookbook preview — sculpted edges and soft cascading waves.',
        cat: 'Hair',
        url: wigImg,
        featured: 1,
      },
      {
        title: 'Neat Knotless Braids',
        desc: 'Studio lookbook preview — clean parting and lightweight protective braids.',
        cat: 'Braiding',
        url: braidsNailsImg,
        featured: 1,
      },
      {
        title: 'Soft Pink & Pearl Almond Nails',
        desc: 'Studio lookbook preview — glossy pink and pearl chrome almond nail shaping.',
        cat: 'Nails',
        url: nailsImg,
        featured: 0,
      },
      {
        title: 'Studio Lash & Brow Definition',
        desc: 'Studio lookbook preview — soft feathered brows and wispy volume lashes.',
        cat: 'Brows',
        url: lashesBrowsImg,
        featured: 0,
      },
    ];
    items.forEach((item, idx) => {
      insertGallery.run(item.title, item.desc, item.cat, item.url, item.featured, idx + 1, now, now);
    });
  }

  const trainingCount = (db.prepare('SELECT COUNT(*) as c FROM training_programs').get() as { c: number }).c;
  if (trainingCount === 0) {
    const insertTraining = db.prepare(
      `INSERT INTO training_programs (title, description, image_url, is_published, display_order, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?, ?)`
    );
    const programs = [
      {
        title: 'Practical Makeup Artistry',
        desc: 'Build foundational product knowledge, complexion matching, and occasion makeup techniques through guided studio practice.',
        img: makeupImg,
      },
      {
        title: 'Wig Making & Frontal Customization',
        desc: 'Learn wig construction, lace customization, knot bleaching, and installation techniques in a supportive studio environment.',
        img: wigImg,
      },
      {
        title: 'Hair Styling & Client Readiness',
        desc: 'Develop clean parting, neat braiding, hair treatment care, and professional salon presentation.',
        img: trainingImg,
      },
    ];
    programs.forEach((prog, idx) => {
      insertTraining.run(prog.title, prog.desc, prog.img, idx + 1, now, now);
    });
  }

  const mediaCount = (db.prepare('SELECT COUNT(*) as c FROM media_library').get() as { c: number }).c;
  if (mediaCount === 0) {
    const insertMedia = db.prepare(
      `INSERT INTO media_library (filename, original_name, mime_type, size_bytes, bucket, url, alt_text, uploaded_by, created_at)
       VALUES (?, ?, 'image/jpeg', 0, ?, ?, ?, 'system', ?)`
    );
    insertMedia.run('logo.png', 'Laidby Richy Studio Official Logo', 'brand', logoPath, 'Laidby Richy Studio official logo', now);
    insertMedia.run('hero_dark_luxury_1.jpg', 'Dark Luxury Hero Slide 1', 'website', heroImg, 'Luxury salon editorial portrait', now);
    insertMedia.run('hero_dark_luxury_2.jpg', 'Dark Luxury Hero Slide 2', 'website', heroImg2, 'Frontal installation editorial portrait', now);
    insertMedia.run('hero_beauty_editorial.jpg', 'Editorial Portrait', 'website', heroLightImg, 'Beauty editorial portrait', now);
    insertMedia.run('about_studio_interior.jpg', 'Salon Interior', 'website', aboutImg, 'Laidby Richy Studio interior', now);
    insertMedia.run('service_makeup_glam.jpg', 'Makeup Artistry', 'services', makeupImg, 'Professional makeup session', now);
    insertMedia.run('service_wig_frontal.jpg', 'Frontal Wig Installation', 'services', wigImg, 'HD lace frontal installation', now);
    insertMedia.run('service_nails_luxury.jpg', 'Luxury Nail Services', 'services', nailsImg, 'Glossy almond nail artistry', now);
    insertMedia.run('service_lashes_brows.jpg', 'Lashes & Brows', 'services', lashesBrowsImg, 'Lash extensions and feathered brows', now);
    insertMedia.run('trending_editorial_wig.jpg', 'Layered Bob Wig Style', 'gallery', trendingWigImg, 'Layered frontal bob wig', now);
    insertMedia.run('training_school_session.jpg', 'Beauty Training Session', 'training', trainingImg, 'Beauty training studio', now);
    insertMedia.run('gallery_braids_nails.jpg', 'Braiding & Nails Lookbook', 'gallery', braidsNailsImg, 'Knotless braids and nails', now);
  }

  // One-time migration for v2.3: Seed Richlove Amaniampong Founder & CEO profile and align 6 homepage gallery order
  const migrationV23 = db
    .prepare("SELECT key FROM app_migrations WHERE key = 'v2_3_gallery_contact_ceo_refinement'")
    .get();
  if (!migrationV23) {
    const ceoRow = db
      .prepare('SELECT id, full_name, image_url FROM ceo_profile WHERE id = 1')
      .get() as { id: number; full_name?: string; image_url?: string } | undefined;

    if (!ceoRow || !ceoRow.full_name || !ceoRow.full_name.trim()) {
      const ceoIntro =
        'Through her commitment to beauty and personal transformation, she leads a brand dedicated to helping individuals look beautiful, feel confident and embrace their unique style.';
      const ceoBio = [
        'As Founder and CEO of Laidby Richy Studio, Richlove Amaniampong guides every client experience around personal expression, attentive care, and polished modern artistry. Located in Weija Tetegu, Greater Accra, the studio brings makeup artistry, frontal wig installation, wig making, braiding, nail care, lashes, and semi-permanent brows together in one welcoming space.',
        'Alongside her studio leadership, Richlove champions hands-on education through the Laidby Richy Beauty Training School—mentoring aspiring artists in practical beauty skills, confidence, and client readiness so creativity turns into lasting craft.',
      ].join('\n\n');
      const ceoQuote =
        'Beauty is more than appearance; it is confidence, elegance and self-expression. At Laidby Richy Studio, we bring out the beauty in everyone, one transformation at a time.';

      db.prepare(
        `UPDATE ceo_profile SET
          section_heading = ?,
          full_name = ?,
          title = ?,
          intro_copy = ?,
          bio = ?,
          statement = ?,
          show_statement = 1,
          image_url = ?,
          is_enabled = 1,
          is_published = 1,
          updated_at = ?
         WHERE id = 1`
      ).run(
        'MEET THE VISION BEHIND THE BEAUTY',
        'Richlove Amaniampong',
        'Founder & CEO',
        ceoIntro,
        ceoBio,
        ceoQuote,
        ceoRow?.image_url && ceoRow.image_url.trim() ? ceoRow.image_url : heroImg,
        now
      );
    }

    const galleryHomeRows = db
      .prepare(
        "SELECT id, display_order FROM gallery_images WHERE media_type = 'image' AND show_on_home = 1 ORDER BY display_order ASC, id ASC"
      )
      .all() as { id: number; display_order: number }[];
    galleryHomeRows.slice(0, 6).forEach((row, idx) => {
      db.prepare('UPDATE gallery_images SET home_order = ? WHERE id = ?').run(idx + 1, row.id);
    });

    db.prepare('INSERT INTO app_migrations (key, applied_at) VALUES (?, ?)').run(
      'v2_3_gallery_contact_ceo_refinement',
      now
    );
  }

  reconcileUploadedMedia();
}

export function reconcileUploadedMedia(): void {
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsRoot)) return;

  const buckets = ['brand', 'website', 'services', 'gallery', 'training', 'thumbnails'] as const;
  const mimeByExt: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.m4v': 'video/mp4',
  };

  const existingUrls = new Set(
    (db.prepare('SELECT url FROM media_library').all() as { url: string }[]).map((r) => r.url)
  );
  const insertMedia = db.prepare(
    `INSERT INTO media_library (filename, original_name, mime_type, size_bytes, bucket, url, alt_text, uploaded_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'recovered', ?)`
  );

  for (const bucket of buckets) {
    const dir = path.join(uploadsRoot, bucket);
    if (!fs.existsSync(dir)) continue;

    let entries: string[] = [];
    try {
      entries = fs.readdirSync(dir);
    } catch {
      continue;
    }

    for (const filename of entries) {
      if (filename.startsWith('.')) continue;
      const ext = path.extname(filename).toLowerCase();
      const mimeType = mimeByExt[ext];
      if (!mimeType) continue;

      const filePath = path.join(dir, filename);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(filePath);
      } catch {
        continue;
      }
      if (!stat.isFile() || stat.size <= 0) continue;

      const publicUrl = `/uploads/${bucket}/${filename}`;
      if (existingUrls.has(publicUrl)) continue;

      const baseName = path.basename(filename, ext).replace(/[_-]+/g, ' ').slice(0, 120);
      insertMedia.run(
        filename,
        filename,
        mimeType,
        stat.size,
        bucket,
        publicUrl,
        baseName || 'Studio upload',
        stat.mtime.toISOString()
      );
      existingUrls.add(publicUrl);
    }
  }
}

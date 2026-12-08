import type { BusinessDayHours, PublicSitePayload, ServiceItem, SiteSettings } from '../types/cms';
import { supabase } from './supabase';
import {
  fetchAdminPreviewViaSupabase,
  isSupabaseBackendMode,
  setSupabaseBackendMode,
  supabaseAdminFetch,
} from './supabaseAdmin';
import { fetchPublicSiteWithClient } from './supabasePublic';

export async function fetchPublicSite(): Promise<PublicSitePayload> {
  try {
    const res = await fetch('/api/public/site', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return (await res.json()) as PublicSitePayload;
    }
  } catch {
    // Fall through to direct Supabase fallback when API server is unavailable
  }

  if (supabase) {
    try {
      const payload = await fetchPublicSiteWithClient(supabase);
      if (payload) {
        return payload;
      }
    } catch {
      // Fall through to standard error below
    }
  }

  throw new Error('Unable to load studio content right now.');
}

export async function fetchAdminPreview(token: string): Promise<PublicSitePayload> {
  if (isSupabaseBackendMode()) {
    return fetchAdminPreviewViaSupabase();
  }
  const res = await fetch('/api/admin/preview', {
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const contentType = res.headers.get('content-type') || '';
  if (res.ok && contentType.includes('application/json')) {
    return res.json() as Promise<PublicSitePayload>;
  }
  if (supabase && !contentType.includes('application/json')) {
    setSupabaseBackendMode(true);
    return fetchAdminPreviewViaSupabase();
  }
  throw new Error('Unable to load preview content.');
}

export async function adminFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  if (isSupabaseBackendMode() && path.startsWith('/api/admin/')) {
    return supabaseAdminFetch<T>(path, options);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (supabase && path.startsWith('/api/admin/')) {
      setSupabaseBackendMode(true);
      return supabaseAdminFetch<T>(path, options);
    }
    throw new Error(
      res.ok
        ? 'Unexpected response from Admin server. Please refresh and try again.'
        : `Request failed (${res.status})`
    );
  }
  const data = (await res.json().catch(() => null)) as ({ error?: string } & T) | null;
  if (!res.ok || data === null) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data;
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const digits = rawPhone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message || '');
  return `https://wa.me/${digits}${encoded ? `?text=${encoded}` : ''}`;
}

export function buildServiceWhatsAppUrl(
  settings: SiteSettings,
  serviceOrName: ServiceItem | string,
  customMessage?: string
): string {
  const serviceName = typeof serviceOrName === 'string' ? serviceOrName : serviceOrName.name;
  const serviceSpecific =
    (typeof serviceOrName !== 'string' ? serviceOrName.whatsappMessage : customMessage)?.trim() || '';

  if (serviceSpecific) {
    return buildWhatsAppUrl(settings.whatsapp, serviceSpecific);
  }

  const template =
    settings.whatsappServiceTemplate?.trim() ||
    'Hello Laidby Richy Studio, I am interested in booking your {service} service. Kindly share your availability and booking information.';
  const message = template.includes('{service}')
    ? template.replace(/\{service\}/g, serviceName)
    : `${template} (${serviceName})`;
  return buildWhatsAppUrl(settings.whatsapp, message);
}

export function buildStyleWhatsAppUrl(settings: SiteSettings, styleName: string): string {
  const template =
    settings.whatsappStyleTemplate?.trim() ||
    'Hello Laidby Richy Studio, I saw the {style} in your Trending Styles section and would love to enquire about getting this look.';
  const message = template.includes('{style}')
    ? template.replace(/\{style\}/g, styleName)
    : `${template} (${styleName})`;
  return buildWhatsAppUrl(settings.whatsapp, message);
}

export function buildTelUrl(rawPhone: string): string {
  return `tel:${rawPhone.replace(/[^\d+]/g, '')}`;
}

export function buildSnapchatUrl(usernameOrUrl: string): string {
  const trimmed = usernameOrUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const cleanHandle = trimmed.replace(/^@/, '');
  return `https://www.snapchat.com/add/${encodeURIComponent(cleanHandle)}`;
}

export function getSafeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

export function extractMapIframeSrc(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/src=["']([^"']+)["']/i);
  return match ? match[1].trim() : trimmed;
}

export function isShortMapShareLink(raw?: string): boolean {
  const val = extractMapIframeSrc(raw);
  if (!val) return false;
  try {
    const parsed = new URL(val);
    const host = parsed.hostname.toLowerCase();
    return host === 'maps.app.goo.gl' || (host === 'goo.gl' && parsed.pathname.startsWith('/maps'));
  } catch {
    return false;
  }
}

function extractPlaceAndCoordsFromGoogleMapsUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|ftp|file):/i.test(trimmed)) return '';

  // Plain GPS coordinates (e.g. "5.5518125, -0.3095625") or street / GhanaPostGPS address
  if (!/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isGoogleHost =
      host === 'google.com' ||
      host.endsWith('.google.com') ||
      host.includes('google.');

    if (!isGoogleHost) return '';

    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/@]+)/i);
    let placeName = '';
    if (placeMatch?.[1]) {
      try {
        placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      } catch {
        placeName = placeMatch[1].replace(/\+/g, ' ').trim();
      }
    }

    // Prefer exact pin coordinates (!3dLAT!4dLNG), fallback to viewport center (@LAT,LNG)
    const exactMatch = trimmed.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    const atMatch = parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const llParam = parsed.searchParams.get('ll') || parsed.searchParams.get('sll') || '';
    const llMatch = llParam.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);

    const coords = exactMatch
      ? `${exactMatch[1]},${exactMatch[2]}`
      : atMatch
      ? `${atMatch[1]},${atMatch[2]}`
      : llMatch
      ? `${llMatch[1]},${llMatch[2]}`
      : '';

    const qParam = (
      parsed.searchParams.get('q') ||
      parsed.searchParams.get('query') ||
      parsed.searchParams.get('destination') ||
      ''
    ).trim();

    if (placeName && coords) return `${placeName}, ${coords}`;
    if (coords) return coords;
    if (qParam) return qParam;
    if (placeName) return placeName;

    const searchPathMatch = parsed.pathname.match(/\/maps\/search\/([^/@]+)/i);
    if (searchPathMatch?.[1]) {
      try {
        return decodeURIComponent(searchPathMatch[1].replace(/\+/g, ' ')).trim();
      } catch {
        return searchPathMatch[1].replace(/\+/g, ' ').trim();
      }
    }
  } catch {
    return '';
  }

  return '';
}

function buildGoogleMapEmbedQueryUrl(query: string, zoom = 16): string {
  const clean = query.trim();
  if (!clean) return '';
  return `https://www.google.com/maps?q=${encodeURIComponent(clean)}&z=${zoom}&output=embed`;
}

export function resolveGoogleMapsEmbedUrl(
  rawEmbedUrl?: string,
  rawMapUrl?: string,
  fallbackLocation?: string
): string {
  const candidates = [extractMapIframeSrc(rawEmbedUrl), extractMapIframeSrc(rawMapUrl)].filter(Boolean);

  for (const candidate of candidates) {
    if (/^(javascript|data|vbscript|ftp|file):/i.test(candidate)) continue;

    if (/^https?:\/\//i.test(candidate)) {
      try {
        const parsed = new URL(candidate);
        const host = parsed.hostname.toLowerCase();
        const isGoogle =
          host === 'google.com' || host.endsWith('.google.com') || host.includes('google.');

        // Official /maps/embed URL works directly in iframe
        if (isGoogle && parsed.pathname.startsWith('/maps/embed')) {
          return parsed.protocol === 'http:'
            ? `https://${parsed.host}${parsed.pathname}${parsed.search}`
            : candidate;
        }

        // output=embed works cleanly on www.google.com/maps
        if (isGoogle && parsed.searchParams.get('output') === 'embed') {
          return `https://www.google.com/maps${parsed.search}`;
        }

        // OpenStreetMap iframe export URL
        if (host.endsWith('openstreetmap.org') && parsed.pathname.includes('embed')) {
          return candidate;
        }
      } catch {
        // Ignore parse error and attempt coordinate/place extraction below
      }
    }

    const query = extractPlaceAndCoordsFromGoogleMapsUrl(candidate);
    if (query) {
      return buildGoogleMapEmbedQueryUrl(query, 16);
    }
  }

  // If the admin supplied a short link (e.g. maps.app.goo.gl) that cannot be framed directly,
  // still show the studio location on the interactive map using fallbackLocation.
  if (candidates.length > 0 && fallbackLocation?.trim()) {
    return buildGoogleMapEmbedQueryUrl(fallbackLocation, 15);
  }

  return '';
}

export function resolveDirectionsUrl(
  rawMapUrl?: string,
  rawEmbedUrl?: string,
  fallbackLocation?: string
): string {
  const primary = extractMapIframeSrc(rawMapUrl);
  if (primary && !/^(javascript|data|vbscript|ftp|file):/i.test(primary)) {
    if (/^https?:\/\//i.test(primary)) return primary;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(primary)}`;
  }

  const secondary = extractMapIframeSrc(rawEmbedUrl);
  if (secondary && !/^(javascript|data|vbscript|ftp|file):/i.test(secondary)) {
    if (/^https?:\/\//i.test(secondary) && !secondary.includes('/maps/embed')) {
      return secondary;
    }
    const query = extractPlaceAndCoordsFromGoogleMapsUrl(secondary);
    if (query) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    }
  }

  if (fallbackLocation?.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackLocation.trim())}`;
  }

  return '';
}

export function formatBusinessHoursSummary(
  hours?: BusinessDayHours[]
): { label: string; value: string; isClosed: boolean }[] {
  const list =
    hours && hours.length > 0
      ? hours
      : [
          { day: 'Monday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
          { day: 'Tuesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
          { day: 'Wednesday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
          { day: 'Thursday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
          { day: 'Friday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
          { day: 'Saturday', isClosed: false, openTime: '8:00 AM', closeTime: '8:00 PM' },
          { day: 'Sunday', isClosed: false, openTime: '1:00 PM', closeTime: '8:00 PM' },
        ];

  const groups: {
    startDay: string;
    endDay: string;
    isClosed: boolean;
    openTime: string;
    closeTime: string;
  }[] = [];

  for (const item of list) {
    const prev = groups[groups.length - 1];
    const sameStatus =
      prev &&
      prev.isClosed === item.isClosed &&
      (item.isClosed || (prev.openTime === item.openTime && prev.closeTime === item.closeTime));
    if (sameStatus && prev) {
      prev.endDay = item.day;
    } else {
      groups.push({
        startDay: item.day,
        endDay: item.day,
        isClosed: item.isClosed,
        openTime: item.openTime,
        closeTime: item.closeTime,
      });
    }
  }

  return groups.map((g) => ({
    label: g.startDay === g.endDay ? g.startDay : `${g.startDay} – ${g.endDay}`,
    value: g.isClosed ? 'Closed' : `${g.openTime} – ${g.closeTime}`,
    isClosed: g.isClosed,
  }));
}

export function resolveCtaHref(
  link: string,
  whatsappNumber: string,
  appointmentMsg: string,
  trainingMsg: string
): string {
  if (link === 'whatsapp-appointment') {
    return buildWhatsAppUrl(whatsappNumber, appointmentMsg);
  }
  if (link === 'whatsapp-training') {
    return buildWhatsAppUrl(whatsappNumber, trainingMsg);
  }
  if (link === '#services') return '/services';
  if (link === '#about') return '/about';
  if (link === '#training') return '/training';
  if (link === '#gallery') return '/gallery';
  if (link === '#videos') return '/videos';
  if (link === '#contact') return '/contact';
  return link || '/contact';
}

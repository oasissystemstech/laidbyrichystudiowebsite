import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import type { AdminRole } from '../src/types/cms.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

export interface TokenPayload {
  id: number;
  email: string;
  role: AdminRole;
  exp: number;
}

export function signAuthToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.id || !parsed.email || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthedAdmin {
  id: number;
  email: string;
  fullName: string;
  role: AdminRole;
}

export interface AuthedRequest extends Request {
  admin?: AuthedAdmin;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  const row = db
    .prepare('SELECT id, email, full_name, role, is_active FROM admin_profiles WHERE id = ?')
    .get(payload.id) as
    | { id: number; email: string; full_name: string; role: AdminRole; is_active: number }
    | undefined;

  if (!row || row.is_active !== 1) {
    res.status(403).json({ error: 'Administrator account is disabled or unavailable' });
    return;
  }

  req.admin = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
  };
  next();
}

export function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.admin) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.admin.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Administrator access required' });
    return;
  }
  next();
}

export function parseTikTokUrl(rawUrl: string): { valid: boolean; videoId: string; normalizedUrl: string } {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isTikTokHost =
      host === 'tiktok.com' ||
      host.endsWith('.tiktok.com') ||
      host === 'vt.tiktok.com' ||
      host === 'vm.tiktok.com';
    if (!isTikTokHost || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      return { valid: false, videoId: '', normalizedUrl: '' };
    }
    const videoMatch = parsed.pathname.match(/\/video\/(\d{8,25})/);
    const photoMatch = parsed.pathname.match(/\/photo\/(\d{8,25})/);
    const videoId = videoMatch?.[1] || photoMatch?.[1] || '';
    return {
      valid: true,
      videoId,
      normalizedUrl: parsed.toString(),
    };
  } catch {
    return { valid: false, videoId: '', normalizedUrl: '' };
  }
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  if (!rawUrl) return true;
  if (rawUrl.startsWith('/')) return true;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

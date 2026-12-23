import * as argon2 from 'argon2';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { UserRole } from '@streamsphere/shared';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  displayName: string;
}

export interface PlaybackTokenPayload {
  sid: string;   // PlaybackSession ID
  jti: string;   // Unique token JTI
  sub: string;   // User ID
  cid: string;   // Content ID
  did: string;   // Device ID
  qty: string;   // Max authorized quality
  iat: number;
  exp: number;
}

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain);
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, config.jwtAccessSecret, {
    expiresIn: config.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'],
    issuer: 'streamsphere-api',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, config.jwtAccessSecret, {
    issuer: 'streamsphere-api',
  }) as AccessTokenPayload;
}

export function signPlaybackToken(payload: Omit<PlaybackTokenPayload, 'iat' | 'exp'>, ttlSeconds = config.playbackTokenTtlSeconds): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: PlaybackTokenPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', config.playbackTokenSecret)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyPlaybackToken(token: string): PlaybackTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', config.playbackTokenSecret)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as PlaybackTokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', config.paymentWebhookSecret)
    .update(rawBody)
    .digest('hex');
  const provided = signatureHeader.replace(/^sha256=/, '');
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

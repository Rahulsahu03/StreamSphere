import { z } from 'zod';
import { UserRole } from './roles';

export const registerSchema = z.object({
  email: z.string().email().max(255).toLowerCase().trim(),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(100).trim(),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1).max(128),
  deviceName: z.string().min(1).max(100).optional(),
  deviceType: z.enum(['WEB', 'MOBILE', 'TV', 'TABLET']).optional(),
  deviceFingerprint: z.string().min(4).max(255).optional(),
});

export const createContentSchema = z.object({
  title: z.string().min(1).max(200).trim(),
  slug: z.string().min(2).max(220).regex(/^[a-z0-9-]+$/).optional(),
  synopsis: z.string().min(10).max(4000).trim(),
  type: z.enum(['MOVIE', 'SERIES']),
  releaseYear: z.number().int().min(1900).max(2100),
  maturityRating: z.enum(['G', 'PG', 'PG-13', 'R', 'TV-MA', 'TV-14', 'TV-PG']),
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  requiredTier: z.enum(['FREE', 'STANDARD', 'PREMIUM']).default('FREE'),
  categoryId: z.string().uuid(),
  genreIds: z.array(z.string().uuid()).min(1).max(5),
  featured: z.boolean().optional(),
  director: z.string().max(150).optional(),
  cast: z.array(z.string().max(100)).max(20).optional(),
  language: z.string().max(40).default('English'),
  country: z.string().max(60).default('US'),
});

export const updateContentSchema = createContentSchema.partial();

export const playbackAuthorizeSchema = z.object({
  contentId: z.string().uuid(),
  episodeId: z.string().uuid().optional().nullable(),
  deviceId: z.string().uuid(),
  preferredQuality: z.enum(['360p', '720p', '1080p', 'auto']).default('auto'),
});

export const progressSyncSchema = z.object({
  sessionId: z.string().uuid(),
  positionSeconds: z.number().int().min(0).max(86400),
  durationSeconds: z.number().int().min(1).max(86400),
  clientTimestamp: z.number().int().positive(),
  idempotencyKey: z.string().min(8).max(128),
});

export const createPlaylistSchema = z.object({
  name: z.string().min(1).max(100).trim(),
  description: z.string().max(500).trim().optional(),
  isPublic: z.boolean().default(false),
});

export const addPlaylistItemSchema = z.object({
  contentId: z.string().uuid(),
  position: z.number().int().min(0).optional(),
});

export const registerDeviceSchema = z.object({
  name: z.string().min(1).max(100).trim(),
  type: z.enum(['WEB', 'MOBILE', 'TV', 'TABLET']).default('WEB'),
  fingerprint: z.string().min(4).max(255).trim(),
});

export const subscribePlanSchema = z.object({
  planId: z.string().uuid(),
  paymentMethodToken: z.string().min(4).max(128).default('sandbox_pm_visa'),
});

export const updateUserRoleSchema = z.object({
  role: z.nativeEnum(UserRole),
  isActive: z.boolean().optional(),
});

export const supportActionSchema = z.object({
  action: z.enum(['EXTEND_TRIAL', 'SANDBOX_RENEW', 'CANCEL_SUBSCRIPTION', 'RESET_DEVICES', 'GRANT_COMP_ENTITLEMENT']),
  reason: z.string().min(5).max(500).trim(),
  days: z.number().int().min(1).max(90).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

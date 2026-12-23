import { describe, it, expect } from 'vitest';
import { UserRole, hasPermission, hasAnyRole } from '../roles';
import { createContentSchema, progressSyncSchema } from '../schemas';

describe('RBAC permissions', () => {
  it('grants viewer playback and playlist permissions but denies catalog write', () => {
    expect(hasPermission(UserRole.VIEWER, 'catalog:read')).toBe(true);
    expect(hasPermission(UserRole.VIEWER, 'playback:authorize')).toBe(true);
    expect(hasPermission(UserRole.VIEWER, 'catalog:write')).toBe(false);
    expect(hasPermission(UserRole.VIEWER, 'users:manage')).toBe(false);
  });

  it('grants media ops job retry and rendition permissions', () => {
    expect(hasPermission(UserRole.MEDIA_OPS, 'jobs:retry')).toBe(true);
    expect(hasPermission(UserRole.MEDIA_OPS, 'jobs:manage_renditions')).toBe(true);
    expect(hasPermission(UserRole.MEDIA_OPS, 'catalog:publish')).toBe(false);
  });

  it('grants admin all management permissions', () => {
    expect(hasPermission(UserRole.ADMIN, 'users:manage')).toBe(true);
    expect(hasPermission(UserRole.ADMIN, 'audit:read')).toBe(true);
    expect(hasPermission(UserRole.ADMIN, 'settings:manage')).toBe(true);
  });

  it('checks hasAnyRole accurately', () => {
    expect(hasAnyRole(UserRole.CONTENT_EDITOR, [UserRole.CONTENT_EDITOR, UserRole.ADMIN])).toBe(true);
    expect(hasAnyRole(UserRole.VIEWER, [UserRole.CONTENT_EDITOR, UserRole.ADMIN])).toBe(false);
  });
});

describe('Zod validation schemas', () => {
  it('rejects invalid content slug', () => {
    const res = createContentSchema.safeParse({
      title: 'Test Movie',
      slug: 'Invalid Slug!',
      synopsis: 'A valid synopsis with more than 10 characters.',
      type: 'MOVIE',
      releaseYear: 2025,
      maturityRating: 'PG-13',
      categoryId: '11111111-1111-1111-1111-111111111111',
      genreIds: ['22222222-2222-2222-2222-222222222222'],
    });
    expect(res.success).toBe(false);
  });

  it('validates progress sync payload', () => {
    const res = progressSyncSchema.safeParse({
      sessionId: '11111111-1111-1111-1111-111111111111',
      positionSeconds: 120,
      durationSeconds: 600,
      clientTimestamp: Date.now(),
      idempotencyKey: 'evt-12345678',
    });
    expect(res.success).toBe(true);
  });
});

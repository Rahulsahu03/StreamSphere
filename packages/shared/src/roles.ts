export enum UserRole {
  VIEWER = 'VIEWER',
  CONTENT_EDITOR = 'CONTENT_EDITOR',
  MEDIA_OPS = 'MEDIA_OPS',
  SUBSCRIPTION_SUPPORT = 'SUBSCRIPTION_SUPPORT',
  ADMIN = 'ADMIN',
}

export type Permission =
  | 'catalog:read'
  | 'catalog:write'
  | 'catalog:publish'
  | 'media:upload'
  | 'media:read'
  | 'jobs:read'
  | 'jobs:retry'
  | 'jobs:manage_renditions'
  | 'playback:authorize'
  | 'playlists:manage_own'
  | 'watch_history:manage_own'
  | 'devices:manage_own'
  | 'subscription:read_own'
  | 'subscription:manage_own'
  | 'subscription:support_read'
  | 'subscription:support_action'
  | 'users:manage'
  | 'analytics:read'
  | 'audit:read'
  | 'settings:manage'
  | 'system:health';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  [UserRole.VIEWER]: [
    'catalog:read',
    'media:read',
    'playback:authorize',
    'playlists:manage_own',
    'watch_history:manage_own',
    'devices:manage_own',
    'subscription:read_own',
    'subscription:manage_own',
  ],
  [UserRole.CONTENT_EDITOR]: [
    'catalog:read',
    'catalog:write',
    'catalog:publish',
    'media:upload',
    'media:read',
    'playback:authorize',
    'playlists:manage_own',
    'watch_history:manage_own',
    'devices:manage_own',
    'subscription:read_own',
  ],
  [UserRole.MEDIA_OPS]: [
    'catalog:read',
    'media:read',
    'jobs:read',
    'jobs:retry',
    'jobs:manage_renditions',
    'system:health',
  ],
  [UserRole.SUBSCRIPTION_SUPPORT]: [
    'catalog:read',
    'subscription:read_own',
    'subscription:support_read',
    'subscription:support_action',
    'analytics:read',
  ],
  [UserRole.ADMIN]: [
    'catalog:read',
    'catalog:write',
    'catalog:publish',
    'media:upload',
    'media:read',
    'jobs:read',
    'jobs:retry',
    'jobs:manage_renditions',
    'playback:authorize',
    'playlists:manage_own',
    'watch_history:manage_own',
    'devices:manage_own',
    'subscription:read_own',
    'subscription:manage_own',
    'subscription:support_read',
    'subscription:support_action',
    'users:manage',
    'analytics:read',
    'audit:read',
    'settings:manage',
    'system:health',
  ],
};

export function hasPermission(role: UserRole | string, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as UserRole];
  if (!perms) return false;
  return perms.includes(permission);
}

export function hasAnyRole(role: UserRole | string, allowed: UserRole[]): boolean {
  return allowed.includes(role as UserRole);
}

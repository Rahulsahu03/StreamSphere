# StreamSphere Security Architecture

- **Password Hashing**: Argon2 (`argon2.hash` / `argon2.verify`) for all user passwords.
- **JWT & Refresh Token Rotation**: Short-lived JWT access tokens (`15m`) paired with opaque rotating refresh tokens stored as SHA-256 hashes in `refresh_sessions`. Token reuse revokes the entire `tokenFamily`.
- **RBAC & Resource-Level Authorization**: Server-side middleware (`requireAuth`, `requirePermission`, `requireRole`) enforces permissions for `VIEWER`, `CONTENT_EDITOR`, `MEDIA_OPS`, `SUBSCRIPTION_SUPPORT`, and `ADMIN`. Playlists, devices, and playback sessions verify `userId === req.user.id`.
- **CSRF & CORS**: Cookie-based refresh requires matching `X-CSRF-Token` header and `ss_csrf` cookie. CORS restricts origins via `CORS_ORIGINS`.
- **Input & Upload Validation**: Zod schemas validate all payloads; media uploads validate MIME type, extension, file size, and canonicalize paths to prevent path traversal.
- **Secret Protection**: No secrets in source control; structured logger redacts `password`, `token`, `secret`, and `authorization` keys.

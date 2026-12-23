# Assessment 04 – Streaming Security
- **Objective**: Enforce server-side entitlements, short-lived HMAC playback tokens, Protected Media Gateway, device/stream limits, Argon2, refresh token rotation, and CSRF.
- **Implementation**: `apps/api/src/lib/crypto.ts`, `apps/api/src/routes/auth.ts`, `apps/api/src/routes/playback.ts`.
- **Test**: `apps/api/src/__tests__/api.security.test.ts`.
- **Limitations**: See `docs/PLAYBACK_SECURITY.md` for CDN edge revocation trade-offs.

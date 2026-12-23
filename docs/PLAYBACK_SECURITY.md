# Playback Security & CDN Signed URL Limitations

## Protected Media Gateway Design
StreamSphere **never exposes public object storage URLs** for protected video assets.
Every `.m3u8` manifest and `.ts` segment request passes through `/api/v1/playback/stream/:sessionId/:quality/:filename`:
1. Verifies the HMAC-SHA256 short-lived playback token (`PLAYBACK_TOKEN_TTL_SECONDS=120`).
2. Verifies the `PlaybackSession` in PostgreSQL is `ACTIVE`, not expired, and not revoked (`revokedAt IS NULL`).
3. Verifies the associated `Device` is not revoked.
4. **Re-evaluates current subscription & entitlement validity** on every request. If a subscription expires or is canceled mid-stream, replaying an old playback link immediately returns `403 SUBSCRIPTION_EXPIRED` or `401 TOKEN_REVOKED`.

## Limitations of CDN Signed URLs & Revocation
1. **Stateless CDN Signed URLs cannot be individually revoked before expiry** at edge POPs without edge state (e.g., CloudFront KeyValueStore / Cloudflare Workers KV) or short TTLs.
2. **Mitigation in StreamSphere**: We use a very short token TTL (120s) paired with a stateful Protected Media Gateway that checks PostgreSQL session/subscription state on every manifest and segment fetch.
3. **Production Trade-off**: At high scale, querying PostgreSQL on every `.ts` segment adds DB read load; in production, cache active session/entitlement state in Redis with pub/sub invalidation on subscription expiration or device revocation.

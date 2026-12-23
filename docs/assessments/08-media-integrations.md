# Assessment 08 – Media Integrations
- **Objective**: Storage adapter, CDN signed URL mock, FFmpeg transcoding client, sandbox payments with HMAC webhooks & idempotency, and email/in-app notifications.
- **Implementation**: `apps/api/src/lib/integrations.ts`, `storage.ts`, `apps/api/src/routes/subscriptions.ts`.
- **Test**: `api.security.test.ts` (webhook signature & duplicate protection).
- **Limitations**: Payments, CDN signing, and email delivery are sandbox mocks.

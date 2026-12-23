# StreamSphere Integrations (Real vs. Sandbox/Mock)

| Integration | Implementation | Mode | Notes |
| :--- | :--- | :--- | :--- |
| **Object Storage** | `apps/api/src/lib/storage.ts` | Local / MinIO | Private bucket isolation; path-traversal protected |
| **CDN Signed URLs** | `cdnSignedUrlMock` | **Sandbox Mock** | Wraps Protected Media Gateway URLs with HMAC signature |
| **Media Transcoding** | `services/media-processing` | **Auto (FFmpeg / Mock)** | Uses FFmpeg/FFprobe when installed; deterministic mock HLS/SVG fallback otherwise |
| **Payment Checkout & Webhooks** | `sandboxPaymentAdapter` | **Sandbox Mock** | Never processes real payments; HMAC webhook verification + idempotency |
| **Email Notifications** | `sandboxEmailAdapter` | **Sandbox Mock** | Logs structured email dispatch; pairs with real PostgreSQL `Notification` records |

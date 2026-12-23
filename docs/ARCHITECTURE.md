# StreamSphere System Architecture

## 1. High-Level System Architecture

```mermaid
flowchart LR
    User[Browser / Next.js UI :3000] -->|HTTPS / REST| Proxy[Nginx Reverse Proxy]
    Proxy --> Web[Next.js App Router]
    Proxy --> API[Express.js Core API :4000]
    API -->|Prisma ORM| PG[(PostgreSQL 16)]
    API -->|BullMQ / Cache| Redis[(Redis 7)]
    API -->|Private Media| Storage[(MinIO / Local Storage)]
    API -->|X-Internal-Service-Key| MediaPy[FastAPI Media Processor :8001]
    API -->|X-Internal-Service-Key| RecPy[FastAPI Recommendations :8002]
    Worker[BullMQ Worker] -->|Dequeues Jobs| Redis
    Worker -->|Transcode Request| MediaPy
    Worker -->|Updates Status| PG
```

## 2. Playback Authorization & Protected Gateway Flow

```mermaid
sequenceDiagram
    participant C as Client Player
    participant A as Express API
    participant DB as PostgreSQL
    participant G as Protected Media Gateway

    C->>A: POST /playback/authorize (contentId, deviceId)
    A->>DB: Check Content PUBLISHED + Subscription ACTIVE + Tier + Device + Concurrent Streams (Tx)
    DB-->>A: Authorized (PlaybackSession created)
    A-->>C: Short-lived HMAC Playback Token (120s) + Signed Gateway URL
    C->>G: GET /playback/stream/:sid/:quality/stream.m3u8?token=...
    G->>DB: Verify Session ACTIVE & Re-check Current Subscription/Entitlement
    DB-->>G: Valid
    G-->>C: HLS Manifest + Tokenized Segment URLs
```

## 3. Media Processing Pipeline

```mermaid
flowchart TD
    Upload[Editor Uploads Video] --> Validate[Validate MIME, Ext, Size, Safe Path]
    Validate --> Store[Save to Private Bucket]
    Store --> Job[Create MediaAsset + ProcessingJob]
    Job --> Py[FastAPI Media Service]
    Py --> Probe[FFprobe Metadata / Mock Fallback]
    Probe --> Thumb[FFmpeg Thumbnail / SVG Fallback]
    Thumb --> HLS[FFmpeg 360p/720p/1080p HLS / Mock HLS]
    HLS --> Ready[Update Renditions & Asset READY]
```

## 4. Subscription & Entitlement Flow

```mermaid
flowchart LR
    Plan[Select Plan] --> Sandbox[Sandbox Payment Adapter]
    Sandbox --> Tx[DB Transaction: Cancel Old Sub + Create ACTIVE Sub]
    Tx --> Notify[In-App + Sandbox Email Notification]
    Webhook[Payment Webhook] --> Sig[Verify HMAC Signature]
    Sig --> Idem[Check providerEventId Uniqueness]
    Idem --> Revoke[If Expired: Revoke Active PlaybackSessions]
```

## 5. Recommendation & Analytics Data Flow

```mermaid
flowchart LR
    API[Express API] -->|Catalog + User WatchHistory| Rec[FastAPI Recommendations :8002]
    Rec -->|Empty History?| Cold[New-User Popularity + Recency Fallback]
    Rec -->|Has History| Hybrid[Deterministic Genre + Category + Popularity Ranking]
    Hybrid -->|Scored Items + Reasons| API
```

# StreamSphere Database Design

PostgreSQL 16 is the authoritative system of record, managed via Prisma ORM in `packages/database/prisma/schema.prisma`.
All monetary values are stored in integer minor units (`priceCents`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ RefreshSession : has
    User ||--o{ Subscription : subscribes
    User ||--o{ Entitlement : receives
    User ||--o{ Device : registers
    User ||--o{ PlaybackSession : initiates
    User ||--o{ WatchProgress : tracks
    User ||--o{ WatchHistory : records
    User ||--o{ Playlist : owns
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : performs
    SubscriptionPlan ||--o{ Subscription : defines
    Category ||--o{ Content : groups
    Content ||--o{ Episode : contains
    Content ||--o{ ContentGenre : tagged
    Genre ||--o{ ContentGenre : tags
    Content ||--|| ContentMetadata : describes
    Content ||--o{ MediaAsset : has
    MediaAsset ||--o{ Rendition : produces
    MediaAsset ||--o{ ProcessingJob : runs
    Playlist ||--o{ PlaylistItem : contains
    Content ||--o{ PlaylistItem : included_in
```

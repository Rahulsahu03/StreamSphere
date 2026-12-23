# StreamSphere Demo Guide & Local Credentials

> **Security Note:** Demo accounts are enabled only when `ENABLE_DEMO_ACCOUNTS=true` and `NODE_ENV !== 'production'`.

## Demo Credentials (Password for all: `StreamSphere123!`)

| Role | Email | Dashboard URL | Purpose |
| :--- | :--- | :--- | :--- |
| **Viewer (Premium)** | `viewer@streamsphere.local` | `/home` | Full 1080p streaming, playlists, continue watching |
| **Viewer (Expired)** | `expired.viewer@streamsphere.local` | `/home` | Demonstrates `403 SUBSCRIPTION_EXPIRED` enforcement |
| **Content Editor** | `editor@streamsphere.local` | `/studio` | Create/publish titles, upload media |
| **Media Ops** | `mediaops@streamsphere.local` | `/ops/jobs` | Monitor processing jobs & retry failed jobs |
| **Sub Support** | `support@streamsphere.local` | `/support` | Inspect subscribers & perform sandbox actions |
| **Admin** | `admin@streamsphere.local` | `/admin` | Manage users/roles, analytics, audit logs, settings |

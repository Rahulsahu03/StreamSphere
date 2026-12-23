import 'dotenv/config';
import {
  PrismaClient,
  UserRole,
  ContentType,
  ContentStatus,
  PlanTier,
  SubscriptionStatus,
  MediaAssetStatus,
  ProcessingJobStatus,
  DeviceType,
  PlaybackSessionStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

const TITLES = [
  { title: 'Neon Horizon', slug: 'neon-horizon', type: ContentType.MOVIE, year: 2025, rating: 'PG-13', dur: 7420, tier: PlanTier.FREE, cat: 'sci-fi-originals', genres: ['sci-fi', 'action'], featured: true, director: 'Elena Vance', cast: ['Marcus Cole', 'Aria Lin', 'Devon Brooks'] },
  { title: 'Cybernetic Drift', slug: 'cybernetic-drift', type: ContentType.MOVIE, year: 2024, rating: 'R', dur: 6840, tier: PlanTier.STANDARD, cat: 'sci-fi-originals', genres: ['sci-fi', 'thriller'], featured: true, director: 'Kenji Sato', cast: ['Sora Takahashi', 'Liam Mercer'] },
  { title: 'Quantum Echoes', slug: 'quantum-echoes', type: ContentType.SERIES, year: 2025, rating: 'TV-MA', dur: 3100, tier: PlanTier.PREMIUM, cat: 'sci-fi-originals', genres: ['sci-fi', 'mystery'], featured: true, director: 'Nadia Moreau', cast: ['Theo Sterling', 'Maya Chen'] },
  { title: 'Midnight Protocol', slug: 'midnight-protocol', type: ContentType.MOVIE, year: 2024, rating: 'R', dur: 6420, tier: PlanTier.STANDARD, cat: 'thrillers', genres: ['thriller', 'action'], featured: false, director: 'Viktor Novak', cast: ['Julian Cross', 'Nina Patel'] },
  { title: 'Glass Harbor', slug: 'glass-harbor', type: ContentType.SERIES, year: 2023, rating: 'TV-14', dur: 2850, tier: PlanTier.STANDARD, cat: 'drama-series', genres: ['drama', 'mystery'], featured: false, director: 'Claire Bennett', cast: ['Owen Hale', 'Iris Reed'] },
  { title: 'Solaris Rising', slug: 'solaris-rising', type: ContentType.MOVIE, year: 2025, rating: 'PG-13', dur: 7900, tier: PlanTier.PREMIUM, cat: 'sci-fi-originals', genres: ['sci-fi', 'adventure'], featured: true, director: 'Arjun Mehta', cast: ['Zara Vance', 'Leo Park'] },
  { title: 'The Deepest Trench', slug: 'the-deepest-trench', type: ContentType.MOVIE, year: 2024, rating: 'PG', dur: 5400, tier: PlanTier.FREE, cat: 'documentaries', genres: ['documentary', 'adventure'], featured: false, director: 'Dr. Hannah Ward', cast: ['Narrated by Samuel Grant'] },
  { title: 'Velvet Shadows', slug: 'velvet-shadows', type: ContentType.MOVIE, year: 2023, rating: 'R', dur: 6180, tier: PlanTier.STANDARD, cat: 'thrillers', genres: ['thriller', 'drama'], featured: false, director: 'Lucas Meyer', cast: ['Eva Laurent', 'Noah Silva'] },
  { title: 'Starlight Academy', slug: 'starlight-academy', type: ContentType.SERIES, year: 2024, rating: 'TV-PG', dur: 1620, tier: PlanTier.FREE, cat: 'animation', genres: ['animation', 'fantasy'], featured: false, director: 'Mina Kim', cast: ['Chloe Park', 'Benji Cruz'] },
  { title: 'Codebreaker Zero', slug: 'codebreaker-zero', type: ContentType.MOVIE, year: 2025, rating: 'PG-13', dur: 6900, tier: PlanTier.STANDARD, cat: 'thrillers', genres: ['thriller', 'sci-fi'], featured: false, director: 'David Sterling', cast: ['Ethan Huntly', 'Grace Cho'] },
  { title: 'Silicon Empires', slug: 'silicon-empires', type: ContentType.SERIES, year: 2024, rating: 'TV-14', dur: 3200, tier: PlanTier.STANDARD, cat: 'drama-series', genres: ['drama', 'documentary'], featured: false, director: 'Rachel Torres', cast: ['Alex Rivera', 'Simon Frost'] },
  { title: 'Arctic Pulse', slug: 'arctic-pulse', type: ContentType.MOVIE, year: 2022, rating: 'PG', dur: 5100, tier: PlanTier.FREE, cat: 'documentaries', genres: ['documentary'], featured: false, director: 'Soren Lindqvist', cast: ['Narrated by Ingrid Holm'] },
  { title: 'Chronos Paradox', slug: 'chronos-paradox', type: ContentType.MOVIE, year: 2025, rating: 'PG-13', dur: 7650, tier: PlanTier.PREMIUM, cat: 'action-blockbusters', genres: ['action', 'sci-fi'], featured: false, director: 'Marcus Vance', cast: ['Kaelen Voss', 'Talia Storm'] },
  { title: 'Laugh Track City', slug: 'laugh-track-city', type: ContentType.MOVIE, year: 2024, rating: 'PG-13', dur: 5820, tier: PlanTier.FREE, cat: 'comedy-specials', genres: ['comedy'], featured: false, director: 'Jordan Ellis', cast: ['Samir Kapoor', 'Ruby Vance'] },
  { title: 'Obsidian Crown', slug: 'obsidian-crown', type: ContentType.SERIES, year: 2025, rating: 'TV-MA', dur: 3480, tier: PlanTier.PREMIUM, cat: 'drama-series', genres: ['fantasy', 'drama'], featured: false, director: 'Helena Storm', cast: ['Caleb Thorne', 'Lyra Ash'] },
  { title: 'Crimson Velocity', slug: 'crimson-velocity', type: ContentType.MOVIE, year: 2024, rating: 'PG-13', dur: 6600, tier: PlanTier.STANDARD, cat: 'action-blockbusters', genres: ['action', 'adventure'], featured: false, director: 'Marco Rossi', cast: ['Dante Cruz', 'Elena Reyes'] },
  { title: 'Echoes of Mars', slug: 'echoes-of-mars', type: ContentType.MOVIE, year: 2023, rating: 'PG', dur: 5940, tier: PlanTier.FREE, cat: 'documentaries', genres: ['documentary', 'sci-fi'], featured: false, director: 'Priya Nair', cast: ['Dr. Alan Reyes'] },
  { title: 'Pixel Knights', slug: 'pixel-knights', type: ContentType.SERIES, year: 2025, rating: 'TV-PG', dur: 1440, tier: PlanTier.FREE, cat: 'animation', genres: ['animation', 'comedy'], featured: false, director: 'Toby Wright', cast: ['Max Lee', 'Zoe Kim'] },
  { title: 'Silent Frequency', slug: 'silent-frequency', type: ContentType.MOVIE, year: 2024, rating: 'R', dur: 6300, tier: PlanTier.PREMIUM, cat: 'thrillers', genres: ['thriller', 'mystery'], featured: false, director: 'Anya Volkov', cast: ['Victor Kane', 'Clara Moon'] },
  { title: 'Apex Protocol', slug: 'apex-protocol', type: ContentType.MOVIE, year: 2025, rating: 'R', dur: 7100, tier: PlanTier.STANDARD, cat: 'action-blockbusters', genres: ['action', 'thriller'], featured: false, director: 'Cole Maddox', cast: ['Ryan Vance', 'Sienna Blake'] },
  { title: 'The Last Symphony', slug: 'the-last-symphony', type: ContentType.MOVIE, year: 2023, rating: 'PG', dur: 6720, tier: PlanTier.FREE, cat: 'drama-series', genres: ['drama'], featured: false, director: 'Gabriel Ortiz', cast: ['Mateo Silva', 'Camila Paz'] },
  { title: 'Orbital Vanguard', slug: 'orbital-vanguard', type: ContentType.MOVIE, year: 2025, rating: 'PG-13', dur: 7500, tier: PlanTier.PREMIUM, cat: 'sci-fi-originals', genres: ['sci-fi', 'action'], featured: false, director: 'Yuki Tanaka', cast: ['Ren Sato', 'Hana Mori'] },
];

async function main() {
  console.log('Seeding StreamSphere database...');

  const defaultPassHash = await argon2.hash('StreamSphere123!');

  // 1. Role Definitions
  const roleConfigs = [
    { name: UserRole.VIEWER, description: 'Standard streaming viewer', permissions: ['catalog:read', 'playback:authorize', 'playlists:manage_own'] },
    { name: UserRole.CONTENT_EDITOR, description: 'Creates, edits, and publishes catalog metadata and media', permissions: ['catalog:read', 'catalog:write', 'catalog:publish', 'media:upload'] },
    { name: UserRole.MEDIA_OPS, description: 'Monitors transcoding jobs, renditions, and storage health', permissions: ['jobs:read', 'jobs:retry', 'jobs:manage_renditions', 'system:health'] },
    { name: UserRole.SUBSCRIPTION_SUPPORT, description: 'Handles subscriber issues and sandbox billing actions', permissions: ['subscription:support_read', 'subscription:support_action', 'analytics:read'] },
    { name: UserRole.ADMIN, description: 'Full platform administrator', permissions: ['*'] },
  ];

  const roleMap = new Map<UserRole, string>();
  for (const rc of roleConfigs) {
    const r = await prisma.roleDefinition.upsert({
      where: { name: rc.name },
      update: { description: rc.description, permissions: rc.permissions },
      create: rc,
    });
    roleMap.set(rc.name, r.id);
  }

  // 2. Demo Users for all 5 roles + an expired viewer
  const demoUsers = [
    { email: 'viewer@streamsphere.local', displayName: 'Alex Viewer (Premium)', role: UserRole.VIEWER },
    { email: 'expired.viewer@streamsphere.local', displayName: 'Sam Expired', role: UserRole.VIEWER },
    { email: 'editor@streamsphere.local', displayName: 'Clara Content Editor', role: UserRole.CONTENT_EDITOR },
    { email: 'mediaops@streamsphere.local', displayName: 'Devon Media Ops', role: UserRole.MEDIA_OPS },
    { email: 'support@streamsphere.local', displayName: 'Jordan Sub Support', role: UserRole.SUBSCRIPTION_SUPPORT },
    { email: 'admin@streamsphere.local', displayName: 'Morgan Platform Admin', role: UserRole.ADMIN },
  ];

  const userMap = new Map<string, string>();
  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { displayName: u.displayName, role: u.role, roleId: roleMap.get(u.role), isDemo: true, isActive: true },
      create: {
        email: u.email,
        passwordHash: defaultPassHash,
        displayName: u.displayName,
        role: u.role,
        roleId: roleMap.get(u.role),
        isDemo: true,
        isActive: true,
      },
    });
    userMap.set(u.email, user.id);
  }

  // 3. Subscription Plans (integer minor units)
  const plansData = [
    {
      name: 'Free',
      tier: PlanTier.FREE,
      description: 'Ad-supported access to StreamSphere Free Originals and Documentaries in 720p.',
      priceCents: 0,
      maxQuality: '720p',
      maxDevices: 1,
      maxConcurrentStreams: 1,
      features: ['720p HD Streaming', '1 Registered Device', '1 Concurrent Stream', 'Free Catalog Access'],
    },
    {
      name: 'Standard',
      tier: PlanTier.STANDARD,
      description: 'Full HD 1080p streaming across 3 devices with Standard library access.',
      priceCents: 999,
      maxQuality: '1080p',
      maxDevices: 3,
      maxConcurrentStreams: 2,
      features: ['1080p Full HD', '3 Registered Devices', '2 Concurrent Streams', 'Standard + Free Catalog'],
    },
    {
      name: 'Premium',
      tier: PlanTier.PREMIUM,
      description: 'Unlimited 1080p/4K-ready master streaming, 5 devices, 4 concurrent streams, and all Originals.',
      priceCents: 1699,
      maxQuality: '1080p',
      maxDevices: 5,
      maxConcurrentStreams: 4,
      features: ['1080p Ultra Bitrate', '5 Registered Devices', '4 Concurrent Streams', 'Full Catalog + Early Originals'],
    },
  ];

  const planMap = new Map<PlanTier, string>();
  for (const p of plansData) {
    const plan = await prisma.subscriptionPlan.upsert({
      where: { tier: p.tier },
      update: p,
      create: p,
    });
    planMap.set(p.tier, plan.id);
  }

  // 4. Subscriptions (Active Premium for viewer, Expired Standard for expired.viewer)
  const viewerId = userMap.get('viewer@streamsphere.local')!;
  const expiredViewerId = userMap.get('expired.viewer@streamsphere.local')!;
  const editorId = userMap.get('editor@streamsphere.local')!;
  const adminId = userMap.get('admin@streamsphere.local')!;

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 86400 * 1000);
  const ago10Days = new Date(now.getTime() - 10 * 86400 * 1000);
  const ago40Days = new Date(now.getTime() - 40 * 86400 * 1000);

  await prisma.subscription.upsert({
    where: { externalSubId: 'sandbox_sub_viewer_active' },
    update: { status: SubscriptionStatus.ACTIVE, currentPeriodEnd: in30Days, planId: planMap.get(PlanTier.PREMIUM)! },
    create: {
      userId: viewerId,
      planId: planMap.get(PlanTier.PREMIUM)!,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: now,
      currentPeriodEnd: in30Days,
      externalSubId: 'sandbox_sub_viewer_active',
    },
  });

  await prisma.subscription.upsert({
    where: { externalSubId: 'sandbox_sub_expired' },
    update: { status: SubscriptionStatus.EXPIRED, currentPeriodEnd: ago10Days },
    create: {
      userId: expiredViewerId,
      planId: planMap.get(PlanTier.STANDARD)!,
      status: SubscriptionStatus.EXPIRED,
      currentPeriodStart: ago40Days,
      currentPeriodEnd: ago10Days,
      externalSubId: 'sandbox_sub_expired',
    },
  });

  // 5. Categories & Genres
  const categoriesData = [
    { name: 'Sci-Fi Originals', slug: 'sci-fi-originals', sortOrder: 1 },
    { name: 'Action Blockbusters', slug: 'action-blockbusters', sortOrder: 2 },
    { name: 'Thrillers', slug: 'thrillers', sortOrder: 3 },
    { name: 'Drama Series', slug: 'drama-series', sortOrder: 4 },
    { name: 'Documentaries', slug: 'documentaries', sortOrder: 5 },
    { name: 'Animation', slug: 'animation', sortOrder: 6 },
    { name: 'Comedy Specials', slug: 'comedy-specials', sortOrder: 7 },
  ];
  const catMap = new Map<string, string>();
  for (const c of categoriesData) {
    const cat = await prisma.category.upsert({ where: { slug: c.slug }, update: c, create: c });
    catMap.set(c.slug, cat.id);
  }

  const genresList = ['Sci-Fi', 'Action', 'Thriller', 'Drama', 'Mystery', 'Documentary', 'Adventure', 'Animation', 'Fantasy', 'Comedy'];
  const genreMap = new Map<string, string>();
  for (const name of genresList) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const g = await prisma.genre.upsert({ where: { slug }, update: { name }, create: { name, slug } });
    genreMap.set(slug, g.id);
  }

  // 6. Seed 22 Catalog Titles + Episodes + Media Assets + Renditions + Thumbnails + Processing Jobs
  const contentIds: string[] = [];
  for (let i = 0; i < TITLES.length; i++) {
    const t = TITLES[i];
    const posterUrl = `/api/v1/artwork/${t.slug}?type=poster`;
    const backdropUrl = `/api/v1/artwork/${t.slug}?type=backdrop`;

    const content = await prisma.content.upsert({
      where: { slug: t.slug },
      update: {
        title: t.title,
        status: ContentStatus.PUBLISHED,
        requiredTier: t.tier,
        featured: t.featured,
        posterUrl,
        backdropUrl,
      },
      create: {
        title: t.title,
        slug: t.slug,
        synopsis: `${t.title} is an original StreamSphere ${t.type.toLowerCase()} exploring high-stakes storytelling, stunning cinematography, and immersive sound design.`,
        type: t.type,
        status: ContentStatus.PUBLISHED,
        releaseYear: t.year,
        maturityRating: t.rating,
        durationSeconds: t.dur,
        requiredTier: t.tier,
        featured: t.featured,
        posterUrl,
        backdropUrl,
        viewCount: 1500 + (22 - i) * 320,
        publishedAt: new Date(now.getTime() - i * 86400 * 1000),
        categoryId: catMap.get(t.cat)!,
      },
    });
    contentIds.push(content.id);

    await prisma.contentMetadata.upsert({
      where: { contentId: content.id },
      update: { director: t.director, cast: t.cast },
      create: {
        contentId: content.id,
        director: t.director,
        cast: t.cast,
        language: 'English',
        country: 'US',
        subtitles: ['en', 'es', 'fr'],
        tags: [t.cat, ...t.genres],
        schemaVersion: '1.0.0',
      },
    });

    for (const gSlug of t.genres) {
      const gId = genreMap.get(gSlug);
      if (gId) {
        await prisma.contentGenre.upsert({
          where: { contentId_genreId: { contentId: content.id, genreId: gId } },
          update: {},
          create: { contentId: content.id, genreId: gId },
        });
      }
    }

    let firstEpisodeId: string | null = null;
    if (t.type === ContentType.SERIES) {
      for (let ep = 1; ep <= 3; ep++) {
        const episode = await prisma.episode.upsert({
          where: { contentId_seasonNumber_episodeNumber: { contentId: content.id, seasonNumber: 1, episodeNumber: ep } },
          update: {},
          create: {
            contentId: content.id,
            seasonNumber: 1,
            episodeNumber: ep,
            title: `Episode ${ep}: ${ep === 1 ? 'Ignition' : ep === 2 ? 'Divergence' : 'Convergence'}`,
            synopsis: `Chapter ${ep} of ${t.title} Season 1.`,
            durationSeconds: t.dur,
            thumbnailUrl: backdropUrl,
          },
        });
        if (ep === 1) firstEpisodeId = episode.id;
      }
    }

    // Create MediaAsset + Renditions + ProcessingJob if none exist
    const existingAssets = await prisma.mediaAsset.count({ where: { contentId: content.id } });
    if (existingAssets === 0) {
      const asset = await prisma.mediaAsset.create({
        data: {
          contentId: content.id,
          episodeId: firstEpisodeId,
          uploadedById: editorId,
          originalFilename: `${t.slug}-master.mp4`,
          mimeType: 'video/mp4',
          fileSizeBytes: BigInt(1024 * 1024 * 45),
          storageBucket: 'streamsphere-private',
          storageKey: `masters/${t.slug}/master.mp4`,
          durationSeconds: t.dur,
          width: 1920,
          height: 1080,
          videoCodec: 'h264',
          audioCodec: 'aac',
          status: MediaAssetStatus.READY,
        },
      });

      const renditions = [
        { quality: '360p', width: 640, height: 360, bitrateKbps: 800 },
        { quality: '720p', width: 1280, height: 720, bitrateKbps: 2500 },
        { quality: '1080p', width: 1920, height: 1080, bitrateKbps: 5000 },
      ];
      for (const r of renditions) {
        await prisma.rendition.create({
          data: {
            mediaAssetId: asset.id,
            quality: r.quality,
            width: r.width,
            height: r.height,
            bitrateKbps: r.bitrateKbps,
            codec: 'h264',
            format: 'hls',
            storageKey: `hls/${t.slug}/${r.quality}/stream.m3u8`,
            playlistKey: `hls/${t.slug}/${r.quality}/stream.m3u8`,
            sizeBytes: BigInt(r.bitrateKbps * 1024),
            isReady: true,
          },
        });
      }

      await prisma.thumbnail.create({
        data: {
          contentId: content.id,
          mediaAssetId: asset.id,
          storageKey: `thumbnails/${t.slug}/primary.svg`,
          publicUrl: posterUrl,
          width: 1280,
          height: 720,
          timestampSec: 15,
          isPrimary: true,
        },
      });

      await prisma.processingJob.create({
        data: {
          mediaAssetId: asset.id,
          idempotencyKey: `seed-job-${t.slug}`,
          jobType: 'TRANSCODE_AND_PROBE',
          status: i === 21 ? ProcessingJobStatus.FAILED : ProcessingJobStatus.COMPLETED,
          attempts: 1,
          progressPct: i === 21 ? 45 : 100,
          workerId: 'worker-seed-01',
          errorMessage: i === 21 ? 'Simulated transient transcode timeout for Media Ops retry demo' : null,
          logs: [
            { ts: now.toISOString(), level: 'INFO', msg: `Probed ${t.slug}-master.mp4 (1920x1080 h264/aac)` },
            { ts: now.toISOString(), level: i === 21 ? 'ERROR' : 'INFO', msg: i === 21 ? 'FFmpeg exited with simulated timeout' : 'Generated 360p, 720p, 1080p HLS renditions' },
          ],
          startedAt: new Date(now.getTime() - 60000),
          completedAt: i === 21 ? null : now,
        },
      });
    }
  }

  // 7. Devices, Watch Progress, Watch History, Playlists, Notifications, Support, Settings
  const viewerDevice = await prisma.device.upsert({
    where: { userId_fingerprint: { userId: viewerId, fingerprint: 'web-chrome-seed-01' } },
    update: {},
    create: {
      userId: viewerId,
      name: 'Chrome on Windows',
      type: DeviceType.WEB,
      fingerprint: 'web-chrome-seed-01',
    },
  });

  await prisma.device.upsert({
    where: { userId_fingerprint: { userId: expiredViewerId, fingerprint: 'web-firefox-seed-02' } },
    update: {},
    create: {
      userId: expiredViewerId,
      name: 'Firefox Desktop',
      type: DeviceType.WEB,
      fingerprint: 'web-firefox-seed-02',
    },
  });

  // Watch Progress & History for Viewer
  for (let i = 0; i < 4; i++) {
    const cId = contentIds[i];
    const existingProg = await prisma.watchProgress.findFirst({ where: { userId: viewerId, contentId: cId, episodeId: null } });
    if (!existingProg) {
      await prisma.watchProgress.create({
        data: {
          userId: viewerId,
          contentId: cId,
          positionSeconds: 1200 + i * 450,
          durationSeconds: 7000,
          completed: i === 3,
          lastClientTimestamp: BigInt(Date.now() - i * 3600000),
        },
      });
    }
  }

  const historyCount = await prisma.watchHistory.count({ where: { userId: viewerId } });
  if (historyCount === 0) {
    for (let i = 0; i < 6; i++) {
      await prisma.watchHistory.create({
        data: {
          userId: viewerId,
          contentId: contentIds[i],
          watchedSeconds: 1800 + i * 300,
          completed: i % 2 === 0,
          watchedAt: new Date(now.getTime() - i * 86400 * 1000),
        },
      });
    }
  }

  // Playlist
  const existingPlaylist = await prisma.playlist.findFirst({ where: { userId: viewerId, name: 'Weekend Sci-Fi Marathon' } });
  if (!existingPlaylist) {
    const pl = await prisma.playlist.create({
      data: {
        userId: viewerId,
        name: 'Weekend Sci-Fi Marathon',
        description: 'Top cyberpunk and deep-space titles queued for the weekend.',
        isPublic: false,
      },
    });
    for (let i = 0; i < 3; i++) {
      await prisma.playlistItem.create({
        data: { playlistId: pl.id, contentId: contentIds[i], position: i },
      });
    }
  }

  // Playback session sample
  const existingSession = await prisma.playbackSession.findFirst({ where: { userId: viewerId } });
  if (!existingSession) {
    await prisma.playbackSession.create({
      data: {
        userId: viewerId,
        contentId: contentIds[0],
        deviceId: viewerDevice.id,
        tokenJti: randomUUID(),
        quality: '1080p',
        status: PlaybackSessionStatus.ENDED,
        expiresAt: ago10Days,
        endedAt: ago10Days,
      },
    });
  }

  // Notifications
  const notifCount = await prisma.notification.count({ where: { userId: viewerId } });
  if (notifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: viewerId,
          type: 'SUBSCRIPTION',
          title: 'Premium Plan Active',
          message: 'Your StreamSphere Premium subscription is active with 4 concurrent streams.',
          channel: 'IN_APP',
        },
        {
          userId: viewerId,
          type: 'CONTENT',
          title: 'New Release: Neon Horizon',
          message: 'Watch Neon Horizon in 1080p Full HD now.',
          channel: 'IN_APP',
        },
      ],
    });
  }

  // Support Request
  const supportCount = await prisma.supportRequest.count();
  if (supportCount === 0) {
    await prisma.supportRequest.create({
      data: {
        userId: expiredViewerId,
        subject: 'Renewal inquiry for Standard Plan',
        description: 'My sandbox subscription expired and I would like assistance verifying my account status.',
      },
    });
  }

  // Platform Settings
  const settings = [
    { key: 'playback.token_ttl_seconds', value: 120, description: 'Short-lived playback token TTL in seconds' },
    { key: 'playback.heartbeat_interval_seconds', value: 30, description: 'Client heartbeat interval' },
    { key: 'security.demo_accounts_enabled', value: true, description: 'Toggle demo account login banner' },
    { key: 'transcoding.default_qualities', value: ['360p', '720p', '1080p'], description: 'Target HLS ladder' },
  ];
  for (const s of settings) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: { value: s.value, description: s.description },
      create: s,
    });
  }

  // Audit Log
  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'PLATFORM_SEEDED',
        resource: 'System',
        details: { titlesSeeded: TITLES.length, demoUsers: demoUsers.length },
      },
    });
  }

  console.log('StreamSphere seed complete!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { Router } from 'express';
import { prisma, ContentStatus } from '@streamsphere/database';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { recommendationsClient } from '../lib/integrations';

export const watchRouter = Router();

watchRouter.get('/continue', requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.watchProgress.findMany({
      where: { userId: req.user!.id, completed: false, positionSeconds: { gt: 0 } },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      include: {
        content: {
          select: { id: true, title: true, slug: true, posterUrl: true, backdropUrl: true, type: true, durationSeconds: true, requiredTier: true },
        },
        episode: { select: { id: true, seasonNumber: true, episodeNumber: true, title: true } },
      },
    });
    res.json({
      items: items.map((i) => ({
        ...i,
        lastClientTimestamp: Number(i.lastClientTimestamp),
      })),
    });
  } catch (err) {
    next(err);
  }
});

watchRouter.get('/history', requireAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const [items, total] = await Promise.all([
      prisma.watchHistory.findMany({
        where: { userId: req.user!.id },
        orderBy: { watchedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          content: {
            select: { id: true, title: true, slug: true, posterUrl: true, type: true, releaseYear: true },
          },
        },
      }),
      prisma.watchHistory.count({ where: { userId: req.user!.id } }),
    ]);
    res.json({ items, pagination: { page, limit, total } });
  } catch (err) {
    next(err);
  }
});

watchRouter.get('/recommendations', optionalAuth, async (req, res, next) => {
  try {
    const contents = await prisma.content.findMany({
      where: { status: ContentStatus.PUBLISHED },
      include: { category: true, genres: { include: { genre: true } } },
      take: 50,
    });

    const history = req.user
      ? await prisma.watchHistory.findMany({
          where: { userId: req.user.id },
          orderBy: { watchedAt: 'desc' },
          take: 30,
          include: {
            content: { include: { category: true, genres: { include: { genre: true } } } },
          },
        })
      : [];

    const nowMs = Date.now();
    const catalogPayload = contents.map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category.name,
      genres: c.genres.map((g) => g.genre.name),
      view_count: c.viewCount,
      release_year: c.releaseYear,
      days_since_published: Math.max(0, Math.floor((nowMs - (c.publishedAt || c.createdAt).getTime()) / 86400000)),
    }));

    const historyPayload = history.map((h) => ({
      content_id: h.contentId,
      genres: h.content.genres.map((g) => g.genre.name),
      category: h.content.category.name,
      watched_seconds: h.watchedSeconds,
      duration_seconds: Math.max(1, h.content.durationSeconds),
      completed: h.completed,
    }));

    let recData: any;
    try {
      recData = await recommendationsClient.getRecommendations({
        user_id: req.user?.id || 'anonymous',
        catalog: catalogPayload,
        history: historyPayload,
        limit: 10,
      });
    } catch {
      // Deterministic in-process fallback if Python service is offline
      const sorted = [...contents].sort((a, b) => b.viewCount - a.viewCount).slice(0, 10);
      recData = {
        strategy: 'api-popularity-fallback',
        is_new_user_fallback: true,
        recommendations: sorted.map((c) => ({ content_id: c.id, title: c.title, score: c.viewCount, reasons: ['Popular in StreamSphere'] })),
        popular: sorted.map((c) => ({ content_id: c.id, title: c.title, score: c.viewCount, reasons: ['Popular'] })),
        recently_added: contents.slice(0, 10).map((c) => ({ content_id: c.id, title: c.title, score: 100, reasons: ['Recently added'] })),
      };
    }

    const contentById = new Map(contents.map((c) => [c.id, { ...c, genres: c.genres.map((g) => g.genre) }]));
    const hydrate = (list: Array<{ content_id: string; score: number; reasons: string[] }>) =>
      list
        .map((item) => {
          const c = contentById.get(item.content_id);
          return c ? { ...c, recommendationScore: item.score, reasons: item.reasons } : null;
        })
        .filter(Boolean);

    res.json({
      strategy: recData.strategy,
      isNewUserFallback: recData.is_new_user_fallback,
      recommendations: hydrate(recData.recommendations || []),
      popular: hydrate(recData.popular || []),
      recentlyAdded: hydrate(recData.recently_added || []),
    });
  } catch (err) {
    next(err);
  }
});

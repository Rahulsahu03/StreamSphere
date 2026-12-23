import { Router } from 'express';
import { prisma } from '@streamsphere/database';
import { updateUserRoleSchema } from '@streamsphere/shared';
import { requireAuth, requirePermission } from '../middleware/auth';
import { recommendationsClient } from '../lib/integrations';

export const adminRouter = Router();

adminRouter.get('/users', requireAuth, requirePermission('users:manage'), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isActive: true,
        isDemo: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id', requireAuth, requirePermission('users:manage'), async (req, res, next) => {
  try {
    const data = updateUserRoleSchema.parse(req.body);
    const id = String(req.params.id);
    const updated = await prisma.user.update({
      where: { id },
      data: { role: data.role, ...(data.isActive !== undefined ? { isActive: data.isActive } : {}) },
      select: { id: true, email: true, displayName: true, role: true, isActive: true },
    });
    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'USER_ROLE_UPDATED',
        resource: 'User',
        resourceId: updated.id,
        requestId: req.requestId,
        details: data,
      },
    });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/analytics', requireAuth, requirePermission('analytics:read'), async (_req, res, next) => {
  try {
    const [totalUsers, totalContent, activeSubscriptions, activeStreams, failedJobs, history] = await Promise.all([
      prisma.user.count(),
      prisma.content.count({ where: { status: 'PUBLISHED' } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } } }),
      prisma.playbackSession.count({ where: { status: 'ACTIVE', expiresAt: { gt: new Date() } } }),
      prisma.processingJob.count({ where: { status: 'FAILED' } }),
      prisma.watchHistory.findMany({
        take: 200,
        include: { content: { include: { category: true, genres: { include: { genre: true } } } } },
      }),
    ]);

    let viewingAnalytics: any = {
      total_watch_events: history.length,
      total_watch_seconds: history.reduce((acc, h) => acc + h.watchedSeconds, 0),
      average_watch_seconds: history.length ? Math.round(history.reduce((acc, h) => acc + h.watchedSeconds, 0) / history.length) : 0,
      overall_completion_rate: history.length ? Number((history.filter((h) => h.completed).length / history.length).toFixed(4)) : 0,
      category_popularity: [],
    };

    try {
      viewingAnalytics = await recommendationsClient.getViewingAnalytics(
        history.map((h) => ({
          content_id: h.contentId,
          genres: h.content.genres.map((g) => g.genre.name),
          category: h.content.category.name,
          watched_seconds: h.watchedSeconds,
          duration_seconds: Math.max(1, h.content.durationSeconds),
          completed: h.completed,
        }))
      );
    } catch {
      // Fallback already computed
    }

    res.json({
      platform: {
        totalUsers,
        totalContent,
        activeSubscriptions,
        activeStreams,
        failedJobs,
      },
      viewing: viewingAnalytics,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', requireAuth, requirePermission('audit:read'), async (req, res, next) => {
  try {
    const limit = Math.min(100, Number(req.query.limit || 50));
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { actor: { select: { email: true, role: true } } },
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', requireAuth, requirePermission('settings:manage'), async (_req, res, next) => {
  try {
    const settings = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/settings/:key', requireAuth, requirePermission('settings:manage'), async (req, res, next) => {
  try {
    const key = String(req.params.key);
    const updated = await prisma.platformSetting.upsert({
      where: { key },
      update: { value: req.body?.value },
      create: { key, value: req.body?.value, description: req.body?.description || null },
    });
    res.json({ setting: updated });
  } catch (err) {
    next(err);
  }
});

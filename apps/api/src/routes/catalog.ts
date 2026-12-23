import { Router } from 'express';
import { prisma, ContentStatus, ContentType, PlanTier } from '@streamsphere/database';
import { AppError, ErrorCode, createContentSchema, updateContentSchema } from '@streamsphere/shared';
import { optionalAuth, requireAuth, requirePermission } from '../middleware/auth';

export const catalogRouter = Router();

catalogRouter.get('/', optionalAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const type = req.query.type as ContentType | undefined;
    const category = req.query.category as string | undefined;
    const genre = req.query.genre as string | undefined;
    const tier = req.query.tier as PlanTier | undefined;
    const q = (req.query.q as string | undefined)?.trim();
    const sort = (req.query.sort as string) || 'newest';
    const includeUnpublished = req.query.includeUnpublished === 'true' &&
      req.user && ['CONTENT_EDITOR', 'ADMIN', 'MEDIA_OPS'].includes(req.user.role);

    const where: any = {};
    if (!includeUnpublished) {
      where.status = ContentStatus.PUBLISHED;
    }
    if (type && ['MOVIE', 'SERIES'].includes(type)) where.type = type;
    if (tier && ['FREE', 'STANDARD', 'PREMIUM'].includes(tier)) where.requiredTier = tier;
    if (category) where.category = { slug: category };
    if (genre) where.genres = { some: { genre: { slug: genre } } };
    if (q) {
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { synopsis: { contains: q, mode: 'insensitive' } },
      ];
    }

    const orderBy: any =
      sort === 'popular'
        ? { viewCount: 'desc' }
        : sort === 'title'
          ? { title: 'asc' }
          : { createdAt: 'desc' };

    const [items, total] = await Promise.all([
      prisma.content.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          category: true,
          genres: { include: { genre: true } },
          _count: { select: { episodes: true } },
        },
      }),
      prisma.content.count({ where }),
    ]);

    res.json({
      items: items.map((c) => ({
        ...c,
        genres: c.genres.map((g) => g.genre),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/categories', requireAuth, requirePermission('catalog:write'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Category name is required');
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const category = await prisma.category.create({
      data: { name, slug, description: req.body?.description || null },
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/genres', async (_req, res, next) => {
  try {
    const genres = await prisma.genre.findMany({ orderBy: { name: 'asc' } });
    res.json({ genres });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/:idOrSlug', optionalAuth, async (req, res, next) => {
  try {
    const idOrSlug = String(req.params.idOrSlug);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    const content = await prisma.content.findFirst({
      where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
      include: {
        category: true,
        metadata: true,
        genres: { include: { genre: true } },
        episodes: { orderBy: [{ seasonNumber: 'asc' }, { episodeNumber: 'asc' }] },
        mediaAssets: {
          include: { renditions: true, thumbnails: true },
        },
      },
    });
    if (!content) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Content not found');
    }
    if (content.status !== ContentStatus.PUBLISHED && (!req.user || !['CONTENT_EDITOR', 'ADMIN', 'MEDIA_OPS'].includes(req.user.role))) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Content not found');
    }

    res.json({
      content: {
        ...content,
        genres: content.genres.map((g) => g.genre),
        mediaAssets: content.mediaAssets.map((a) => ({
          id: a.id,
          status: a.status,
          durationSeconds: a.durationSeconds,
          width: a.width,
          height: a.height,
          renditions: a.renditions.map((r) => ({
            id: r.id,
            quality: r.quality,
            width: r.width,
            height: r.height,
            bitrateKbps: r.bitrateKbps,
            format: r.format,
            isReady: r.isReady,
          })),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/', requireAuth, requirePermission('catalog:write'), async (req, res, next) => {
  try {
    const data = createContentSchema.parse(req.body);
    const slug = data.slug || data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);

    const content = await prisma.$transaction(async (tx) => {
      const created = await tx.content.create({
        data: {
          title: data.title,
          slug,
          synopsis: data.synopsis,
          type: data.type,
          releaseYear: data.releaseYear,
          maturityRating: data.maturityRating,
          durationSeconds: data.durationSeconds,
          requiredTier: data.requiredTier,
          categoryId: data.categoryId,
          featured: data.featured ?? false,
          posterUrl: `/api/v1/artwork/${slug}?type=poster`,
          backdropUrl: `/api/v1/artwork/${slug}?type=backdrop`,
          status: ContentStatus.DRAFT,
        },
      });

      await tx.contentMetadata.create({
        data: {
          contentId: created.id,
          director: data.director,
          cast: data.cast ?? [],
          language: data.language,
          country: data.country,
        },
      });

      for (const genreId of data.genreIds) {
        await tx.contentGenre.create({ data: { contentId: created.id, genreId } });
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CONTENT_CREATED',
          resource: 'Content',
          resourceId: created.id,
          requestId: req.requestId,
        },
      });
      return created;
    });

    res.status(201).json({ content });
  } catch (err) {
    next(err);
  }
});

catalogRouter.patch('/:id', requireAuth, requirePermission('catalog:write'), async (req, res, next) => {
  try {
    const data = updateContentSchema.parse(req.body);
    const updated = await prisma.content.update({
      where: { id: String(req.params.id) },
      data: {
        ...(data.title ? { title: data.title } : {}),
        ...(data.synopsis ? { synopsis: data.synopsis } : {}),
        ...(data.releaseYear ? { releaseYear: data.releaseYear } : {}),
        ...(data.maturityRating ? { maturityRating: data.maturityRating } : {}),
        ...(data.requiredTier ? { requiredTier: data.requiredTier } : {}),
        ...(data.featured !== undefined ? { featured: data.featured } : {}),
      },
    });
    res.json({ content: updated });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/:id/publish', requireAuth, requirePermission('catalog:publish'), async (req, res, next) => {
  try {
    const content = await prisma.content.update({
      where: { id: String(req.params.id) },
      data: { status: ContentStatus.PUBLISHED, publishedAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CONTENT_PUBLISHED',
        resource: 'Content',
        resourceId: content.id,
        requestId: req.requestId,
      },
    });
    res.json({ content });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/:id/unpublish', requireAuth, requirePermission('catalog:publish'), async (req, res, next) => {
  try {
    const content = await prisma.content.update({
      where: { id: String(req.params.id) },
      data: { status: ContentStatus.UNPUBLISHED },
    });
    res.json({ content });
  } catch (err) {
    next(err);
  }
});

import { Router } from 'express';
import { prisma } from '@streamsphere/database';
import { AppError, ErrorCode, addPlaylistItemSchema, createPlaylistSchema } from '@streamsphere/shared';
import { requireAuth } from '../middleware/auth';

export const playlistsRouter = Router();

playlistsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const playlists = await prisma.playlist.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
      include: {
        items: {
          orderBy: { position: 'asc' },
          include: {
            content: {
              select: { id: true, title: true, slug: true, posterUrl: true, type: true, releaseYear: true, requiredTier: true, durationSeconds: true },
            },
          },
        },
      },
    });
    res.json({ playlists });
  } catch (err) {
    next(err);
  }
});

playlistsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createPlaylistSchema.parse(req.body);
    const playlist = await prisma.playlist.create({
      data: {
        userId: req.user!.id,
        name: data.name,
        description: data.description,
        isPublic: data.isPublic,
      },
    });
    res.status(201).json({ playlist });
  } catch (err) {
    next(err);
  }
});

playlistsRouter.post('/:id/items', requireAuth, async (req, res, next) => {
  try {
    const data = addPlaylistItemSchema.parse(req.body);
    const playlist = await prisma.playlist.findUnique({ where: { id: String(req.params.id) } });
    if (!playlist) throw new AppError(404, ErrorCode.NOT_FOUND, 'Playlist not found');
    if (playlist.userId !== req.user!.id) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Cannot modify another user playlist');
    }

    const item = await prisma.playlistItem.upsert({
      where: { playlistId_contentId: { playlistId: playlist.id, contentId: data.contentId } },
      update: { position: data.position ?? 0 },
      create: { playlistId: playlist.id, contentId: data.contentId, position: data.position ?? 0 },
    });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

playlistsRouter.delete('/:id/items/:contentId', requireAuth, async (req, res, next) => {
  try {
    const playlist = await prisma.playlist.findUnique({ where: { id: String(req.params.id) } });
    if (!playlist) throw new AppError(404, ErrorCode.NOT_FOUND, 'Playlist not found');
    if (playlist.userId !== req.user!.id) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Cannot modify another user playlist');
    }
    await prisma.playlistItem.deleteMany({
      where: { playlistId: playlist.id, contentId: String(req.params.contentId) },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

playlistsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const playlist = await prisma.playlist.findUnique({ where: { id: String(req.params.id) } });
    if (!playlist) throw new AppError(404, ErrorCode.NOT_FOUND, 'Playlist not found');
    if (playlist.userId !== req.user!.id) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Cannot delete another user playlist');
    }
    await prisma.playlist.delete({ where: { id: playlist.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

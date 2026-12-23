import { Router } from 'express';
import { prisma, PlaybackSessionStatus } from '@streamsphere/database';
import { AppError, ErrorCode, registerDeviceSchema } from '@streamsphere/shared';
import { requireAuth } from '../middleware/auth';

export const devicesRouter = Router();

devicesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const devices = await prisma.device.findMany({
      where: { userId: req.user!.id },
      orderBy: { lastActiveAt: 'desc' },
    });
    res.json({ devices });
  } catch (err) {
    next(err);
  }
});

devicesRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = registerDeviceSchema.parse(req.body);
    const device = await prisma.device.upsert({
      where: { userId_fingerprint: { userId: req.user!.id, fingerprint: data.fingerprint } },
      update: { name: data.name, type: data.type, isRevoked: false, lastActiveAt: new Date() },
      create: {
        userId: req.user!.id,
        name: data.name,
        type: data.type,
        fingerprint: data.fingerprint,
      },
    });
    res.status(201).json({ device });
  } catch (err) {
    next(err);
  }
});

devicesRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const device = await prisma.device.findUnique({ where: { id: String(req.params.id) } });
    if (!device) throw new AppError(404, ErrorCode.NOT_FOUND, 'Device not found');
    if (device.userId !== req.user!.id) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Cannot revoke another user device');
    }

    await prisma.$transaction([
      prisma.device.update({ where: { id: device.id }, data: { isRevoked: true } }),
      prisma.playbackSession.updateMany({
        where: { deviceId: device.id, status: PlaybackSessionStatus.ACTIVE },
        data: { status: PlaybackSessionStatus.REVOKED, revokedAt: new Date(), revokeReason: 'DEVICE_REVOKED' },
      }),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

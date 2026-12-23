import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { prisma, MediaAssetStatus, ProcessingJobStatus } from '@streamsphere/database';
import { AppError, ErrorCode } from '@streamsphere/shared';
import { requireAuth, requirePermission } from '../middleware/auth';
import { storageAdapter } from '../lib/storage';
import { mediaProcessingClient } from '../lib/integrations';
import { config } from '../config';

export const mediaRouter = Router();

const ALLOWED_MIME = new Set(['video/mp4', 'video/quicktime', 'video/x-matroska', 'video/webm']);
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100MB for local/sandbox demo

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

mediaRouter.post(
  '/upload',
  requireAuth,
  requirePermission('media:upload'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const contentId = String(req.body?.contentId || '');
      if (!contentId) {
        throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'contentId is required');
      }
      const content = await prisma.content.findUnique({ where: { id: contentId } });
      if (!content) {
        throw new AppError(404, ErrorCode.NOT_FOUND, 'Target content not found');
      }

      // Support either multipart file or synthetic upload metadata for fast testing
      const file = req.file;
      const originalFilename = file?.originalname || String(req.body?.filename || '');
      const mimeType = file?.mimetype || String(req.body?.mimeType || '');
      const buffer = file?.buffer || Buffer.from(String(req.body?.syntheticContent || 'SYNTHETIC_MP4_DATA'));

      if (!originalFilename || !ALLOWED_MIME.has(mimeType)) {
        throw new AppError(422, ErrorCode.INVALID_MEDIA, `Unsupported media MIME type: ${mimeType || 'unknown'}`);
      }
      const ext = path.extname(originalFilename).toLowerCase();
      if (!['.mp4', '.mov', '.mkv', '.webm'].includes(ext)) {
        throw new AppError(422, ErrorCode.INVALID_MEDIA, `Unsupported file extension: ${ext}`);
      }

      const assetId = crypto.randomUUID();
      const safeName = path.basename(originalFilename).replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageKey = `masters/${assetId}/${safeName}`;
      const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      await storageAdapter.putObject(config.minioBucketPrivate, storageKey, buffer);

      const idempotencyKey = `job-${assetId}`;
      const { asset, job } = await prisma.$transaction(async (tx) => {
        const createdAsset = await tx.mediaAsset.create({
          data: {
            id: assetId,
            contentId,
            uploadedById: req.user!.id,
            originalFilename: safeName,
            mimeType,
            fileSizeBytes: BigInt(buffer.length),
            storageBucket: config.minioBucketPrivate,
            storageKey,
            checksumSha256,
            status: MediaAssetStatus.UPLOADED,
          },
        });
        const createdJob = await tx.processingJob.create({
          data: {
            mediaAssetId: createdAsset.id,
            idempotencyKey,
            jobType: 'TRANSCODE_AND_PROBE',
            status: ProcessingJobStatus.QUEUED,
            logs: [{ ts: new Date().toISOString(), level: 'INFO', msg: 'Media uploaded and queued for processing' }],
          },
        });
        return { asset: createdAsset, job: createdJob };
      });

      // Trigger Python media-processing service asynchronously or inline if available
      mediaProcessingClient
        .processAsset({
          job_id: job.id,
          idempotency_key: job.idempotencyKey,
          asset_id: asset.id,
          source_relative_path: `${config.minioBucketPrivate}/${storageKey}`,
          filename: safeName,
          mime_type: mimeType,
          file_size_bytes: buffer.length,
        })
        .then(async (result: any) => {
          await prisma.$transaction(async (tx) => {
            await tx.mediaAsset.update({
              where: { id: asset.id },
              data: {
                status: MediaAssetStatus.READY,
                durationSeconds: result.duration_seconds,
                width: result.width,
                height: result.height,
                videoCodec: result.video_codec,
                audioCodec: result.audio_codec,
              },
            });
            for (const r of result.renditions || []) {
              await tx.rendition.upsert({
                where: { mediaAssetId_quality_format: { mediaAssetId: asset.id, quality: r.quality, format: r.format } },
                update: { isReady: true },
                create: {
                  mediaAssetId: asset.id,
                  quality: r.quality,
                  width: r.width,
                  height: r.height,
                  bitrateKbps: r.bitrate_kbps,
                  codec: r.codec,
                  format: r.format,
                  storageKey: r.playlist_key,
                  playlistKey: r.playlist_key,
                  sizeBytes: BigInt(r.size_bytes || 0),
                },
              });
            }
            await tx.processingJob.update({
              where: { id: job.id },
              data: {
                status: ProcessingJobStatus.COMPLETED,
                progressPct: 100,
                completedAt: new Date(),
                logs: [
                  { ts: new Date().toISOString(), level: 'INFO', msg: `Completed via ${result.mode} mode` },
                ],
              },
            });
          });
        })
        .catch(() => {
          // Leave queued for worker or manual retry
        });

      res.status(201).json({
        asset: { ...asset, fileSizeBytes: Number(asset.fileSizeBytes) },
        job,
      });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.get('/assets', requireAuth, requirePermission('media:read'), async (_req, res, next) => {
  try {
    const assets = await prisma.mediaAsset.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        content: { select: { id: true, title: true, slug: true } },
        renditions: true,
      },
    });
    res.json({
      assets: assets.map((a) => ({
        ...a,
        fileSizeBytes: Number(a.fileSizeBytes),
        renditions: a.renditions.map((r) => ({ ...r, sizeBytes: Number(r.sizeBytes) })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

mediaRouter.get('/jobs', requireAuth, requirePermission('jobs:read'), async (req, res, next) => {
  try {
    const status = req.query.status as ProcessingJobStatus | undefined;
    const jobs = await prisma.processingJob.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        mediaAsset: {
          select: {
            id: true,
            originalFilename: true,
            content: { select: { id: true, title: true } },
          },
        },
      },
    });
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

mediaRouter.post('/jobs/:id/retry', requireAuth, requirePermission('jobs:retry'), async (req, res, next) => {
  try {
    const job = await prisma.processingJob.findUnique({
      where: { id: String(req.params.id) },
      include: { mediaAsset: true },
    });
    if (!job) throw new AppError(404, ErrorCode.NOT_FOUND, 'Processing job not found');

    const updated = await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: ProcessingJobStatus.QUEUED,
        attempts: { increment: 1 },
        errorMessage: null,
        progressPct: 0,
        logs: [
          ...(Array.isArray(job.logs) ? job.logs : []),
          { ts: new Date().toISOString(), level: 'INFO', msg: `Manual retry triggered by ${req.user!.email}` },
        ],
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'PROCESSING_JOB_RETRIED',
        resource: 'ProcessingJob',
        resourceId: job.id,
        requestId: req.requestId,
      },
    });

    res.json({ job: updated });
  } catch (err) {
    next(err);
  }
});

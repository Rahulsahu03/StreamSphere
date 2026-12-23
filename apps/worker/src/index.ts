import 'dotenv/config';
import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { prisma, MediaAssetStatus, ProcessingJobStatus } from '@streamsphere/database';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const MEDIA_PROCESSING_URL = process.env.MEDIA_PROCESSING_URL || 'http://localhost:8001';
const INTERNAL_SERVICE_SECRET = process.env.INTERNAL_SERVICE_SECRET || 'dev-internal-service-secret-32chars';

export interface MediaJobPayload {
  jobId: string;
  idempotencyKey: string;
  assetId: string;
  sourceRelativePath: string;
  filename: string;
  mimeType: string;
  fileSizeBytes: number;
}

export async function processMediaJobData(data: MediaJobPayload) {
  // Check idempotency in DB first
  const existing = await prisma.processingJob.findUnique({ where: { id: data.jobId } });
  if (existing?.status === ProcessingJobStatus.COMPLETED) {
    return { skipped: true, reason: 'Already completed' };
  }

  await prisma.processingJob.update({
    where: { id: data.jobId },
    data: { status: ProcessingJobStatus.PROCESSING, startedAt: new Date(), attempts: { increment: 1 } },
  });

  const res = await fetch(`${MEDIA_PROCESSING_URL}/api/v1/process`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Service-Key': INTERNAL_SERVICE_SECRET,
    },
    body: JSON.stringify({
      job_id: data.jobId,
      idempotency_key: data.idempotencyKey,
      asset_id: data.assetId,
      source_relative_path: data.sourceRelativePath,
      filename: data.filename,
      mime_type: data.mimeType,
      file_size_bytes: data.fileSizeBytes,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    await prisma.processingJob.update({
      where: { id: data.jobId },
      data: { status: ProcessingJobStatus.FAILED, errorMessage: errText },
    });
    throw new Error(`Media processing failed: ${errText}`);
  }

  const result: any = await res.json();
  await prisma.$transaction(async (tx) => {
    await tx.mediaAsset.update({
      where: { id: data.assetId },
      data: {
        status: MediaAssetStatus.READY,
        durationSeconds: result.duration_seconds,
        width: result.width,
        height: result.height,
        videoCodec: result.video_codec,
        audioCodec: result.audio_codec,
      },
    });
    await tx.processingJob.update({
      where: { id: data.jobId },
      data: { status: ProcessingJobStatus.COMPLETED, progressPct: 100, completedAt: new Date() },
    });
  });

  return { completed: true, mode: result.mode };
}

function startWorker() {
  const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
  const worker = new Worker(
    'media-processing',
    async (job: Job<MediaJobPayload>) => processMediaJobData(job.data),
    { connection, concurrency: 2 }
  );

  worker.on('completed', (job) => {
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'INFO', msg: 'BullMQ job completed', jobId: job.id }));
  });

  worker.on('failed', (job, err) => {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'ERROR', msg: 'BullMQ job failed', jobId: job?.id, error: err.message }));
  });

  const shutdown = async () => {
    await worker.close();
    await connection.quit();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  startWorker();
}

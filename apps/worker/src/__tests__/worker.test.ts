import { describe, it, expect, vi } from 'vitest';
import { processMediaJobData } from '../index';

const mockPrisma = vi.hoisted(() => ({
  processingJob: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  mediaAsset: { update: vi.fn() },
  $transaction: vi.fn(async (fn: any) => fn(mockPrisma)),
}));

vi.mock('@streamsphere/database', async () => {
  const actual = await vi.importActual<any>('@streamsphere/database');
  return { ...actual, prisma: mockPrisma };
});

describe('BullMQ Media Worker', () => {
  it('skips already completed jobs idempotently', async () => {
    mockPrisma.processingJob.findUnique.mockResolvedValue({ id: 'j1', status: 'COMPLETED' });
    const res = await processMediaJobData({
      jobId: 'j1',
      idempotencyKey: 'idem-j1',
      assetId: 'a1',
      sourceRelativePath: 'masters/a1.mp4',
      filename: 'a1.mp4',
      mimeType: 'video/mp4',
      fileSizeBytes: 1024,
    });
    expect(res.skipped).toBe(true);
    expect(mockPrisma.processingJob.update).not.toHaveBeenCalled();
  });
});

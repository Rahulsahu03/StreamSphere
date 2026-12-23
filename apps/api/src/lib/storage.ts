import fs from 'fs/promises';
import path from 'path';
import { config } from '../config';
import { AppError, ErrorCode } from '@streamsphere/shared';

export interface StorageObject {
  bucket: string;
  key: string;
  sizeBytes: number;
  provider: 'local' | 'minio-sandbox';
}

export class StorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir = config.localStoragePath) {
    this.baseDir = path.resolve(baseDir);
  }

  resolveSafe(key: string): string {
    if (!key || key.includes('\0')) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Invalid storage key');
    }
    const cleanKey = key.replace(/^\/+/, '');
    const target = path.resolve(this.baseDir, cleanKey);
    if (!target.startsWith(this.baseDir + path.sep) && target !== this.baseDir) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Path traversal blocked');
    }
    return target;
  }

  async putObject(bucket: string, key: string, data: Buffer): Promise<StorageObject> {
    const fullPath = this.resolveSafe(path.posix.join(bucket, key));
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, data);
    return {
      bucket,
      key,
      sizeBytes: data.length,
      provider: config.storageProvider === 'minio' ? 'minio-sandbox' : 'local',
    };
  }

  async getObject(bucket: string, key: string): Promise<Buffer | null> {
    const fullPath = this.resolveSafe(path.posix.join(bucket, key));
    try {
      return await fs.readFile(fullPath);
    } catch {
      return null;
    }
  }

  async exists(bucket: string, key: string): Promise<boolean> {
    const fullPath = this.resolveSafe(path.posix.join(bucket, key));
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async healthCheck(): Promise<{ ok: boolean; provider: string }> {
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
      return { ok: true, provider: config.storageProvider };
    } catch {
      return { ok: false, provider: config.storageProvider };
    }
  }
}

export const storageAdapter = new StorageAdapter();

import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import type { StorageMetadata, StorageService } from './StorageService';

export class LocalStorageService implements StorageService {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = resolve(baseDir);
  }

  async save(relativePath: string, data: Buffer): Promise<string> {
    const target = this.resolveSafe(relativePath);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);

    const storedPath = relative(this.baseDir, target).replace(/\\/g, '/');
    return storedPath;
  }

  async read(path: string): Promise<Buffer> {
    const target = this.resolveSafe(path);
    return readFile(target);
  }

  async delete(path: string): Promise<void> {
    const target = this.resolveSafe(path);
    await rm(target, { force: true });
  }

  async exists(path: string): Promise<boolean> {
    try {
      await stat(this.resolveSafe(path));
      return true;
    } catch {
      return false;
    }
  }

  async getMetadata(path: string): Promise<StorageMetadata | null> {
    try {
      const target = this.resolveSafe(path);
      const info = await stat(target);
      return {
        path: relative(this.baseDir, target).replace(/\\/g, '/'),
        size: info.size,
      };
    } catch {
      return null;
    }
  }

  private resolveSafe(path: string): string {
    const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '');
    if (isAbsolute(path)) {
      throw new Error('Storage path must be relative.');
    }

    const target = resolve(this.baseDir, normalized);
    const rel = relative(this.baseDir, target);
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) {
      throw new Error('Storage path escapes the storage directory.');
    }
    return target;
  }
}

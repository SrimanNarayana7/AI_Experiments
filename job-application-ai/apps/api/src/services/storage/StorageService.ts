export interface StorageMetadata {
  path: string;
  size: number;
}

/**
 * Storage abstraction so the application is not coupled directly to the
 * local filesystem and an S3-compatible provider can be added later.
 */
export interface StorageService {
  save(relativePath: string, data: Buffer): Promise<string>;
  read(path: string): Promise<Buffer>;
  delete(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  getMetadata(path: string): Promise<StorageMetadata | null>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');

export interface StoredObject {
  body: Uint8Array;
  contentType?: string;
  contentLength?: number;
}

export interface ObjectStoragePort {
  isConfigured(): boolean;
  put(
    bucket: string,
    objectKey: string,
    body: Uint8Array,
    contentType: string,
  ): Promise<void>;
  get(bucket: string, objectKey: string): Promise<StoredObject>;
  remove(bucket: string, objectKey: string): Promise<void>;
}

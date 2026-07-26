import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  ObjectStoragePort,
  StoredObject,
} from './object-storage.port';

@Injectable()
export class MinioStorageAdapter implements ObjectStoragePort {
  private readonly client?: S3Client;

  constructor(private readonly config: ConfigService) {
    const endpoint = this.config.get<string>('MINIO_ENDPOINT')?.trim();
    const accessKeyId = this.config.get<string>('MINIO_ACCESS_KEY')?.trim();
    const secretAccessKey = this.config
      .get<string>('MINIO_SECRET_KEY')
      ?.trim();
    if (endpoint && accessKeyId && secretAccessKey) {
      this.client = new S3Client({
        endpoint,
        region: this.config.get<string>('MINIO_REGION') ?? 'us-east-1',
        forcePathStyle: true,
        credentials: { accessKeyId, secretAccessKey },
      });
    }
  }

  isConfigured(): boolean {
    return this.client !== undefined;
  }

  async put(
    bucket: string,
    objectKey: string,
    body: Uint8Array,
    contentType: string,
  ): Promise<void> {
    const client = this.requireClient();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: body,
        ContentLength: body.byteLength,
        ContentType: contentType,
        Metadata: { generatedBy: 'rentease-api' },
      }),
    );
  }

  async get(bucket: string, objectKey: string): Promise<StoredObject> {
    const client = this.requireClient();
    const response = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: objectKey }),
    );
    if (!response.Body) {
      throw new ServiceUnavailableException('Stored object has no body');
    }
    return {
      body: await response.Body.transformToByteArray(),
      contentType: response.ContentType,
      contentLength: response.ContentLength,
    };
  }

  async remove(bucket: string, objectKey: string): Promise<void> {
    const client = this.requireClient();
    await client.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }),
    );
  }

  private requireClient(): S3Client {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'Private object storage is not configured',
      );
    }
    return this.client;
  }
}

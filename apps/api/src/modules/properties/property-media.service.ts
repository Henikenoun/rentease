import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LeaseStatus,
  PropertyMediaKind,
  StoredFileStatus,
  UserRole,
} from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import {
  OBJECT_STORAGE,
  ObjectStoragePort,
  StoredObject,
} from '../documents/storage/object-storage.port';
import { CreatePropertyMediaDto } from './dto/create-property-media.dto';
import { UploadPropertyMediaDto } from './dto/upload-property-media.dto';
import { presentPropertyMedia } from './property-media.presenter';

const maximumImageBytes = 10 * 1024 * 1024;

const extensionByMimeType = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
} as const;

type SupportedImageMimeType = keyof typeof extensionByMimeType;

export type UploadedPropertyImage = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
};

@Injectable()
export class PropertyMediaService {
  private readonly logger = new Logger(PropertyMediaService.name);
  private readonly mediaBucket: string;
  private readonly allowedRemoteHosts: Set<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    @Inject(OBJECT_STORAGE)
    private readonly storage: ObjectStoragePort,
  ) {
    this.mediaBucket =
      this.config.get<string>('MINIO_BUCKET_MEDIA') ?? 'rentease-media';
    this.allowedRemoteHosts = new Set(
      (
        this.config.get<string>('PROPERTY_MEDIA_REMOTE_HOSTS') ??
        'images.unsplash.com'
      )
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean),
    );
  }

  async list(
    principal: AuthPrincipal,
    propertyId: string,
  ): Promise<object[]> {
    await this.assertProperty(
      principal.organizationId,
      propertyId,
      principal.role === UserRole.TENANT ? principal.userId : undefined,
    );
    const media = await this.prisma.propertyMedia.findMany({
      where: { organizationId: principal.organizationId, propertyId },
      include: { file: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return media.map(presentPropertyMedia);
  }

  async createExternal(
    organizationId: string,
    actorUserId: string,
    propertyId: string,
    dto: CreatePropertyMediaDto,
  ): Promise<object> {
    await this.assertProperty(organizationId, propertyId);
    if (dto.kind !== PropertyMediaKind.IMAGE) {
      throw new BadRequestException('Only image URLs are supported');
    }
    const externalUrl = this.normalizeRemoteUrl(dto.externalUrl);
    const duplicate = await this.prisma.propertyMedia.count({
      where: { organizationId, propertyId, externalUrl },
    });
    if (duplicate > 0) {
      throw new ConflictException('This image URL is already attached');
    }

    const sortOrder = dto.sortOrder ?? 0;
    const media = await this.prisma.$transaction(async (transaction) => {
      await transaction.propertyMedia.updateMany({
        where: {
          organizationId,
          propertyId,
          sortOrder: { gte: sortOrder },
        },
        data: { sortOrder: { increment: 1 } },
      });
      const created = await transaction.propertyMedia.create({
        data: {
          organizationId,
          propertyId,
          kind: PropertyMediaKind.IMAGE,
          storageKey: `external/${randomUUID()}`,
          originalName: 'Photo du logement',
          mimeType: 'image/remote',
          sizeBytes: 0,
          sortOrder,
          externalUrl,
          altText: dto.altText?.trim() || null,
          creditName: dto.creditName?.trim() || null,
          creditUrl: dto.creditUrl?.trim() || null,
        },
        include: { file: true },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'PROPERTY_MEDIA_URL_CREATED',
          entityType: 'PropertyMedia',
          entityId: created.id,
          metadata: {
            propertyId,
            source: 'EXTERNAL_URL',
            host: new URL(externalUrl).hostname,
          },
        },
        transaction,
      );
      return created;
    });
    return presentPropertyMedia(media);
  }

  async upload(
    organizationId: string,
    actorUserId: string,
    propertyId: string,
    dto: UploadPropertyMediaDto,
    upload: UploadedPropertyImage,
  ): Promise<object> {
    await this.assertProperty(organizationId, propertyId);
    if (!this.storage.isConfigured()) {
      throw new ConflictException('Private media storage is not configured');
    }
    const detectedMimeType = this.detectImageMimeType(upload.buffer);
    const declaredMimeType =
      upload.mimetype.toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : upload.mimetype.toLowerCase();
    if (!detectedMimeType || declaredMimeType !== detectedMimeType) {
      throw new BadRequestException(
        'The uploaded file is not a supported image',
      );
    }
    if (
      upload.buffer.byteLength === 0 ||
      upload.buffer.byteLength > maximumImageBytes ||
      upload.size !== upload.buffer.byteLength
    ) {
      throw new BadRequestException('Image size is invalid');
    }

    const objectKey = `${organizationId}/properties/${propertyId}/${randomUUID()}.${
      extensionByMimeType[detectedMimeType]
    }`;
    const checksum = createHash('sha256').update(upload.buffer).digest('hex');
    const originalName = this.safeFileName(upload.originalname);

    await this.storage.put(
      this.mediaBucket,
      objectKey,
      upload.buffer,
      detectedMimeType,
    );
    try {
      const media = await this.prisma.$transaction(async (transaction) => {
        await transaction.propertyMedia.updateMany({
          where: { organizationId, propertyId },
          data: { sortOrder: { increment: 1 } },
        });
        const file = await transaction.storedFile.create({
          data: {
            organizationId,
            createdByUserId: actorUserId,
            bucket: this.mediaBucket,
            objectKey,
            originalName,
            declaredMimeType,
            detectedMimeType,
            sizeBytes: upload.buffer.byteLength,
            sha256: checksum,
            status: StoredFileStatus.READY,
            readyAt: new Date(),
          },
        });
        const created = await transaction.propertyMedia.create({
          data: {
            organizationId,
            propertyId,
            kind: PropertyMediaKind.IMAGE,
            storageKey: objectKey,
            originalName,
            mimeType: detectedMimeType,
            sizeBytes: upload.buffer.byteLength,
            sortOrder: 0,
            fileId: file.id,
            altText: dto.altText?.trim() || null,
          },
          include: { file: true },
        });
        await this.audit.record(
          {
            organizationId,
            actorUserId,
            action: 'PROPERTY_MEDIA_UPLOADED',
            entityType: 'PropertyMedia',
            entityId: created.id,
            metadata: {
              propertyId,
              source: 'MINIO',
              sha256: checksum,
              sizeBytes: upload.buffer.byteLength,
            },
          },
          transaction,
        );
        return created;
      });
      return presentPropertyMedia(media);
    } catch (error) {
      await this.storage
        .remove(this.mediaBucket, objectKey)
        .catch(() => undefined);
      throw error;
    }
  }

  async download(
    principal: AuthPrincipal,
    propertyId: string,
    mediaId: string,
  ): Promise<{
    fileName: string;
    contentType: string;
    etag: string;
    object: StoredObject;
  }> {
    const media = await this.prisma.propertyMedia.findFirst({
      where: {
        id: mediaId,
        propertyId,
        organizationId: principal.organizationId,
        property: {
          ...(principal.role === UserRole.TENANT
            ? {
                leases: {
                  some: {
                    organizationId: principal.organizationId,
                    tenantId: principal.userId,
                    status: {
                      in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE],
                    },
                  },
                },
              }
            : {}),
        },
      },
      include: { file: true },
    });
    if (
      !media?.file ||
      media.file.status !== StoredFileStatus.READY ||
      media.kind !== PropertyMediaKind.IMAGE
    ) {
      throw new NotFoundException('Property image not found');
    }
    return {
      fileName: media.file.originalName,
      contentType: media.file.detectedMimeType,
      etag: media.file.sha256,
      object: await this.storage.get(
        media.file.bucket,
        media.file.objectKey,
      ),
    };
  }

  async remove(
    organizationId: string,
    actorUserId: string,
    propertyId: string,
    mediaId: string,
  ): Promise<void> {
    const media = await this.prisma.propertyMedia.findFirst({
      where: { id: mediaId, propertyId, organizationId },
      include: { file: true },
    });
    if (!media) {
      throw new NotFoundException('Property media not found');
    }
    await this.prisma.$transaction(async (transaction) => {
      await transaction.propertyMedia.delete({ where: { id: media.id } });
      if (media.file) {
        await transaction.storedFile.update({
          where: { id: media.file.id },
          data: { status: StoredFileStatus.DELETED, deletedAt: new Date() },
        });
      }
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'PROPERTY_MEDIA_DELETED',
          entityType: 'PropertyMedia',
          entityId: media.id,
          metadata: {
            propertyId,
            source: media.file ? 'MINIO' : 'EXTERNAL_URL',
          },
        },
        transaction,
      );
    });
    if (media.file) {
      await this.storage
        .remove(media.file.bucket, media.file.objectKey)
        .catch((error: unknown) => {
          this.logger.warn(
            `Object cleanup deferred for media ${media.id}: ${
              error instanceof Error ? error.message : 'unknown error'
            }`,
          );
        });
    }
  }

  private normalizeRemoteUrl(value: string): string {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new BadRequestException('Image URL is invalid');
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (url.port && url.port !== '443') ||
      !this.allowedRemoteHosts.has(url.hostname.toLowerCase())
    ) {
      throw new BadRequestException('Image host is not allowed');
    }
    url.hash = '';
    return url.toString();
  }

  private detectImageMimeType(
    buffer: Buffer,
  ): SupportedImageMimeType | null {
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return 'image/jpeg';
    }
    if (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    ) {
      return 'image/png';
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'image/webp';
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(4, 8).toString('ascii') === 'ftyp' &&
      ['avif', 'avis'].includes(buffer.subarray(8, 12).toString('ascii'))
    ) {
      return 'image/avif';
    }
    return null;
  }

  private safeFileName(value: string): string {
    const name =
      value
        .split(/[\\/]/)
        .pop()
        ?.replace(/[\u0000-\u001f\u007f]/g, '')
        .trim() || 'photo-logement';
    return name.slice(0, 255);
  }

  private async assertProperty(
    organizationId: string,
    propertyId: string,
    tenantId?: string,
  ): Promise<void> {
    const exists = await this.prisma.property.count({
      where: {
        id: propertyId,
        organizationId,
        ...(tenantId
          ? {
              leases: {
                some: {
                  organizationId,
                  tenantId,
                  status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
                },
              },
            }
          : {}),
      },
    });
    if (!exists) {
      throw new NotFoundException('Property not found');
    }
  }
}

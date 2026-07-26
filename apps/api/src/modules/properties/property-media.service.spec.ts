import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PropertyMediaKind, UserRole } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { ObjectStoragePort } from '../documents/storage/object-storage.port';
import { PropertyMediaService } from './property-media.service';

const principal: AuthPrincipal = {
  userId: '10000000-0000-4000-8000-000000000001',
  organizationId: '00000000-0000-4000-8000-000000000001',
  role: UserRole.MANAGER,
  email: 'manager@rentease.tn',
};

function createService(overrides?: {
  media?: object[];
  storageConfigured?: boolean;
}) {
  const prisma = {
    property: { count: jest.fn().mockResolvedValue(1) },
    propertyMedia: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue(overrides?.media ?? []),
    },
  } as unknown as PrismaService;
  const audit = { record: jest.fn() } as unknown as AuditService;
  const config = {
    get: jest.fn((key: string) =>
      key === 'PROPERTY_MEDIA_REMOTE_HOSTS'
        ? 'images.unsplash.com'
        : undefined,
    ),
  } as unknown as ConfigService;
  const storage = {
    isConfigured: jest
      .fn()
      .mockReturnValue(overrides?.storageConfigured ?? true),
    put: jest.fn(),
    get: jest.fn(),
    remove: jest.fn(),
  } as unknown as ObjectStoragePort;

  return {
    service: new PropertyMediaService(prisma, audit, config, storage),
    storage,
  };
}

describe('PropertyMediaService', () => {
  it('returns a safe external-media projection without storage internals', async () => {
    const { service } = createService({
      media: [
        {
          id: '21000000-0000-4000-8000-000000000001',
          organizationId: principal.organizationId,
          propertyId: '20000000-0000-4000-8000-000000000001',
          kind: PropertyMediaKind.IMAGE,
          storageKey: 'external/internal-key',
          originalName: 'logement.jpg',
          mimeType: 'image/remote',
          sizeBytes: 0,
          sortOrder: 0,
          fileId: null,
          externalUrl: 'https://images.unsplash.com/photo-example',
          altText: 'Salon',
          creditName: 'Unsplash',
          creditUrl: 'https://unsplash.com',
          createdAt: new Date('2026-07-26T00:00:00.000Z'),
          file: null,
        },
      ],
    });

    const result = await service.list(
      principal,
      '20000000-0000-4000-8000-000000000001',
    );

    expect(result[0]).toMatchObject({
      source: 'EXTERNAL_URL',
      url: 'https://images.unsplash.com/photo-example',
      altText: 'Salon',
    });
    expect(result[0]).not.toHaveProperty('storageKey');
    expect(result[0]).not.toHaveProperty('fileId');
  });

  it('rejects a remote image host outside the explicit allowlist', async () => {
    const { service } = createService();

    await expect(
      service.createExternal(
        principal.organizationId,
        principal.userId,
        '20000000-0000-4000-8000-000000000001',
        {
          kind: PropertyMediaKind.IMAGE,
          externalUrl: 'https://example.org/apartment.jpg',
          sortOrder: 0,
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a file whose bytes do not match its declared image type', async () => {
    const { service, storage } = createService();

    await expect(
      service.upload(
        principal.organizationId,
        principal.userId,
        '20000000-0000-4000-8000-000000000001',
        {},
        {
          buffer: Buffer.from('not-an-image'),
          originalname: 'fake.jpg',
          mimetype: 'image/jpeg',
          size: 12,
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.put).not.toHaveBeenCalled();
  });
});

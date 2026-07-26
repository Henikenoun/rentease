import { Prisma, StoredFileStatus } from '@prisma/client';

export type PropertyMediaWithFile = Prisma.PropertyMediaGetPayload<{
  include: { file: true };
}>;

export function presentPropertyMedia(media: PropertyMediaWithFile): object {
  const isStored =
    media.fileId !== null && media.file?.status === StoredFileStatus.READY;
  const url = isStored
    ? `/api/properties/${media.propertyId}/media/${media.id}/content`
    : media.externalUrl;

  return {
    id: media.id,
    kind: media.kind,
    source: isStored ? 'MINIO' : 'EXTERNAL_URL',
    originalName: media.originalName,
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes,
    sortOrder: media.sortOrder,
    altText: media.altText,
    creditName: media.creditName,
    creditUrl: media.creditUrl,
    url,
    thumbnailUrl: url,
    createdAt: media.createdAt,
  };
}

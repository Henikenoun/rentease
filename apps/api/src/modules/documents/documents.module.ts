import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { LeasePdfRenderer } from './pdf/lease-pdf.renderer';
import { InternalAcknowledgementProvider } from './signature/internal-acknowledgement.provider';
import { SIGNATURE_PROVIDER } from './signature/signature-provider.port';
import { MinioStorageAdapter } from './storage/minio-storage.adapter';
import { OBJECT_STORAGE } from './storage/object-storage.port';

@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    LeasePdfRenderer,
    MinioStorageAdapter,
    InternalAcknowledgementProvider,
    { provide: OBJECT_STORAGE, useExisting: MinioStorageAdapter },
    {
      provide: SIGNATURE_PROVIDER,
      useExisting: InternalAcknowledgementProvider,
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class DocumentsModule {}

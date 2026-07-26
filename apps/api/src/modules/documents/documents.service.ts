import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LeaseDocumentKind,
  LeaseDocumentStatus,
  Prisma,
  SignatureParticipantStatus,
  SignatureRequestStatus,
  StoredFileStatus,
  UserRole,
} from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { AcknowledgeDocumentDto } from './dto/acknowledge-document.dto';
import { CreateSignatureRequestDto } from './dto/create-signature-request.dto';
import { GenerateLeaseDocumentDto } from './dto/generate-lease-document.dto';
import { LeasePdfRenderer } from './pdf/lease-pdf.renderer';
import {
  SIGNATURE_PROVIDER,
  SignatureProviderPort,
} from './signature/signature-provider.port';
import {
  OBJECT_STORAGE,
  ObjectStoragePort,
  StoredObject,
} from './storage/object-storage.port';

const DOCUMENT_LIST_SELECT = {
  id: true,
  leaseId: true,
  kind: true,
  title: true,
  version: true,
  templateVersion: true,
  status: true,
  renderedAt: true,
  createdAt: true,
  updatedAt: true,
  lease: {
    select: {
      id: true,
      status: true,
      property: {
        select: { id: true, reference: true, name: true },
      },
      tenant: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  },
  sourceFile: {
    select: {
      id: true,
      originalName: true,
      declaredMimeType: true,
      sizeBytes: true,
      sha256: true,
      status: true,
    },
  },
  signedFile: {
    select: {
      id: true,
      originalName: true,
      declaredMimeType: true,
      sizeBytes: true,
      sha256: true,
      status: true,
    },
  },
  signatureRequests: {
    select: {
      id: true,
      provider: true,
      status: true,
      expiresAt: true,
      completedAt: true,
      participants: {
        select: {
          id: true,
          userId: true,
          role: true,
          status: true,
          signedAt: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
} satisfies Prisma.LeaseDocumentSelect;

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    private readonly renderer: LeasePdfRenderer,
    @Inject(OBJECT_STORAGE)
    private readonly storage: ObjectStoragePort,
    @Inject(SIGNATURE_PROVIDER)
    private readonly signatureProvider: SignatureProviderPort,
  ) {}

  listAll(principal: AuthPrincipal): Promise<object[]> {
    return this.prisma.leaseDocument.findMany({
      where: {
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { lease: { tenantId: principal.userId } }
          : {}),
      },
      select: DOCUMENT_LIST_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 200,
    });
  }

  async listForLease(
    principal: AuthPrincipal,
    leaseId: string,
  ): Promise<object[]> {
    await this.assertLeaseAccess(principal, leaseId);
    return this.prisma.leaseDocument.findMany({
      where: { organizationId: principal.organizationId, leaseId },
      select: DOCUMENT_LIST_SELECT,
      orderBy: [{ kind: 'asc' }, { version: 'desc' }],
    });
  }

  async generate(
    principal: AuthPrincipal,
    leaseId: string,
    dto: GenerateLeaseDocumentDto,
  ): Promise<object> {
    if (principal.role !== UserRole.MANAGER) {
      throw new ForbiddenException('Only managers can generate documents');
    }
    const lease = await this.prisma.lease.findFirst({
      where: { id: leaseId, organizationId: principal.organizationId },
      include: {
        organization: { select: { name: true } },
        tenant: {
          select: { firstName: true, lastName: true },
        },
        property: {
          include: { building: true, floor: true },
        },
      },
    });
    if (!lease) {
      throw new NotFoundException('Lease not found');
    }
    const pdf = await this.renderer.render({
      organizationName: lease.organization.name,
      tenantName: `${lease.tenant.firstName} ${lease.tenant.lastName}`,
      propertyName: lease.property.name,
      propertyReference: lease.property.reference,
      buildingName: lease.property.building?.name,
      floorLabel: lease.property.floor?.label,
      address: [
        lease.property.building?.addressLine1 ??
          lease.property.addressLine1,
        lease.property.building?.city ?? lease.property.city,
      ]
        .filter(Boolean)
        .join(', '),
      startsAt: lease.startsAt,
      endsAt: lease.endsAt,
      monthlyRent: lease.monthlyRent.toFixed(2),
      depositAmount: lease.depositAmount.toFixed(2),
      currency: lease.currency,
    });
    const hash = createHash('sha256').update(pdf).digest('hex');
    const bucket = this.config.getOrThrow<string>('MINIO_BUCKET_DOCUMENTS');
    const objectKey = `${principal.organizationId}/leases/${lease.id}/${randomUUID()}.pdf`;
    await this.storage.put(bucket, objectKey, pdf, 'application/pdf');

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const latest = await transaction.leaseDocument.aggregate({
            where: {
              organizationId: principal.organizationId,
              leaseId,
              kind: dto.kind,
            },
            _max: { version: true },
          });
          const version = (latest._max.version ?? 0) + 1;
          const storedFile = await transaction.storedFile.create({
            data: {
              organizationId: principal.organizationId,
              createdByUserId: principal.userId,
              bucket,
              objectKey,
              originalName: `contrat-${lease.property.reference}-v${version}.pdf`,
              declaredMimeType: 'application/pdf',
              detectedMimeType: 'application/pdf',
              sizeBytes: pdf.byteLength,
              sha256: hash,
              status: StoredFileStatus.READY,
              readyAt: new Date(),
            },
          });
          const document = await transaction.leaseDocument.create({
            data: {
              organizationId: principal.organizationId,
              leaseId,
              createdByUserId: principal.userId,
              sourceFileId: storedFile.id,
              kind: dto.kind,
              title:
                dto.title?.trim() ??
                (dto.kind === LeaseDocumentKind.LEASE_CONTRACT
                  ? 'Contrat de location'
                  : 'Document locatif'),
              version,
              templateVersion: this.renderer.templateVersion,
              status: LeaseDocumentStatus.READY,
              renderedAt: new Date(),
            },
            include: { sourceFile: true },
          });
          await this.audit.record(
            {
              organizationId: principal.organizationId,
              actorUserId: principal.userId,
              action: 'LEASE_DOCUMENT_GENERATED',
              entityType: 'LeaseDocument',
              entityId: document.id,
              metadata: {
                leaseId,
                kind: dto.kind,
                version,
                sha256: hash,
                templateVersion: this.renderer.templateVersion,
              },
            },
            transaction,
          );
          return document;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      await this.storage.remove(bucket, objectKey).catch(() => undefined);
      throw error;
    }
  }

  async createSignatureRequest(
    principal: AuthPrincipal,
    documentId: string,
    dto: CreateSignatureRequestDto,
  ): Promise<object> {
    if (principal.role !== UserRole.MANAGER) {
      throw new ForbiddenException(
        'Only managers can request an acknowledgement',
      );
    }
    const document = await this.prisma.leaseDocument.findFirst({
      where: {
        id: documentId,
        organizationId: principal.organizationId,
      },
      include: {
        sourceFile: true,
        lease: { select: { tenantId: true } },
        signatureRequests: {
          where: {
            status: {
              in: [
                SignatureRequestStatus.PENDING,
                SignatureRequestStatus.IN_PROGRESS,
              ],
            },
          },
          select: { id: true },
        },
      },
    });
    if (!document) {
      throw new NotFoundException('Document not found');
    }
    if (!document.sourceFile) {
      throw new ConflictException('Document content has not been generated');
    }
    if (document.signatureRequests.length > 0) {
      throw new ConflictException(
        'An acknowledgement request is already pending',
      );
    }
    if (document.status !== LeaseDocumentStatus.READY) {
      throw new ConflictException(
        'Document is not ready for an acknowledgement request',
      );
    }
    const participantUserIds = Array.from(
      new Set([principal.userId, document.lease.tenantId]),
    );
    const envelope = await this.signatureProvider.createEnvelope({
      documentId,
      documentHash: document.sourceFile.sha256,
      participantUserIds,
    });
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : undefined;
    if (expiresAt && expiresAt <= new Date()) {
      throw new ConflictException('expiresAt must be in the future');
    }

    return this.prisma.$transaction(
      async (transaction) => {
        const request = await transaction.signatureRequest.create({
          data: {
            organizationId: principal.organizationId,
            documentId,
            provider: envelope.provider,
            externalRequestId: envelope.externalRequestId,
            documentHash: document.sourceFile!.sha256,
            expiresAt,
            participants: {
              create: participantUserIds.map((userId) => ({
                organizationId: principal.organizationId,
                userId,
                role:
                  userId === document.lease.tenantId
                    ? UserRole.TENANT
                    : UserRole.MANAGER,
              })),
            },
          },
          include: { participants: true },
        });
        await transaction.leaseDocument.update({
          where: { id: documentId },
          data: { status: LeaseDocumentStatus.SIGNING },
        });
        await this.audit.record(
          {
            organizationId: principal.organizationId,
            actorUserId: principal.userId,
            action: 'DOCUMENT_ACKNOWLEDGEMENT_REQUESTED',
            entityType: 'LeaseDocument',
            entityId: documentId,
            metadata: {
              requestId: request.id,
              provider: envelope.provider,
              legalEffect: envelope.legalEffect,
            },
          },
          transaction,
        );
        return {
          ...request,
          legalEffect: envelope.legalEffect,
          notice:
            'Accusé de réception interne non qualifié. Ce flux ne constitue pas une signature électronique certifiée.',
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async acknowledge(
    principal: AuthPrincipal,
    documentId: string,
    _dto: AcknowledgeDocumentDto,
  ): Promise<object> {
    const participant = await this.prisma.signatureParticipant.findFirst({
      where: {
        organizationId: principal.organizationId,
        userId: principal.userId,
        status: SignatureParticipantStatus.PENDING,
        request: {
          documentId,
          status: {
            in: [
              SignatureRequestStatus.PENDING,
              SignatureRequestStatus.IN_PROGRESS,
            ],
          },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      },
      include: { request: true },
    });
    if (!participant) {
      throw new NotFoundException(
        'Pending acknowledgement request not found',
      );
    }
    return this.prisma.$transaction(async (transaction) => {
      const signedAt = new Date();
      // Lock the request row first so acknowledgements from two participants
      // are serialized and the final participant always completes the envelope.
      const activeRequest = await transaction.signatureRequest.updateMany({
        where: {
          id: participant.requestId,
          organizationId: principal.organizationId,
          status: {
            in: [
              SignatureRequestStatus.PENDING,
              SignatureRequestStatus.IN_PROGRESS,
            ],
          },
        },
        data: { updatedAt: signedAt },
      });
      if (activeRequest.count !== 1) {
        throw new ConflictException(
          'Acknowledgement request is no longer active',
        );
      }
      const changed = await transaction.signatureParticipant.updateMany({
        where: {
          id: participant.id,
          organizationId: principal.organizationId,
          status: SignatureParticipantStatus.PENDING,
        },
        data: {
          status: SignatureParticipantStatus.SIGNED,
          signedAt,
          evidence: {
            type: 'INTERNAL_ACKNOWLEDGEMENT',
            legalQualification: 'NONE',
          },
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException(
          'Acknowledgement was recorded concurrently',
        );
      }
      const pending = await transaction.signatureParticipant.count({
        where: {
          requestId: participant.requestId,
          organizationId: principal.organizationId,
          status: SignatureParticipantStatus.PENDING,
        },
      });
      const requestStatus =
        pending === 0
          ? SignatureRequestStatus.COMPLETED
          : SignatureRequestStatus.IN_PROGRESS;
      await transaction.signatureRequest.update({
        where: { id: participant.requestId },
        data: {
          status: requestStatus,
          completedAt: pending === 0 ? signedAt : undefined,
        },
      });
      if (pending === 0) {
        await transaction.leaseDocument.update({
          where: { id: documentId },
          data: { status: LeaseDocumentStatus.SIGNED },
        });
      }
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'DOCUMENT_ACKNOWLEDGED',
          entityType: 'LeaseDocument',
          entityId: documentId,
          metadata: {
            requestId: participant.requestId,
            legalEffect: 'ACKNOWLEDGEMENT_ONLY',
          },
        },
        transaction,
      );
      return {
        requestId: participant.requestId,
        participantId: participant.id,
        status: requestStatus,
        acknowledgedAt: signedAt,
        legalEffect: 'ACKNOWLEDGEMENT_ONLY',
        notice:
          'Accusé de réception interne non qualifié, distinct d’une signature électronique certifiée.',
      };
    });
  }

  async download(
    principal: AuthPrincipal,
    documentId: string,
  ): Promise<{
    fileName: string;
    contentType: string;
    object: StoredObject;
  }> {
    const document = await this.prisma.leaseDocument.findFirst({
      where: {
        id: documentId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { lease: { tenantId: principal.userId } }
          : {}),
      },
      include: { sourceFile: true, signedFile: true },
    });
    const file = document?.signedFile ?? document?.sourceFile;
    if (!document || !file || file.status !== StoredFileStatus.READY) {
      throw new NotFoundException('Document file not found');
    }
    return {
      fileName: file.originalName,
      contentType: file.detectedMimeType,
      object: await this.storage.get(file.bucket, file.objectKey),
    };
  }

  private async assertLeaseAccess(
    principal: AuthPrincipal,
    leaseId: string,
  ): Promise<void> {
    const exists = await this.prisma.lease.count({
      where: {
        id: leaseId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
    });
    if (exists !== 1) {
      throw new NotFoundException('Lease not found');
    }
  }
}

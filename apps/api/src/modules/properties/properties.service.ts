import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ClaimStatus,
  LeaseStatus,
  Prisma,
  PropertyMediaKind,
  PropertyStatus,
  UnitType,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import {
  Paginated,
  paginationMeta,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CreatePropertyDto } from './dto/create-property.dto';
import { ListPropertiesDto } from './dto/list-properties.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { presentPropertyMedia } from './property-media.presenter';

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: AuthPrincipal,
    query: ListPropertiesDto,
  ): Promise<Paginated<object>> {
    const where: Prisma.PropertyWhereInput = {
      organizationId: principal.organizationId,
      status: query.status,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { reference: { contains: query.search, mode: 'insensitive' } },
              { city: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(principal.role === UserRole.TENANT
        ? {
            leases: {
              some: {
                organizationId: principal.organizationId,
                tenantId: principal.userId,
                status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
              },
            },
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        include: {
          building: {
            select: {
              id: true,
              reference: true,
              name: true,
              addressLine1: true,
              city: true,
            },
          },
          floor: { select: { id: true, level: true, label: true } },
          media: {
            where: { kind: PropertyMediaKind.IMAGE },
            include: { file: true },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.property.count({ where }),
    ]);
    const data = rows.map(({ floor, media, ...property }) => {
      const presentedMedia = media.map(presentPropertyMedia);
      return {
        ...property,
        floorId: floor?.id ?? property.floorId,
        floor: floor?.level ?? null,
        floorLabel: floor?.label ?? null,
        propertyType: this.unitTypeLabel(property.unitType),
        areaSqm: property.surfaceM2,
        media: presentedMedia,
        coverMedia: presentedMedia[0] ?? null,
      };
    });
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async findOne(principal: AuthPrincipal, id: string): Promise<object> {
    const property = await this.prisma.property.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? {
              leases: {
                some: {
                  organizationId: principal.organizationId,
                  tenantId: principal.userId,
                  status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
                },
              },
            }
          : {}),
      },
      include: {
        building: {
          select: {
            id: true,
            reference: true,
            name: true,
            addressLine1: true,
            city: true,
          },
        },
        floor: { select: { id: true, level: true, label: true } },
        media: {
          where: { kind: PropertyMediaKind.IMAGE },
          include: { file: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        leases: {
          where:
            principal.role === UserRole.TENANT
              ? { tenantId: principal.userId }
              : undefined,
          include: {
            tenant: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!property) {
      throw new NotFoundException('Property not found');
    }
    const openClaimsCount = await this.prisma.claim.count({
      where: {
        organizationId: principal.organizationId,
        lease: { propertyId: property.id },
        status: {
          in: [
            ClaimStatus.OPEN,
            ClaimStatus.IN_PROGRESS,
            ClaimStatus.WAITING_TENANT,
          ],
        },
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
    });
    const { floor, media, ...details } = property;
    const presentedMedia = media.map(presentPropertyMedia);
    return {
      ...details,
      floorId: floor?.id ?? property.floorId,
      floor: floor?.level ?? null,
      floorLabel: floor?.label ?? null,
      propertyType: this.unitTypeLabel(property.unitType),
      areaSqm: property.surfaceM2,
      media: presentedMedia,
      coverMedia: presentedMedia[0] ?? null,
      activeLease:
        property.leases.find(
          (lease) =>
            lease.status === LeaseStatus.ACTIVE ||
            lease.status === LeaseStatus.NOTICE,
        ) ?? null,
      openClaimsCount,
    };
  }

  private unitTypeLabel(unitType: UnitType): string {
    return {
      [UnitType.APARTMENT]: 'Appartement',
      [UnitType.HOUSE]: 'Maison',
      [UnitType.OFFICE]: 'Bureau',
      [UnitType.RETAIL]: 'Commerce',
      [UnitType.PARKING]: 'Parking',
      [UnitType.STORAGE]: 'Dépôt',
      [UnitType.OTHER]: 'Autre',
    }[unitType];
  }

  async create(
    organizationId: string,
    actorUserId: string,
    dto: CreatePropertyDto,
  ): Promise<object> {
    return this.prisma.$transaction(async (transaction) => {
      const organization = await transaction.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: { currency: true },
      });
      const currency = dto.currency ?? organization.currency;
      if (currency !== organization.currency) {
        throw new ConflictException(
          'Property currency must match organization currency',
        );
      }
      const property = await transaction.property.create({
        data: {
          organizationId,
          reference: dto.reference.trim().toUpperCase(),
          name: dto.name.trim(),
          addressLine1: dto.addressLine1.trim(),
          addressLine2: dto.addressLine2?.trim(),
          city: dto.city.trim(),
          postalCode: dto.postalCode?.trim(),
          countryCode: dto.countryCode ?? 'TN',
          monthlyRent: new Prisma.Decimal(dto.monthlyRent),
          currency,
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'PROPERTY_CREATED',
          entityType: 'Property',
          entityId: property.id,
        },
        transaction,
      );
      return property;
    });
  }

  async update(
    organizationId: string,
    actorUserId: string,
    id: string,
    dto: UpdatePropertyDto,
  ): Promise<object> {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.property.findFirst({
        where: { id, organizationId },
        select: {
          id: true,
          status: true,
          organization: { select: { currency: true } },
        },
      });
      if (!current) {
        throw new NotFoundException('Property not found');
      }
      if (dto.status !== undefined && dto.status !== current.status) {
        const liveLeaseCount = await transaction.lease.count({
          where: {
            organizationId,
            propertyId: id,
            status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
          },
        });
        if (liveLeaseCount > 0 && dto.status !== PropertyStatus.OCCUPIED) {
          throw new ConflictException(
            'A property with a live lease must remain occupied',
          );
        }
        if (liveLeaseCount === 0 && dto.status === PropertyStatus.OCCUPIED) {
          throw new ConflictException(
            'A property can only become occupied by activating a lease',
          );
        }
      }
      if (
        dto.currency !== undefined &&
        dto.currency !== current.organization.currency
      ) {
        throw new ConflictException(
          'Property currency must match organization currency',
        );
      }
      const changed = await transaction.property.updateMany({
        where: { id, organizationId, status: current.status },
        data: {
          reference: dto.reference?.trim().toUpperCase(),
          name: dto.name?.trim(),
          addressLine1: dto.addressLine1?.trim(),
          addressLine2: dto.addressLine2?.trim(),
          city: dto.city?.trim(),
          postalCode: dto.postalCode?.trim(),
          countryCode: dto.countryCode,
          monthlyRent:
            dto.monthlyRent === undefined
              ? undefined
              : new Prisma.Decimal(dto.monthlyRent),
          currency: dto.currency,
          status: dto.status,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Property was modified concurrently');
      }
      const property = await transaction.property.findFirstOrThrow({
        where: { id, organizationId },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'PROPERTY_UPDATED',
          entityType: 'Property',
          entityId: id,
        },
        transaction,
      );
      return property;
    });
  }

}

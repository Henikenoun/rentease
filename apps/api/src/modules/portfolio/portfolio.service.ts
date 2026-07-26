import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BuildingStatus,
  LeaseStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import {
  Paginated,
  paginationMeta,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CreateBuildingDto } from './dto/create-building.dto';
import { CreateFloorDto } from './dto/create-floor.dto';
import { CreateUnitDto } from './dto/create-unit.dto';
import { ListBuildingsDto } from './dto/list-buildings.dto';
import { ListUnitsDto } from './dto/list-units.dto';

@Injectable()
export class PortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listBuildings(
    principal: AuthPrincipal,
    query: ListBuildingsDto,
  ): Promise<Paginated<object>> {
    const where: Prisma.BuildingWhereInput = {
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
            properties: {
              some: {
                leases: {
                  some: {
                    organizationId: principal.organizationId,
                    tenantId: principal.userId,
                    status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
                  },
                },
              },
            },
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.building.findMany({
        where,
        include: {
          floors: { orderBy: { level: 'asc' } },
          _count: { select: { properties: true } },
        },
        orderBy: [{ name: 'asc' }, { reference: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.building.count({ where }),
    ]);
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async findBuilding(
    principal: AuthPrincipal,
    id: string,
  ): Promise<object> {
    const building = await this.prisma.building.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? {
              properties: {
                some: {
                  leases: {
                    some: {
                      organizationId: principal.organizationId,
                      tenantId: principal.userId,
                      status: {
                        in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE],
                      },
                    },
                  },
                },
              },
            }
          : {}),
      },
      include: {
        floors: {
          orderBy: { level: 'asc' },
          include: {
            properties: {
              where:
                principal.role === UserRole.TENANT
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
                  : undefined,
              orderBy: { unitNumber: 'asc' },
            },
          },
        },
      },
    });
    if (!building) {
      throw new NotFoundException('Building not found');
    }
    return building;
  }

  createBuilding(
    organizationId: string,
    actorUserId: string,
    dto: CreateBuildingDto,
  ): Promise<object> {
    return this.prisma.$transaction(async (transaction) => {
      const building = await transaction.building.create({
        data: {
          organizationId,
          reference: dto.reference.trim().toUpperCase(),
          name: dto.name.trim(),
          addressLine1: dto.addressLine1.trim(),
          addressLine2: dto.addressLine2?.trim(),
          city: dto.city.trim(),
          postalCode: dto.postalCode?.trim(),
          countryCode: dto.countryCode ?? 'TN',
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'BUILDING_CREATED',
          entityType: 'Building',
          entityId: building.id,
        },
        transaction,
      );
      return building;
    });
  }

  async createFloor(
    organizationId: string,
    actorUserId: string,
    buildingId: string,
    dto: CreateFloorDto,
  ): Promise<object> {
    const building = await this.prisma.building.findFirst({
      where: {
        id: buildingId,
        organizationId,
        status: BuildingStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (!building) {
      throw new NotFoundException('Active building not found');
    }
    return this.prisma.$transaction(async (transaction) => {
      const floor = await transaction.floor.create({
        data: {
          organizationId,
          buildingId,
          level: dto.level,
          label: dto.label.trim(),
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'FLOOR_CREATED',
          entityType: 'Floor',
          entityId: floor.id,
          metadata: { buildingId, level: dto.level },
        },
        transaction,
      );
      return floor;
    });
  }

  async listUnits(
    principal: AuthPrincipal,
    query: ListUnitsDto,
  ): Promise<Paginated<object>> {
    const where: Prisma.PropertyWhereInput = {
      organizationId: principal.organizationId,
      buildingId: query.buildingId,
      floorId: query.floorId,
      status: query.status,
      unitType: query.unitType,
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
    const [data, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        include: { building: true, floor: true },
        orderBy: [{ building: { name: 'asc' } }, { unitNumber: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.property.count({ where }),
    ]);
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async createUnit(
    organizationId: string,
    actorUserId: string,
    dto: CreateUnitDto,
  ): Promise<object> {
    const building = await this.prisma.building.findFirst({
      where: {
        id: dto.buildingId,
        organizationId,
        status: BuildingStatus.ACTIVE,
      },
    });
    if (!building) {
      throw new NotFoundException('Active building not found');
    }
    if (dto.floorId) {
      const floor = await this.prisma.floor.count({
        where: {
          id: dto.floorId,
          buildingId: dto.buildingId,
          organizationId,
        },
      });
      if (floor !== 1) {
        throw new ConflictException(
          'Floor must belong to the selected building',
        );
      }
    }
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    });
    const currency = dto.currency ?? organization.currency;
    if (currency !== organization.currency) {
      throw new ConflictException(
        'Unit currency must match organization currency',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const unit = await transaction.property.create({
        data: {
          organizationId,
          buildingId: building.id,
          floorId: dto.floorId,
          reference: dto.reference.trim().toUpperCase(),
          name: dto.name.trim(),
          unitNumber: dto.unitNumber?.trim(),
          unitType: dto.unitType,
          surfaceM2:
            dto.surfaceM2 === undefined
              ? undefined
              : new Prisma.Decimal(dto.surfaceM2),
          addressLine1: building.addressLine1,
          addressLine2: building.addressLine2,
          city: building.city,
          postalCode: building.postalCode,
          countryCode: building.countryCode,
          monthlyRent: new Prisma.Decimal(dto.monthlyRent),
          currency,
        },
        include: { building: true, floor: true },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'UNIT_CREATED',
          entityType: 'Property',
          entityId: unit.id,
          metadata: {
            buildingId: building.id,
            floorId: dto.floorId ?? null,
          },
        },
        transaction,
      );
      return unit;
    });
  }
}

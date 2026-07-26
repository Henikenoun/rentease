import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { CreateLeaseDto } from './dto/create-lease.dto';
import { ListLeasesDto } from './dto/list-leases.dto';
import { TransitionLeaseDto } from './dto/transition-lease.dto';
import { LeasesService } from './leases.service';

@ApiTags('leases')
@Controller('leases')
export class LeasesController {
  constructor(private readonly leases: LeasesService) {}

  @Get()
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListLeasesDto,
  ): Promise<object> {
    return this.leases.list(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object> {
    return this.leases.findOne(user, id);
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateLeaseDto,
  ): Promise<object> {
    return this.leases.create(user.organizationId, user.userId, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.MANAGER)
  transition(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionLeaseDto,
  ): Promise<object> {
    return this.leases.transition(
      user.organizationId,
      user.userId,
      id,
      dto.status,
    );
  }
}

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
import { AssignClaimDto } from './dto/assign-claim.dto';
import { CreateClaimMessageDto } from './dto/create-claim-message.dto';
import { CreateClaimDto } from './dto/create-claim.dto';
import { ListClaimsDto } from './dto/list-claims.dto';
import { RateClaimDto } from './dto/rate-claim.dto';
import { ReopenClaimDto } from './dto/reopen-claim.dto';
import { ResolveClaimDto } from './dto/resolve-claim.dto';
import { ScheduleClaimAppointmentDto } from './dto/schedule-claim-appointment.dto';
import { TransitionClaimDto } from './dto/transition-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { ClaimResolutionService } from './claim-resolution.service';
import { ClaimSchedulingService } from './claim-scheduling.service';
import { ClaimsService } from './claims.service';

@ApiTags('claims')
@Controller('claims')
export class ClaimsController {
  constructor(
    private readonly claims: ClaimsService,
    private readonly resolution: ClaimResolutionService,
    private readonly scheduling: ClaimSchedulingService,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListClaimsDto,
  ): Promise<object> {
    return this.claims.list(user, query);
  }

  @Get('supervision/summary')
  @Roles(UserRole.MANAGER)
  supervision(@CurrentUser() user: AuthPrincipal): Promise<object> {
    return this.claims.supervision(user.organizationId);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object> {
    return this.claims.findOne(user, id);
  }

  @Get(':id/timeline')
  timeline(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object[]> {
    return this.claims.timeline(user, id);
  }

  @Post()
  @Roles(UserRole.TENANT)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateClaimDto,
  ): Promise<object> {
    return this.claims.create(user, dto);
  }

  @Patch(':id')
  @Roles(UserRole.MANAGER)
  update(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClaimDto,
  ): Promise<object> {
    return this.claims.update(user.organizationId, user.userId, id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.MANAGER)
  transition(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionClaimDto,
  ): Promise<object> {
    return this.claims.transition(
      user.organizationId,
      user.userId,
      id,
      dto,
    );
  }

  @Patch(':id/assignment')
  @Roles(UserRole.MANAGER)
  assign(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignClaimDto,
  ): Promise<object> {
    return this.claims.assign(
      user.organizationId,
      user.userId,
      id,
      dto,
    );
  }

  @Post(':id/messages')
  addMessage(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateClaimMessageDto,
  ): Promise<object> {
    return this.claims.addMessage(user, id, dto);
  }

  @Post(':id/resolve')
  @Roles(UserRole.MANAGER)
  resolve(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveClaimDto,
  ): Promise<object> {
    return this.resolution.propose(
      user.organizationId,
      user.userId,
      id,
      dto,
    );
  }

  @Post(':id/confirm-resolution')
  @Roles(UserRole.TENANT)
  confirmResolution(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object> {
    return this.resolution.confirm(user, id);
  }

  @Post(':id/reopen')
  @Roles(UserRole.TENANT)
  reopen(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReopenClaimDto,
  ): Promise<object> {
    return this.resolution.reopen(user, id, dto);
  }

  @Post(':id/rating')
  @Roles(UserRole.TENANT)
  rate(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RateClaimDto,
  ): Promise<object> {
    return this.resolution.rate(user, id, dto);
  }

  @Post(':id/appointments')
  @Roles(UserRole.MANAGER)
  scheduleAppointment(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ScheduleClaimAppointmentDto,
  ): Promise<object> {
    return this.scheduling.schedule(
      user.organizationId,
      user.userId,
      id,
      dto,
    );
  }
}

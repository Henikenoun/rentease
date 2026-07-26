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
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ListUsersDto } from './dto/list-users.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Return the authenticated user' })
  me(@CurrentUser() user: AuthPrincipal): Promise<object> {
    return this.users.me(user);
  }

  @Get()
  @Roles(UserRole.MANAGER)
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListUsersDto,
  ): Promise<object> {
    return this.users.list(user.organizationId, query);
  }

  @Post('tenants')
  @Roles(UserRole.MANAGER)
  createTenant(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateTenantDto,
  ): Promise<object> {
    return this.users.createTenant(user.organizationId, user.userId, dto);
  }

  @Patch('tenants/:id/status')
  @Roles(UserRole.MANAGER)
  setTenantStatus(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<object> {
    return this.users.setActive(
      user.organizationId,
      user.userId,
      id,
      dto.isActive,
    );
  }
}

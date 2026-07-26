import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { CreateUnitDto } from './dto/create-unit.dto';
import { ListUnitsDto } from './dto/list-units.dto';
import { PortfolioService } from './portfolio.service';

@ApiTags('portfolio')
@Controller('units')
export class UnitsController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get()
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListUnitsDto,
  ): Promise<object> {
    return this.portfolio.listUnits(user, query);
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateUnitDto,
  ): Promise<object> {
    return this.portfolio.createUnit(user.organizationId, user.userId, dto);
  }
}

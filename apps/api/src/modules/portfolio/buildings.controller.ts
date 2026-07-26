import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { CreateBuildingDto } from './dto/create-building.dto';
import { CreateFloorDto } from './dto/create-floor.dto';
import { ListBuildingsDto } from './dto/list-buildings.dto';
import { PortfolioService } from './portfolio.service';

@ApiTags('portfolio')
@Controller('buildings')
export class BuildingsController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get()
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListBuildingsDto,
  ): Promise<object> {
    return this.portfolio.listBuildings(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object> {
    return this.portfolio.findBuilding(user, id);
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateBuildingDto,
  ): Promise<object> {
    return this.portfolio.createBuilding(
      user.organizationId,
      user.userId,
      dto,
    );
  }

  @Post(':buildingId/floors')
  @Roles(UserRole.MANAGER)
  createFloor(
    @CurrentUser() user: AuthPrincipal,
    @Param('buildingId', ParseUUIDPipe) buildingId: string,
    @Body() dto: CreateFloorDto,
  ): Promise<object> {
    return this.portfolio.createFloor(
      user.organizationId,
      user.userId,
      buildingId,
      dto,
    );
  }
}

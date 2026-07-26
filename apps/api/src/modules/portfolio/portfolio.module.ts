import { Module } from '@nestjs/common';
import { BuildingsController } from './buildings.controller';
import { PortfolioService } from './portfolio.service';
import { UnitsController } from './units.controller';

@Module({
  controllers: [BuildingsController, UnitsController],
  providers: [PortfolioService],
})
export class PortfolioModule {}

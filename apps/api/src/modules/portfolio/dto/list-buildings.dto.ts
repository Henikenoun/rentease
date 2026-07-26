import { BuildingStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ListBuildingsDto extends PaginationDto {
  @IsOptional()
  @IsEnum(BuildingStatus)
  status?: BuildingStatus;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

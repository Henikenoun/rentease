import { UnitType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateUnitDto {
  @IsUUID()
  buildingId!: string;

  @IsOptional()
  @IsUUID()
  floorId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(40)
  reference!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  unitNumber?: string;

  @IsEnum(UnitType)
  unitType: UnitType = UnitType.APARTMENT;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  surfaceM2?: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthlyRent!: number;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;
}

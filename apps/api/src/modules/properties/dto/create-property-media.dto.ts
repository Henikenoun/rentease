import { PropertyMediaKind } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePropertyMediaDto {
  @IsOptional()
  @IsEnum(PropertyMediaKind)
  kind: PropertyMediaKind = PropertyMediaKind.IMAGE;

  @IsString()
  @IsUrl({
    protocols: ['https'],
    require_protocol: true,
    require_tld: true,
  })
  @MaxLength(2048)
  externalUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  altText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  creditName?: string;

  @IsOptional()
  @IsUrl({
    protocols: ['https'],
    require_protocol: true,
    require_tld: true,
  })
  @MaxLength(2048)
  creditUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  sortOrder = 0;
}

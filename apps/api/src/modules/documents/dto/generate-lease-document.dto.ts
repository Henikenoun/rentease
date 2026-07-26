import { LeaseDocumentKind } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class GenerateLeaseDocumentDto {
  @IsEnum(LeaseDocumentKind)
  kind: LeaseDocumentKind = LeaseDocumentKind.LEASE_CONTRACT;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title?: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ResolveClaimDto {
  @ApiProperty({
    minLength: 10,
    maxLength: 5_000,
    description:
      'Intervention réalisée et résultat communiqué au locataire',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(5_000)
  summary!: string;
}

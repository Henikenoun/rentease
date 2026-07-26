import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ReopenClaimDto {
  @ApiProperty({ minLength: 5, maxLength: 2_000 })
  @IsString()
  @MinLength(5)
  @MaxLength(2_000)
  reason!: string;
}

import { Type } from 'class-transformer';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateFloorDto {
  @Type(() => Number)
  @IsInt()
  @Min(-20)
  @Max(250)
  level!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  label!: string;
}

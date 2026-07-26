import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class AssignClaimDto {
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsInt()
  @Min(0)
  revision!: number;
}

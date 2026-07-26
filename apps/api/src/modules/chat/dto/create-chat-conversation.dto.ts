import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateChatConversationDto {
  @IsOptional()
  @IsUUID()
  leaseId?: string;

  @IsOptional()
  @IsUUID()
  claimId?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;
}

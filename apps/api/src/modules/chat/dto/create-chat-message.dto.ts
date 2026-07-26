import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateChatMessageDto {
  @IsString()
  @MinLength(2)
  @MaxLength(1_500)
  content!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  clientRequestId?: string;
}

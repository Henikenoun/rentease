import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadPropertyMediaDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  altText?: string;
}

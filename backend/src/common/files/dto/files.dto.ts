import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileAccessScope } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsIdString } from '@/common/http';

export class FileIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class UploadFileFieldsDto {
  @ApiPropertyOptional({ enum: FileAccessScope, default: FileAccessScope.PUBLIC })
  @IsOptional()
  @IsEnum(FileAccessScope)
  access_scope?: FileAccessScope;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  minimum_authority_level?: number | null;

  @ApiPropertyOptional({ description: 'SHA-256 lowercase hex' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  checksum?: string;
}

export class FileObjectDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  original_name!: string;

  @ApiProperty()
  mime_type!: string;

  @ApiAmountProperty({ description: '바이트 수(문자열)' })
  size!: string;

  @ApiProperty()
  checksum!: string;

  @ApiProperty({ enum: FileAccessScope })
  access_scope!: FileAccessScope;

  @ApiPropertyOptional({ nullable: true, type: Number })
  minimum_authority_level!: number | null;

  @ApiIdProperty()
  uploaded_by_user_id!: string;
}

export class DeleteFileResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

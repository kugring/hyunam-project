import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsIdString } from '@/common/http';

export class ListResourcesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ResourceFileDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  category!: string | null;

  @ApiIdProperty()
  file_id!: string;

  @ApiIdProperty()
  created_by_user_id!: string;

  @ApiProperty({ example: '2026-06-01T09:00:00.000Z' })
  created_at!: string;

  /** 받기 전에 무엇을 받는지 알아야 한다. `FileObject.original_name`. */
  @ApiProperty({ example: 'newcomer-guide.pdf' })
  file_name!: string;

  @ApiAmountProperty({ description: '바이트' })
  file_size!: string;
}

export class PageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class ResourceFileListResponseDto {
  @ApiProperty({ type: [ResourceFileDto] })
  items!: ResourceFileDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

/*
 * 자료실 쓰기. 서비스에는 이미 lifecycle이 다 있었고 HTTP 노출만 빠져 있었다.
 *
 * `category`는 자유 문자열이다(안내·교육 등). enum으로 묶으면 교회마다 다른 분류를
 * 코드 배포 없이 못 늘린다.
 */
export class ResourceFileIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreateResourceFileBodyDto {
  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MaxLength(250)
  title!: string;

  @ApiIdProperty({ description: '업로드한 자료 파일' })
  @IsIdString()
  file_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100, example: '안내' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(100)
  category?: string | null;
}

export class PatchResourceFileBodyDto {
  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  title?: string;

  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  file_id?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(100)
  category?: string | null;
}

export class DeleteResourceFileResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

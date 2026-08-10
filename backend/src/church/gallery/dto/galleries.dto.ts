import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class GalleryIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListGalleriesQueryDto {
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

export class GalleryPhotoDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  file_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  caption!: string | null;

  @ApiProperty()
  sort_order!: number;
}

export class GallerySummaryDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  /** 행사 기간. 하루짜리면 시작만 있고, 언제 찍었는지 모르면 둘 다 null이다. */
  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-04-05' })
  event_start_date!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-04-06' })
  event_end_date!: string | null;

  @ApiProperty({ description: '보관하지 않은 사진 수' })
  photo_count!: number;

  @ApiIdProperty({ nullable: true })
  cover_photo_id!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;
}

export class GalleryDetailDto extends GallerySummaryDto {
  @ApiProperty({ type: [GalleryPhotoDto] })
  photos!: GalleryPhotoDto[];
}

export class PageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class GalleryListResponseDto {
  @ApiProperty({ type: [GallerySummaryDto] })
  items!: GallerySummaryDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

/*
 * 갤러리 쓰기. 서비스에는 이미 lifecycle이 있었고 HTTP 노출만 빠져 있었다.
 *
 * 행사 기간은 둘 다 선택이다. 끝만 보내는 건 서버가 거절한다 — 기간의 끝만 아는
 * 상태는 말이 안 되고 DB CHECK도 같은 것을 막는다.
 */
export class CreateGalleryBodyDto {
  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MaxLength(250)
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-04-05' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsDateString()
  event_start_date?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-04-06' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsDateString()
  event_end_date?: string | null;
}

export class PatchGalleryBodyDto {
  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  title?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-04-05' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsDateString()
  event_start_date?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-04-06' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsDateString()
  event_end_date?: string | null;
}

export class DeleteGalleryResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

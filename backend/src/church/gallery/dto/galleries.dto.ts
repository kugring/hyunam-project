import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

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

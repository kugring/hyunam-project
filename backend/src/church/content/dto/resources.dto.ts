import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { ApiIdProperty } from '@/common/http';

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

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { ApiAmountProperty, ApiIdProperty } from '@/common/http';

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

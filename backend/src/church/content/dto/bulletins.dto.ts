import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

import { ApiIdProperty } from '@/common/http';

export class ListBulletinsQueryDto {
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

export class BulletinDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ example: '2026-08-03' })
  service_date!: string;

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

export class BulletinListResponseDto {
  @ApiProperty({ type: [BulletinDto] })
  items!: BulletinDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

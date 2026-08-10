import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class NoticeIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListNoticesQueryDto {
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

export class CreateNoticeBodyDto {
  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  content!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_pinned?: boolean;
}

export class PatchNoticeBodyDto {
  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  content?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_pinned?: boolean;
}

export class NoticeDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty()
  is_pinned!: boolean;

  @ApiIdProperty()
  created_by_user_id!: string;

  /** 공개 방문자는 user_id를 이름으로 바꿀 수 없어 함께 싣는다. 닉네임 우선. */
  @ApiProperty({ example: '교회사무실' })
  author_name!: string;

  @ApiProperty({ example: '2026-08-03T09:00:00.000Z' })
  created_at!: string;
}

export class PageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class NoticeListResponseDto {
  @ApiProperty({ type: [NoticeDto] })
  items!: NoticeDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

export class DeleteNoticeResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

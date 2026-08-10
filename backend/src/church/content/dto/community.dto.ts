import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class CommunityPostIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListCommunityQueryDto {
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

export class CreateCommunityPostBodyDto {
  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  content!: string;
}

export class PatchCommunityPostBodyDto {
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
}

export class CommunityPostDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  content!: string;

  @ApiIdProperty()
  author_user_id!: string;

  /** 공개 방문자는 user_id를 이름으로 바꿀 수 없어 함께 싣는다. 닉네임 우선. */
  @ApiProperty({ example: '이수진' })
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

export class CommunityPostListResponseDto {
  @ApiProperty({ type: [CommunityPostDto] })
  items!: CommunityPostDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

export class DeleteCommunityPostResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

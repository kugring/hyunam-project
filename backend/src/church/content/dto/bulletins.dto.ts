import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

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

/*
 * 주보 쓰기.
 *
 * 서비스에는 create·update·archive·restore가 이미 다 있었고 HTTP로 노출만 안 돼
 * 있었다. 주보는 매주 갱신되는 콘텐츠라 등록 없이는 운영이 안 된다.
 *
 * `service_date`는 그 주보가 어느 주일 것인지다. 올린 날이 아니라 예배 날이라
 * 사용자가 직접 고른다.
 */
export class BulletinIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreateBulletinBodyDto {
  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MaxLength(250)
  title!: string;

  @ApiProperty({ example: '2026-08-03' })
  @IsDateString()
  service_date!: string;

  @ApiIdProperty({ description: '업로드한 주보 파일' })
  @IsIdString()
  file_id!: string;
}

export class PatchBulletinBodyDto {
  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  title?: string;

  @ApiPropertyOptional({ example: '2026-08-03' })
  @IsOptional()
  @IsDateString()
  service_date?: string;

  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  file_id?: string;
}

export class DeleteBulletinResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class ServiceOccurrenceIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListServiceOccurrencesQueryDto {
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

export class CreateServiceOccurrenceBodyDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title!: string;

  @ApiProperty({ description: 'ISO-8601' })
  @IsDateString()
  starts_at!: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  service_type?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string | null;
}

export class PatchServiceOccurrenceBodyDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title?: string;

  @ApiPropertyOptional({ description: 'ISO-8601' })
  @IsOptional()
  @IsDateString()
  starts_at?: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  service_type?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string | null;
}

export class ServiceOccurrenceDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  service_type!: string | null;

  @ApiProperty()
  starts_at!: string;

  @ApiProperty({ nullable: true, type: String })
  location!: string | null;
}

export class ServiceOccurrencePageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class ServiceOccurrenceListResponseDto {
  @ApiProperty({ type: [ServiceOccurrenceDto] })
  items!: ServiceOccurrenceDto[];

  @ApiProperty({ type: ServiceOccurrencePageInfoDto })
  page_info!: ServiceOccurrencePageInfoDto;
}

export class DeleteServiceOccurrenceResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

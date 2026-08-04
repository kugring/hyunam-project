import { IsOptional, IsString } from 'class-validator';
import { WorshipMaterialSourceType, WorshipServiceCategory } from '@prisma/client';

export class CreateWorshipMaterialDto {
  @IsString() title!: string;
  service_category!: WorshipServiceCategory;
  @IsString() service_date!: string; // ISO
  source_type!: WorshipMaterialSourceType;
  @IsOptional() @IsString() preacher_name?: string;
  @IsOptional() @IsString() series_name?: string;
  @IsOptional() @IsString() youtube_url?: string;
  @IsOptional() @IsString() file_id?: string;
}

export class UpdateWorshipMaterialDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() service_category?: WorshipServiceCategory;
  @IsOptional() @IsString() service_date?: string;
  @IsOptional() source_type?: WorshipMaterialSourceType;
  @IsOptional() @IsString() preacher_name?: string;
  @IsOptional() @IsString() series_name?: string;
  @IsOptional() @IsString() youtube_url?: string;
  @IsOptional() @IsString() file_id?: string;
}

import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class OrderFilterDto extends PaginationQueryDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() pin?: string;
  @IsOptional() @IsIn(['ALL', 'PENDING', 'APPROVED', 'REFUNDED', 'CANCELLED']) status?: string;
  @IsOptional() @IsString() from?: string; // YYYY-MM-DD (KST)
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsIn(['created_at', 'total_price']) sort?: string;
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
}

import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class ChargeFilterDto extends PaginationQueryDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() pin?: string;
  @IsOptional() @IsIn(['ALL', 'PENDING', 'APPROVED', 'DECLINED']) status?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsIn(['created_at', 'amount']) sort?: string;
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
}

export class LedgerFilterDto extends PaginationQueryDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() pin?: string;
  @IsOptional() @IsIn(['ALL', 'DEBIT', 'CREDIT']) direction?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsIn(['created_at', 'amount']) sort?: string;
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
}

import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class RequestChargeDto {
  @IsInt()
  @Min(1)
  amount!: number;
}

export class DirectChargeDto {
  @IsString()
  user_id!: string;

  @IsInt()
  @Min(1)
  amount!: number;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ChargeReasonDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

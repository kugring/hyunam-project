import { IsOptional, IsString, Length, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(8, { message: '비밀번호는 최소 8자' })
  password!: string;

  @Matches(/^\d{4}$/, { message: 'PIN은 4자리 숫자' })
  pin!: string;

  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone_number?: string;
}

export class PasswordLoginDto {
  // 로그인 식별자: nickname 또는 email (셀프 가입은 password+pin+name, 로그인 식별자 정책은 추후 확정 TODO)
  @IsString()
  identifier!: string;

  @IsString()
  password!: string;
}

export class PinLoginDto {
  @Matches(/^\d{4}$/, { message: 'PIN은 4자리 숫자' })
  pin!: string;
}

export class ChangePinDto {
  @IsOptional()
  @Matches(/^\d{4}$/)
  current_pin?: string;

  @Matches(/^\d{4}$/)
  new_pin!: string;
}

export class CheckPinDto {
  @Length(4, 4)
  pin!: string;
}

export class CheckNicknameDto {
  @IsString()
  nickname!: string;
}

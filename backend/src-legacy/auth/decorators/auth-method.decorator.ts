import { SetMetadata } from '@nestjs/common';
import { AuthMethod } from '../auth.types';

export const AUTH_METHODS_KEY = 'auth_methods';
/** 엔드포인트 허용 인증방식 지정: @AllowAuthMethods('pin') */
export const AllowAuthMethods = (...methods: AuthMethod[]) =>
  SetMetadata(AUTH_METHODS_KEY, methods);

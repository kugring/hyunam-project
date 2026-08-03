import { HttpException, HttpStatus } from '@nestjs/common';
import { ResponseCodeValue } from '../response-code';

/**
 * 도메인 예외 — HTTP 상태 + 우리 에러 코드를 함께 던진다.
 * 예: throw new AppException(ResponseCode.POINT_NOT_ENOUGH, HttpStatus.CONFLICT, '포인트 부족')
 */
export class AppException extends HttpException {
  constructor(
    public readonly code: ResponseCodeValue,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    message?: string,
  ) {
    super({ code, message: message ?? code }, status);
  }
}

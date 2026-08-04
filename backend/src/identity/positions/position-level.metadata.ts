import { SetMetadata } from '@nestjs/common';

export const POSITION_LEVEL_METADATA = 'hyunam:position-level';

export function RequirePositionLevel(minimumLevel: number): MethodDecorator & ClassDecorator {
  if (!Number.isInteger(minimumLevel) || minimumLevel < 1 || minimumLevel > 100) {
    throw new RangeError('최소 직책 레벨은 1~100 정수여야 합니다.');
  }
  return SetMetadata(POSITION_LEVEL_METADATA, minimumLevel);
}

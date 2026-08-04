import { createHash, timingSafeEqual } from 'node:crypto';

import { Injectable } from '@nestjs/common';

const HASH_ALGORITHM = 'sha256';
const HASH_PREFIX = `${HASH_ALGORITHM}:`;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

@Injectable()
export class RefreshTokenHasher {
  digest(token: string): string {
    if (token.length === 0) {
      throw new Error('refresh token은 비어 있을 수 없습니다.');
    }

    const digest = createHash(HASH_ALGORITHM).update(token, 'utf8').digest('hex');
    return `${HASH_PREFIX}${digest}`;
  }

  matches(token: string, storedDigest: string): boolean {
    if (token.length === 0) {
      return false;
    }

    const storedHex = storedDigest.startsWith(HASH_PREFIX)
      ? storedDigest.slice(HASH_PREFIX.length)
      : '';

    if (!SHA256_HEX_PATTERN.test(storedHex)) {
      return false;
    }

    const actualHex = this.digest(token).slice(HASH_PREFIX.length);
    return timingSafeEqual(Buffer.from(actualHex, 'hex'), Buffer.from(storedHex, 'hex'));
  }
}

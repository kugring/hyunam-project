import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role, User } from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { PrismaService } from '../prisma/prisma.service';
import { AuthMethod, JwtPayload } from './auth.types';
import { RegisterDto } from './dto/auth.dto';
import { PinLockService } from './pin-lock.service';
import {
  hashPassword,
  hashPin,
  pinLookup,
  verifyPassword,
  verifyPin,
} from './pin.util';

@Injectable()
export class AuthService {
  private readonly pinSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly pinLock: PinLockService,
  ) {
    // PIN 조회 HMAC은 전용 시크릿 사용(JWT 로테이션과 분리)
    this.pinSecret = this.config.get<string>('PIN_LOOKUP_SECRET', '');
  }

  private sign(user: Pick<User, 'id' | 'role'>, am: AuthMethod): string {
    const payload: JwtPayload = { sub: user.id, role: user.role, am };
    const expiresIn =
      am === 'pin'
        ? this.config.get<string>('JWT_PIN_EXPIRES_IN', '10y')
        : this.config.get<string>('JWT_EXPIRES_IN', '10y');
    return this.jwt.sign(payload, { expiresIn });
  }

  async register(dto: RegisterDto) {
    const lookup = pinLookup(dto.pin, this.pinSecret);
    const dupPin = await this.prisma.user.findUnique({ where: { pin_lookup: lookup } });
    if (dupPin) throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, 'PIN 중복');

    if (dto.nickname) {
      const dupNick = await this.prisma.user.findUnique({ where: { nickname: dto.nickname } });
      if (dupNick) throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '닉네임 중복');
    }

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        nickname: dto.nickname,
        email: dto.email,
        phone_number: dto.phone_number,
        password_hash: await hashPassword(dto.password),
        pin_hash: await hashPin(dto.pin),
        pin_lookup: lookup,
        role: Role.USER,
      },
    });
    return { id: user.id, token: this.sign(user, 'password') };
  }

  async loginPin(pin: string) {
    const lookup = pinLookup(pin, this.pinSecret);
    const user = await this.prisma.user.findUnique({ where: { pin_lookup: lookup } });
    // 존재하지 않는 PIN은 잠금 카운트에 넣지 않음(결정 14A) — 매칭된 유저 기준만.
    if (!user || !user.pin_hash) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, 'PIN 불일치');
    }
    if (await this.pinLock.isLocked(user.id)) {
      throw new AppException(ResponseCode.PIN_LOCKED, HttpStatus.TOO_MANY_REQUESTS, '잠김');
    }
    if (!user.is_active) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '비활성 계정');
    }
    const ok = await verifyPin(user.pin_hash, pin);
    if (!ok) {
      await this.pinLock.recordFailure(user.id);
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, 'PIN 불일치');
    }
    await this.pinLock.reset(user.id);
    return { id: user.id, token: this.sign(user, 'pin') };
  }

  async loginPassword(identifier: string, password: string) {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ nickname: identifier }, { email: identifier }] },
    });
    if (!user || !user.password_hash) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '로그인 실패');
    }
    if (await this.pinLock.isLocked(user.id)) {
      throw new AppException(ResponseCode.PIN_LOCKED, HttpStatus.TOO_MANY_REQUESTS, '잠김');
    }
    const ok = await verifyPassword(user.password_hash, password);
    if (!ok) {
      await this.pinLock.recordFailure(user.id);
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '로그인 실패');
    }
    await this.pinLock.reset(user.id);
    return { id: user.id, token: this.sign(user, 'password') };
  }

  /** 게스트 세션 — 공용 게스트 계정(is_guest)로 발급. 현금 주문 전용(정책 §4.4). */
  async guestSession() {
    const guest = await this.prisma.user.findFirst({ where: { is_guest: true, is_active: true } });
    if (!guest) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '게스트 계정 없음');
    }
    return { id: guest.id, token: this.sign(guest, 'guest') };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    const { pin_hash, password_hash, pin_lookup: _l, ...safe } = user;
    void pin_hash;
    void password_hash;
    void _l;
    return safe;
  }
}

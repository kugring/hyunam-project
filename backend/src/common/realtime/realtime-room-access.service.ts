import { Injectable } from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  cafeAccountRoom,
  KEEPER_CAFE_ROOM,
  KIOSK_BROADCAST_ROOM,
  kioskRoom,
  practiceRoom,
} from './realtime-rooms';
import type { RealtimePrincipal } from './realtime-principal';

export class RealtimeRoomAccessError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

@Injectable()
export class RealtimeRoomAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async authorizeJoin(principal: RealtimePrincipal | null, room: string): Promise<string> {
    const normalized = room.trim();
    if (normalized === KEEPER_CAFE_ROOM) {
      return this.authorizeKeeperCafe(principal);
    }
    if (normalized === KIOSK_BROADCAST_ROOM) {
      if (principal === null || principal.kind !== 'kiosk') {
        throw new RealtimeRoomAccessError(
          'REALTIME_ROOM_FORBIDDEN',
          '키오스크 broadcast room 권한이 없습니다.',
        );
      }
      return KIOSK_BROADCAST_ROOM;
    }

    const kioskMatch = /^kiosk:(.+)$/.exec(normalized);
    if (kioskMatch !== null) {
      return this.authorizeKiosk(principal, kioskMatch[1]);
    }

    const cafeAccountMatch = /^cafeAccount:([1-9]\d*)$/.exec(normalized);
    if (cafeAccountMatch !== null) {
      return this.authorizeCafeAccount(principal, BigInt(cafeAccountMatch[1]));
    }

    const practiceMatch = /^practice:([1-9]\d*)$/.exec(normalized);
    if (practiceMatch !== null) {
      // room 이름 형식만 검증하고 참가는 P4-25로 넘긴다.
      practiceRoom(BigInt(practiceMatch[1]));
      throw new RealtimeRoomAccessError(
        'PRACTICE_ROOM_DEFERRED',
        'practice room 참가는 P4-25에서 구현한다.',
      );
    }

    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', '알 수 없는 room입니다.');
  }

  private async authorizeKeeperCafe(principal: RealtimePrincipal | null): Promise<string> {
    if (principal === null || principal.kind !== 'user') {
      throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '카페지기 room 권한이 없습니다.');
    }
    await this.requireActiveUserSession(principal.userId, principal.sessionId);
    const keeper = await this.prisma.cafeAccount.findFirst({
      where: {
        account_type: CafeAccountType.USER,
        user_id: principal.userId,
        is_keeper: true,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (keeper === null) {
      throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '카페지기 room 권한이 없습니다.');
    }
    return KEEPER_CAFE_ROOM;
  }

  private authorizeKiosk(principal: RealtimePrincipal | null, clientKey: string): string {
    let roomName: string;
    try {
      roomName = kioskRoom(clientKey);
    } catch {
      throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', '알 수 없는 room입니다.');
    }
    if (principal === null || principal.kind !== 'kiosk' || principal.clientKey !== clientKey) {
      throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '키오스크 room 권한이 없습니다.');
    }
    return roomName;
  }

  private async authorizeCafeAccount(
    principal: RealtimePrincipal | null,
    cafeAccountId: bigint,
  ): Promise<string> {
    const roomName = cafeAccountRoom(cafeAccountId);
    const account = await this.prisma.cafeAccount.findFirst({
      where: { id: cafeAccountId, deleted_at: null },
      select: { id: true, user_id: true },
    });
    if (account === null) {
      throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '계정 room 권한이 없습니다.');
    }

    if (principal?.kind === 'pin' && principal.cafeAccountId === cafeAccountId) {
      return roomName;
    }

    if (principal?.kind === 'user') {
      await this.requireActiveUserSession(principal.userId, principal.sessionId);
      if (account.user_id === principal.userId) return roomName;
      const keeper = await this.prisma.cafeAccount.findFirst({
        where: {
          account_type: CafeAccountType.USER,
          user_id: principal.userId,
          is_keeper: true,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (keeper !== null) return roomName;
    }

    throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '계정 room 권한이 없습니다.');
  }

  private async requireActiveUserSession(userId: bigint, sessionId: bigint): Promise<void> {
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        user_id: userId,
        deleted_at: null,
        expires_at: { gt: new Date() },
        user: { deleted_at: null },
      },
      select: { id: true },
    });
    if (session === null) {
      throw new RealtimeRoomAccessError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
    }
  }
}

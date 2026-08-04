import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CafeOrderStatus, PaymentMethod } from '@prisma/client';

import type { AppEnvironment } from '@/common/config';
import { PrismaService } from '@/common/database';

import {
  TTS_SETTING_KEYS,
  buildTtsCallPayload,
  parseTtsCallSettings,
  resolveTtsProvider,
  type TtsCallPayload,
  type TtsCallSettings,
} from './tts-call-policy';
import {
  TtsCallConfigurationError,
  TtsCallInputError,
  TtsCallNotCallableError,
  TtsCallUnavailableError,
} from './tts-call.errors';

export type TtsCallResolution =
  | { enabled: false; reason: 'DISABLED' }
  | { enabled: true; payload: TtsCallPayload };

interface CallableOrder {
  id: bigint;
  status: CafeOrderStatus;
  payment_method: PaymentMethod;
  call_name: string | null;
  cafeAccount: { display_name: string; deleted_at: Date | null } | null;
}

/**
 * 완료된 주문의 호출 payload를 조립하는 읽기 전용 서비스다.
 * DB·Outbox·AuditLog를 바꾸지 않으며 실제 발행·room routing·재시도는 P4 publisher가 맡는다.
 */
@Injectable()
export class TtsCallService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppEnvironment, true>,
  ) {}

  async resolveCall(orderId: bigint): Promise<TtsCallResolution> {
    this.validateOrderId(orderId);
    // 설정을 먼저 읽어 비활성일 때는 주문을 조회하지 않는다. 잘못된 설정은 비활성이어도 fail-closed한다.
    const settings = await this.readSettings();
    if (!settings.enabled) return { enabled: false, reason: 'DISABLED' };

    const provider = resolveTtsProvider(this.config.get('TTS_PROVIDER', { infer: true }));
    const callName = await this.readCallName(orderId);
    return {
      enabled: true,
      payload: buildTtsCallPayload({ provider, orderId, callName, settings }),
    };
  }

  async readSettings(): Promise<TtsCallSettings> {
    const rows = await this.query(() =>
      this.prisma.cafeSetting.findMany({
        where: { key: { in: [...TTS_SETTING_KEYS] }, deleted_at: null },
        select: { key: true, value: true },
      }),
    );
    return parseTtsCallSettings(rows);
  }

  private async readCallName(orderId: bigint): Promise<string> {
    const order = await this.query(() =>
      this.prisma.cafeOrder.findFirst({
        where: { id: orderId, deleted_at: null },
        select: {
          id: true,
          status: true,
          payment_method: true,
          call_name: true,
          cafeAccount: { select: { display_name: true, deleted_at: true } },
        },
      }),
    );
    if (order === null) {
      throw new TtsCallNotCallableError('활성 주문을 찾을 수 없습니다.');
    }
    return this.callNameOf(order);
  }

  private callNameOf(order: CallableOrder): string {
    if (order.status !== CafeOrderStatus.COMPLETED) {
      throw new TtsCallNotCallableError(`${order.status} 주문은 호출할 수 없습니다.`);
    }
    if (order.payment_method === PaymentMethod.CASH) {
      if (order.call_name === null) {
        throw new TtsCallUnavailableError('CASH 주문에 호출명이 없습니다.');
      }
      return order.call_name;
    }
    if (order.cafeAccount === null || order.cafeAccount.deleted_at !== null) {
      throw new TtsCallNotCallableError('활성 CafeAccount를 찾을 수 없습니다.');
    }
    return order.cafeAccount.display_name;
  }

  private validateOrderId(orderId: bigint): void {
    if (typeof orderId !== 'bigint' || orderId <= 0n) {
      throw new TtsCallInputError('orderId는 양수 BIGINT여야 합니다.');
    }
  }

  // Prisma 오류가 그대로 새어 나가지 않도록 도메인 오류로 감싼다.
  private async query<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof TtsCallConfigurationError) throw error;
      throw new TtsCallUnavailableError('TTS 호출 정보를 조회하지 못했습니다.');
    }
  }
}

import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PointChargeStatus,
  PointDirection,
  PointHistoryRefType,
  Prisma,
} from '@prisma/client';
import { pinLookup } from '../auth/pin.util';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { kstDayRange, weekStart } from '../common/time';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ChargeFilterDto, LedgerFilterDto } from './dto/point-filter.dto';
import { PointLedgerService } from './point-ledger.service';

@Injectable()
export class PointsService {
  private readonly min: number;
  private readonly max: number;
  private readonly unit: number;
  private readonly pinSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: PointLedgerService,
    private readonly realtime: RealtimeService,
    config: ConfigService,
  ) {
    this.min = config.get<number>('POINT_CHARGE_MIN', 1000);
    this.max = config.get<number>('POINT_CHARGE_MAX', 1000000);
    this.unit = config.get<number>('POINT_CHARGE_UNIT', 100);
    this.pinSecret = config.get<string>('PIN_LOOKUP_SECRET', '');
  }

  private async userIdByPin(pin: string): Promise<string> {
    const u = await this.prisma.user.findUnique({
      where: { pin_lookup: pinLookup(pin, this.pinSecret) },
      select: { id: true },
    });
    return u?.id ?? '__none__';
  }

  /** 충전 관리 목록 + 필터 (§3.7.2). */
  async chargesAdmin(q: ChargeFilterDto) {
    const where: Prisma.PointChargeWhereInput = {};
    if (q.pin) {
      where.user_id = await this.userIdByPin(q.pin);
    } else if (q.name) {
      where.OR = [
        { user: { name: { contains: q.name } } },
        { keeper: { name: { contains: q.name } } },
      ];
    }
    if (q.status && q.status !== 'ALL') where.status = q.status as PointChargeStatus;
    if (q.from || q.to) {
      where.created_at = {};
      if (q.from) (where.created_at as Prisma.DateTimeFilter).gte = kstDayRange(q.from).start;
      if (q.to) (where.created_at as Prisma.DateTimeFilter).lte = kstDayRange(q.to).end;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.pointCharge.findMany({
        where,
        include: { user: { select: { name: true } }, keeper: { select: { name: true } } },
        orderBy: { [q.sort ?? 'created_at']: q.order ?? 'desc' },
        skip: q.skip,
        take: q.limit,
      }),
      this.prisma.pointCharge.count({ where }),
    ]);
    return { items, total, page: q.page, limit: q.limit };
  }

  /** 원장 관리 목록 + 필터 (§3.7.3). */
  async ledgerAdmin(q: LedgerFilterDto) {
    const where: Prisma.PointHistoryWhereInput = {};
    if (q.pin) {
      where.user_id = await this.userIdByPin(q.pin);
    } else if (q.name) {
      where.user = { name: { contains: q.name } };
    }
    if (q.direction && q.direction !== 'ALL') where.direction = q.direction as PointDirection;
    if (q.from || q.to) {
      where.created_at = {};
      if (q.from) (where.created_at as Prisma.DateTimeFilter).gte = kstDayRange(q.from).start;
      if (q.to) (where.created_at as Prisma.DateTimeFilter).lte = kstDayRange(q.to).end;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.pointHistory.findMany({
        where,
        include: { user: { select: { name: true } } },
        orderBy: { [q.sort ?? 'created_at']: q.order ?? 'desc' },
        skip: q.skip,
        take: q.limit,
      }),
      this.prisma.pointHistory.count({ where }),
    ]);
    return { items, total, page: q.page, limit: q.limit };
  }

  async balance(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { point: true },
    });
    return { point: user?.point ?? 0 };
  }

  historyMine(userId: string) {
    return this.prisma.pointHistory.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  chargesMine(userId: string) {
    return this.prisma.pointCharge.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
  }

  pendingCharges() {
    return this.prisma.pointCharge.findMany({
      where: { status: PointChargeStatus.PENDING },
      orderBy: { created_at: 'asc' },
    });
  }

  // ── 충전 요청 (USER) ──────────────────────────
  async requestCharge(userId: string, amount: number) {
    this.assertAmount(amount);
    const pending = await this.prisma.pointCharge.findFirst({
      where: { user_id: userId, status: PointChargeStatus.PENDING },
    });
    if (pending) {
      throw new AppException(ResponseCode.CHARGE_PENDING_EXISTS, HttpStatus.CONFLICT, '대기 충전 존재');
    }
    const charge = await this.prisma.pointCharge.create({
      data: { user_id: userId, amount, status: PointChargeStatus.PENDING },
    });
    this.realtime.pointChargeRequested(charge);
    // TODO: POINT_CHARGE_TIMEOUT_MS 경과 시 자동 DECLINED (스케줄러/지연 잡)
    return charge;
  }

  async cancelCharge(userId: string, chargeId: string) {
    const charge = await this.mustCharge(chargeId);
    if (charge.user_id !== userId) {
      throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    if (charge.status !== PointChargeStatus.PENDING) {
      throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '이미 처리됨');
    }
    const updated = await this.prisma.pointCharge.update({
      where: { id: chargeId },
      data: { status: PointChargeStatus.DECLINED, processed_at: new Date() },
    });
    this.realtime.pointChargeResolved(userId, { charge_id: chargeId, status: 'DECLINED' });
    return updated;
  }

  // ── 카페지기 처리 ─────────────────────────────
  async approveCharge(keeperId: string, chargeId: string) {
    const charge = await this.mustCharge(chargeId);
    if (charge.status !== PointChargeStatus.PENDING) {
      throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '이미 처리됨');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.ledger.recordMutation(tx, {
        userId: charge.user_id,
        direction: PointDirection.CREDIT,
        amount: charge.amount,
        refType: PointHistoryRefType.POINT_CHARGE,
        pointChargeId: charge.id,
        note: '충전 승인',
      });
      return tx.pointCharge.update({
        where: { id: chargeId },
        data: { status: PointChargeStatus.APPROVED, keeper_id: keeperId, processed_at: new Date() },
      });
    });
    this.realtime.pointChargeResolved(charge.user_id, { charge_id: chargeId, status: 'APPROVED' });
    return updated;
  }

  async declineCharge(keeperId: string, chargeId: string, reason?: string) {
    const charge = await this.mustCharge(chargeId);
    if (charge.status !== PointChargeStatus.PENDING) {
      throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '이미 처리됨');
    }
    const updated = await this.prisma.pointCharge.update({
      where: { id: chargeId },
      data: {
        status: PointChargeStatus.DECLINED,
        keeper_id: keeperId,
        reason: reason ?? null,
        processed_at: new Date(),
      },
    });
    this.realtime.pointChargeResolved(charge.user_id, { charge_id: chargeId, status: 'DECLINED' });
    return updated;
  }

  /** 직접 충전 — PointCharge(APPROVED) + 원장 CREDIT (결정 7A). */
  async directCharge(keeperId: string, userId: string, amount: number, reason?: string) {
    this.assertAmount(amount);
    return this.prisma.$transaction(async (tx) => {
      const charge = await tx.pointCharge.create({
        data: {
          user_id: userId,
          keeper_id: keeperId,
          amount,
          status: PointChargeStatus.APPROVED,
          reason: reason ?? null,
          processed_at: new Date(),
        },
      });
      await this.ledger.recordMutation(tx, {
        userId,
        direction: PointDirection.CREDIT,
        amount,
        refType: PointHistoryRefType.POINT_CHARGE,
        pointChargeId: charge.id,
        note: '직접 충전',
      });
      return charge;
    });
  }

  /** 주간 무료 가용성 — is_staff && 이번 주 미사용. */
  async weeklyFreeAvailability(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { is_staff: true },
    });
    if (!user?.is_staff) return { available: false };
    const used = await this.prisma.weeklyFreeDrinkUsage.findUnique({
      where: { user_id_week_start: { user_id: userId, week_start: weekStart() } },
    });
    return { available: !used };
  }

  // ── 내부 ──────────────────────────────────────
  private assertAmount(amount: number): void {
    if (amount < this.min || amount > this.max || amount % this.unit !== 0) {
      throw new AppException(
        ResponseCode.VALIDATION,
        HttpStatus.BAD_REQUEST,
        `충전 금액은 ${this.min}~${this.max}, ${this.unit}원 단위`,
      );
    }
  }

  private async mustCharge(chargeId: string) {
    const charge = await this.prisma.pointCharge.findUnique({ where: { id: chargeId } });
    if (!charge) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return charge;
  }
}

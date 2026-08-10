import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OrderStatus,
  PayMethod,
  PointDirection,
  PointHistoryRefType,
  PricingSource,
  Prisma,
} from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { pickCallName } from '../common/constants/bible-people';
import { kstDayRange, weekStart } from '../common/time';
import { pinLookup } from '../auth/pin.util';
import { PrismaService } from '../prisma/prisma.service';
import { OrderFilterDto } from './dto/order-filter.dto';
import { PointLedgerService } from '../points/point-ledger.service';
import { RealtimeService } from '../realtime/realtime.service';
import { TtsService } from '../tts/tts.service';
import { TtsOrderInput } from '../tts/ssml.builder';
import { OrderItemDto, PostPointOrderDto } from './dto/post-point-order.dto';
import { priceLine, PriceContext } from './pricing';

/** 계산된 주문 라인(미영속) — 포인트/현금 공통. */
export interface ComputedLine {
  menu_id: string;
  menu_name: string;
  quantity: number;
  unit_price: number;
  free_quantity: number;
  item_total: number;
  pricing_source: PricingSource;
  options: { option_id: string; unit_price: number; quantity: number }[];
}

export interface ComputedOrder {
  lines: ComputedLine[];
  total: number;
  usesWeekly: boolean;
}

@Injectable()
export class OrdersService {
  private readonly cartItemMax: number;
  private readonly cartItemsMax: number;
  private readonly pinSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: PointLedgerService,
    private readonly realtime: RealtimeService,
    private readonly tts: TtsService,
    config: ConfigService,
  ) {
    this.cartItemMax = config.get<number>('CART_ITEM_MAX', 10);
    this.cartItemsMax = config.get<number>('CART_ITEMS_MAX', 20);
    this.pinSecret = config.get<string>('PIN_LOOKUP_SECRET', '');
  }

  /** 관리 주문 목록 + 필터 (정책 §8.1 / §3.7.1). */
  async adminList(q: OrderFilterDto) {
    const where: Prisma.OrderWhereInput = {};
    if (q.pin) {
      const user = await this.prisma.user.findUnique({
        where: { pin_lookup: pinLookup(q.pin, this.pinSecret) },
        select: { id: true },
      });
      where.user_id = user?.id ?? '__none__';
    } else if (q.name) {
      where.user = { name: { contains: q.name } };
    }
    if (q.status && q.status !== 'ALL') where.status = q.status as OrderStatus;
    if (q.from || q.to) {
      where.created_at = {};
      if (q.from) (where.created_at as Prisma.DateTimeFilter).gte = kstDayRange(q.from).start;
      if (q.to) (where.created_at as Prisma.DateTimeFilter).lte = kstDayRange(q.to).end;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: { items: { include: { menu: true } }, user: { select: { name: true, nickname: true } } },
        orderBy: { [q.sort ?? 'created_at']: q.order ?? 'desc' },
        skip: q.skip,
        take: q.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page: q.page, limit: q.limit };
  }

  // ── 조회 ──────────────────────────────────────
  async queueAhead(orderId: string): Promise<number> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return this.prisma.order.count({
      where: {
        status: OrderStatus.PENDING,
        pay_method: PayMethod.POINT,
        created_at: { lt: order.created_at },
      },
    });
  }

  listMine(userId: string) {
    return this.prisma.order.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      include: { items: true },
    });
  }

  // ── 가격 계산 (포인트/현금 공통, 미영속) ──────────
  async computeOrder(userId: string, items: OrderItemDto[]): Promise<ComputedOrder> {
    if (items.length === 0 || items.length > this.cartItemsMax) {
      throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '장바구니 줄 수 초과');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '유저 없음');

    const menuIds = [...new Set(items.map((i) => i.menu_id))];
    const optionIds = [...new Set(items.flatMap((i) => i.option_ids ?? []))];

    const menus = await this.prisma.menu.findMany({ where: { id: { in: menuIds } } });
    const menuMap = new Map(menus.map((m) => [m.id, m]));

    const options = optionIds.length
      ? await this.prisma.option.findMany({ where: { id: { in: optionIds } } })
      : [];
    const optionMap = new Map(options.map((o) => [o.id, o]));

    // 메뉴에 연결된 옵션인지 검증용
    const menuOptions = await this.prisma.menuOption.findMany({
      where: { menu_id: { in: menuIds } },
    });
    const linkSet = new Set(menuOptions.map((mo) => `${mo.menu_id}:${mo.option_id}`));

    // 프로모션 활성 판단
    const now = new Date();
    const promos = await this.prisma.promotion.findMany({
      where: {
        is_enabled: true,
        AND: [
          { OR: [{ starts_at: null }, { starts_at: { lte: now } }] },
          { OR: [{ ends_at: null }, { ends_at: { gte: now } }] },
        ],
      },
    });
    const cafeSetting = await this.prisma.cafeSetting.findFirst();
    const isAllFree = cafeSetting?.is_all_free ?? false;

    // 주간 무료 자격 (is_staff + 이번주 미사용 + 포인트 주문) — 한 주 1잔이므로 첫 요청 라인에만
    const usedThisWeek = await this.prisma.weeklyFreeDrinkUsage.findUnique({
      where: { user_id_week_start: { user_id: userId, week_start: weekStart(now) } },
    });
    let weeklyBudget = user.is_staff && !usedThisWeek ? 1 : 0;

    const lines: ComputedLine[] = [];
    let total = 0;
    let usesWeekly = false;

    for (const item of items) {
      const menu = menuMap.get(item.menu_id);
      if (!menu) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '메뉴 없음');
      if (!(menu.is_active && !menu.is_sold_out && (menu.is_season === null || menu.is_season))) {
        throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '주문 불가 메뉴');
      }
      if (item.quantity < 1 || item.quantity > this.cartItemMax) {
        throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '수량 범위 초과');
      }

      const lineOptions = (item.option_ids ?? []).map((oid) => {
        const opt = optionMap.get(oid);
        if (!opt) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '옵션 없음');
        if (!linkSet.has(`${item.menu_id}:${oid}`)) {
          throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '메뉴에 없는 옵션');
        }
        if (opt.is_sold_out) {
          throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '품절 옵션');
        }
        return { option_id: oid, price: opt.price };
      });
      // TODO: 필수 옵션 그룹(is_required) 미선택 검증 (정책 §2.4)

      // 프로모션 평가 (이 메뉴에 적용되는 것)
      const promoFree = promos.some(
        (p) => p.type === 'FREE' && (p.scope === 'ALL_MENUS' || p.menu_id === menu.id),
      );
      const promoAmountOff = promos
        .filter(
          (p) =>
            p.type === 'AMOUNT_OFF' && (p.scope === 'ALL_MENUS' || p.menu_id === menu.id),
        )
        .reduce((sum, p) => sum + (p.amount_off ?? 0), 0);

      // 주간 무료 요청 라인 처리 (수량 1 고정)
      const wantsWeekly = !!item.apply_weekly_free && weeklyBudget > 0;
      const quantity = wantsWeekly ? 1 : item.quantity;

      const ctx: PriceContext = {
        is_all_free: isAllFree,
        menu_is_free: menu.is_free,
        promo_free: promoFree,
        promo_amount_off: promoAmountOff,
        weekly_free_eligible: wantsWeekly,
      };
      const result = priceLine(
        { menu_price: menu.price, quantity, option_prices: lineOptions.map((o) => o.price), apply_weekly_free: wantsWeekly },
        ctx,
      );
      if (result.pricing_source === PricingSource.WEEKLY_FREE) {
        weeklyBudget -= 1;
        usesWeekly = true;
      }

      lines.push({
        menu_id: menu.id,
        menu_name: menu.name,
        quantity,
        unit_price: result.unit_price,
        free_quantity: result.free_quantity,
        item_total: result.item_total,
        pricing_source: result.pricing_source,
        options: lineOptions.map((o) => ({ option_id: o.option_id, unit_price: o.price, quantity: 1 })),
      });
      total += result.item_total;
    }

    return { lines, total, usesWeekly };
  }

  // ── 포인트 주문 생성 ──────────────────────────
  async createPointOrder(userId: string, dto: PostPointOrderDto) {
    const computed = await this.computeOrder(userId, dto.items);

    const order = await this.prisma
      .$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            user_id: userId,
            status: OrderStatus.PENDING,
            pay_method: PayMethod.POINT,
            total_price: computed.total,
          },
        });
        await this.persistLines(tx, created.id, computed.lines);

        if (computed.total > 0) {
          await this.ledger.recordMutation(tx, {
            userId,
            direction: PointDirection.DEBIT,
            amount: computed.total,
            refType: PointHistoryRefType.ORDER,
            orderId: created.id,
            note: '포인트 주문',
          });
        }
        if (computed.usesWeekly) {
          await tx.weeklyFreeDrinkUsage.create({
            data: { user_id: userId, week_start: weekStart(created.created_at), order_id: created.id },
          });
        }
        return created;
      })
      .catch((e) => this.mapWeeklyConflict(e));

    const queue_ahead = await this.queueAhead(order.id);
    this.realtime.orderCreated(order);
    return { order, queue_ahead };
  }

  // ── 현금 주문 생성 (소켓 confirm에서 호출) ───────
  async createCashOrder(input: {
    userId: string;
    callName?: string;
    lines: ComputedLine[];
    total: number;
  }) {
    // 게스트면 호출명을 성경 인물로 배정 (현재 대기 중 현금주문과 겹치지 않게).
    let callName = input.callName ?? null;
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { is_guest: true },
    });
    if (user?.is_guest && !callName) {
      const inUse = await this.prisma.order.findMany({
        where: {
          pay_method: PayMethod.CASH,
          call_name: { not: null },
          created_at: { gte: new Date(Date.now() - 60 * 60 * 1000) },
        },
        select: { call_name: true },
      });
      callName = pickCallName(inUse.map((o) => o.call_name!).filter(Boolean));
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          user_id: input.userId,
          status: OrderStatus.APPROVED,
          pay_method: PayMethod.CASH,
          total_price: input.total,
          call_name: callName,
          processed_at: new Date(),
        },
      });
      await this.persistLines(tx, created.id, input.lines);
      return created;
    });

    this.realtime.orderCreated(order);
    await this.announce(order.id);
    return order;
  }

  // ── 상태 전이 ────────────────────────────────
  async cancelByUser(userId: string, orderId: string) {
    const order = await this.mustOrder(orderId);
    if (order.user_id !== userId) {
      throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    return this.transitionToRefundLike(order, OrderStatus.CANCELLED, null);
  }

  async cancelByKeeper(orderId: string, reason?: string) {
    const order = await this.mustOrder(orderId);
    return this.transitionToRefundLike(order, OrderStatus.CANCELLED, reason ?? null);
  }

  async approve(orderId: string, keeperId: string, reason?: string) {
    const order = await this.mustOrder(orderId);
    if (order.status !== OrderStatus.PENDING) {
      throw new AppException(ResponseCode.ORDER_STATE_INVALID, HttpStatus.CONFLICT);
    }
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.APPROVED,
        processed_by_id: keeperId,
        processed_at: new Date(),
        reason: reason ?? order.reason,
      },
    });
    this.realtime.orderUpdated(updated);
    await this.announce(orderId);
    await this.broadcastQueue();
    return updated;
  }

  async refund(orderId: string, keeperId: string, reason?: string) {
    const order = await this.mustOrder(orderId);
    if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.APPROVED) {
      throw new AppException(ResponseCode.ORDER_STATE_INVALID, HttpStatus.CONFLICT);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (order.pay_method === PayMethod.POINT && order.total_price > 0) {
        await this.ledger.recordMutation(tx, {
          userId: order.user_id,
          direction: PointDirection.CREDIT,
          amount: order.total_price,
          refType: PointHistoryRefType.ORDER,
          orderId: order.id,
          note: '환불',
        });
      }
      await tx.weeklyFreeDrinkUsage.deleteMany({ where: { order_id: order.id } });
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.REFUNDED,
          processed_by_id: keeperId,
          processed_at: new Date(),
          reason: reason ?? order.reason,
        },
      });
    });
    this.realtime.orderUpdated(updated);
    await this.broadcastQueue();
    return updated;
  }

  /** 환불 취소 REFUNDED→APPROVED (결정 R1): 재차감 + usage 재생성. */
  async undoRefund(orderId: string, keeperId: string) {
    const order = await this.mustOrder(orderId);
    if (order.status !== OrderStatus.REFUNDED) {
      throw new AppException(ResponseCode.ORDER_STATE_INVALID, HttpStatus.CONFLICT);
    }
    const usedWeekly = await this.prisma.orderItem.count({
      where: { order_id: order.id, pricing_source: PricingSource.WEEKLY_FREE },
    });

    const updated = await this.prisma
      .$transaction(async (tx) => {
        if (order.pay_method === PayMethod.POINT && order.total_price > 0) {
          await this.ledger.recordMutation(tx, {
            userId: order.user_id,
            direction: PointDirection.DEBIT,
            amount: order.total_price,
            refType: PointHistoryRefType.ORDER,
            orderId: order.id,
            note: '환불 취소 재차감',
          });
        }
        if (usedWeekly > 0) {
          await tx.weeklyFreeDrinkUsage.create({
            data: {
              user_id: order.user_id,
              week_start: weekStart(order.created_at),
              order_id: order.id,
            },
          });
        }
        return tx.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.APPROVED, processed_by_id: keeperId, processed_at: new Date() },
        });
      })
      .catch((e) => this.mapWeeklyConflict(e));
    this.realtime.orderUpdated(updated);
    return updated;
  }

  // ── 내부 헬퍼 ────────────────────────────────
  private async persistLines(tx: Prisma.TransactionClient, orderId: string, lines: ComputedLine[]) {
    for (const line of lines) {
      const oi = await tx.orderItem.create({
        data: {
          order_id: orderId,
          menu_id: line.menu_id,
          quantity: line.quantity,
          unit_price: line.unit_price,
          free_quantity: line.free_quantity,
          item_total: line.item_total,
          pricing_source: line.pricing_source,
        },
      });
      for (const opt of line.options) {
        await tx.orderItemOption.create({
          data: {
            order_item_id: oi.id,
            option_id: opt.option_id,
            quantity: opt.quantity,
            unit_price: opt.unit_price,
          },
        });
      }
    }
  }

  /** PENDING→CANCELLED 공통: 포인트 원복 + usage 삭제. */
  private async transitionToRefundLike(
    order: { id: string; status: OrderStatus; pay_method: PayMethod; total_price: number; user_id: string },
    to: OrderStatus,
    reason: string | null,
  ) {
    if (order.status !== OrderStatus.PENDING) {
      throw new AppException(ResponseCode.ORDER_STATE_INVALID, HttpStatus.CONFLICT);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (order.pay_method === PayMethod.POINT && order.total_price > 0) {
        await this.ledger.recordMutation(tx, {
          userId: order.user_id,
          direction: PointDirection.CREDIT,
          amount: order.total_price,
          refType: PointHistoryRefType.ORDER,
          orderId: order.id,
          note: '주문 취소 원복',
        });
      }
      await tx.weeklyFreeDrinkUsage.deleteMany({ where: { order_id: order.id } });
      return tx.order.update({ where: { id: order.id }, data: { status: to, reason } });
    });
    this.realtime.orderUpdated(updated);
    await this.broadcastQueue();
    return updated;
  }

  private async mustOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return order;
  }

  /** 남은 PENDING 포인트 주문들의 queue_ahead 재브로드캐스트. */
  private async broadcastQueue() {
    const pending = await this.prisma.order.findMany({
      where: { status: OrderStatus.PENDING, pay_method: PayMethod.POINT },
      orderBy: { created_at: 'asc' },
      select: { id: true },
    });
    pending.forEach((o, idx) => this.realtime.queueUpdated(o.id, idx));
  }

  /** 주문 안내 TTS 생성 + order:tts 방송. 실패해도 주문은 그대로. */
  private async announce(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true, items: { include: { menu: true } } },
    });
    if (!order) return;
    const input: TtsOrderInput = {
      call_name: order.call_name,
      nickname: order.user.nickname,
      name: order.user.name,
      position: order.user.position,
      is_group_account: order.user.is_group_account,
      items: order.items.map((it) => ({ menu_name: it.menu.name, quantity: it.quantity })),
    };
    const { text, audioBase64 } = await this.tts.generateOrderAudio(input);
    this.realtime.orderTts({
      order_id: orderId,
      text,
      audio_url: audioBase64 ? `data:audio/mp3;base64,${audioBase64}` : undefined,
    });
  }

  /** WeeklyFreeDrinkUsage 유니크 충돌(P2002) → FREE_DRINK_UNAVAILABLE로 변환. */
  private mapWeeklyConflict(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new AppException(ResponseCode.FREE_DRINK_UNAVAILABLE, HttpStatus.CONFLICT, '주간 무료 충돌');
    }
    throw e;
  }
}

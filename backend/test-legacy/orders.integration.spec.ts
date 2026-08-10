import { OrderStatus, PayMethod, PointDirection, PricingSource } from '@prisma/client';
import { OrdersService } from '../src/orders/orders.service';
import { PointLedgerService } from '../src/points/point-ledger.service';
import {
  makeConfig,
  makeMenu,
  makeRealtimeStub,
  makeTtsStub,
  makeUser,
  prisma,
  resetDb,
} from './helpers';

describe('OrdersService (DB 통합)', () => {
  let orders: OrdersService;
  let realtime: ReturnType<typeof makeRealtimeStub>;
  let tts: ReturnType<typeof makeTtsStub>;

  beforeAll(() => {
    realtime = makeRealtimeStub();
    tts = makeTtsStub();
    orders = new OrdersService(
      prisma,
      new PointLedgerService(),
      realtime as never,
      tts as never,
      makeConfig(),
    );
  });

  beforeEach(async () => {
    await resetDb();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('포인트 주문 happy: 잔액 차감 + 원장 DEBIT + PENDING', async () => {
    const user = await makeUser({ point: 10000 });
    const menu = await makeMenu(3000);

    const { order, queue_ahead } = await orders.createPointOrder(user.id, {
      items: [{ menu_id: menu.id, quantity: 2 }],
    });

    expect(order.total_price).toBe(6000);
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(queue_ahead).toBe(0);

    const after = await prisma.user.findUnique({ where: { id: user.id } });
    expect(after!.point).toBe(4000);

    const ledger = await prisma.pointHistory.findMany({ where: { user_id: user.id } });
    expect(ledger).toHaveLength(1);
    expect(ledger[0].direction).toBe(PointDirection.DEBIT);
    expect(ledger[0].amount).toBe(6000);
    expect(ledger[0].balance_after).toBe(4000);
    expect(ledger[0].order_id).toBe(order.id);
    expect(realtime.orderCreated).toHaveBeenCalledTimes(1);
  });

  it('잔액 부족: POINT_NOT_ENOUGH + 주문 미생성 + 잔액 불변', async () => {
    const user = await makeUser({ point: 1000 });
    const menu = await makeMenu(3000);

    await expect(
      orders.createPointOrder(user.id, { items: [{ menu_id: menu.id, quantity: 1 }] }),
    ).rejects.toMatchObject({ code: 'POINT_NOT_ENOUGH' });

    expect(await prisma.order.count()).toBe(0);
    const after = await prisma.user.findUnique({ where: { id: user.id } });
    expect(after!.point).toBe(1000);
  });

  it('주간무료: 1회 소진 후 같은 주 2회차는 유료', async () => {
    const user = await makeUser({ point: 10000, is_staff: true });
    const menu = await makeMenu(3000);

    const first = await orders.createPointOrder(user.id, {
      items: [{ menu_id: menu.id, quantity: 1, apply_weekly_free: true }],
    });
    expect(first.order.total_price).toBe(0);
    const items = await prisma.orderItem.findMany({ where: { order_id: first.order.id } });
    expect(items[0].pricing_source).toBe(PricingSource.WEEKLY_FREE);
    expect(await prisma.weeklyFreeDrinkUsage.count({ where: { user_id: user.id } })).toBe(1);
    // 잔액 그대로(무료라 차감 없음)
    expect((await prisma.user.findUnique({ where: { id: user.id } }))!.point).toBe(10000);

    const second = await orders.createPointOrder(user.id, {
      items: [{ menu_id: menu.id, quantity: 1, apply_weekly_free: true }],
    });
    expect(second.order.total_price).toBe(3000); // 이번 주 이미 소진 → 유료
  });

  it('환불: 포인트 원복 + usage 삭제 + REFUNDED', async () => {
    const user = await makeUser({ point: 10000, is_staff: true });
    const menu = await makeMenu(3000);
    const { order } = await orders.createPointOrder(user.id, {
      items: [{ menu_id: menu.id, quantity: 1 }],
    });
    const keeper = await makeUser({ point: 0 });

    const refunded = await orders.refund(order.id, keeper.id);
    expect(refunded.status).toBe(OrderStatus.REFUNDED);
    expect((await prisma.user.findUnique({ where: { id: user.id } }))!.point).toBe(10000);

    const ledger = await prisma.pointHistory.findMany({
      where: { user_id: user.id },
      orderBy: { created_at: 'asc' },
    });
    expect(ledger.map((l) => l.direction)).toEqual([PointDirection.DEBIT, PointDirection.CREDIT]);
  });

  it('환불 취소(R1): REFUNDED→APPROVED + 재차감', async () => {
    const user = await makeUser({ point: 10000 });
    const menu = await makeMenu(3000);
    const keeper = await makeUser({ point: 0 });
    const { order } = await orders.createPointOrder(user.id, {
      items: [{ menu_id: menu.id, quantity: 1 }],
    });
    await orders.refund(order.id, keeper.id); // 잔액 10000 복구

    const undone = await orders.undoRefund(order.id, keeper.id);
    expect(undone.status).toBe(OrderStatus.APPROVED);
    expect((await prisma.user.findUnique({ where: { id: user.id } }))!.point).toBe(7000); // 재차감
  });

  it('잘못된 전이: 이미 APPROVED를 승인 → ORDER_STATE_INVALID', async () => {
    const user = await makeUser({ point: 10000 });
    const menu = await makeMenu(3000);
    const keeper = await makeUser({ point: 0 });
    const { order } = await orders.createPointOrder(user.id, {
      items: [{ menu_id: menu.id, quantity: 1 }],
    });
    await orders.approve(order.id, keeper.id);
    await expect(orders.approve(order.id, keeper.id)).rejects.toMatchObject({
      code: 'ORDER_STATE_INVALID',
    });
  });

  it('동시성: 잔액 5000, 3000짜리 2건 병렬 → 1건만 성공, 오버셀 없음', async () => {
    const user = await makeUser({ point: 5000 });
    const menu = await makeMenu(3000);

    const results = await Promise.allSettled([
      orders.createPointOrder(user.id, { items: [{ menu_id: menu.id, quantity: 1 }] }),
      orders.createPointOrder(user.id, { items: [{ menu_id: menu.id, quantity: 1 }] }),
    ]);
    const ok = results.filter((r) => r.status === 'fulfilled');
    const fail = results.filter((r) => r.status === 'rejected');
    expect(ok).toHaveLength(1);
    expect(fail).toHaveLength(1);

    const after = await prisma.user.findUnique({ where: { id: user.id } });
    expect(after!.point).toBe(2000); // 정확히 한 번만 차감
    expect(await prisma.order.count()).toBe(1);
  });

  it('현금 주문: cash confirm 경로 → APPROVED CASH + TTS', async () => {
    const guest = await makeUser({ point: 0, is_guest: true });
    const menu = await makeMenu(4000);
    const computed = await orders.computeOrder(guest.id, [{ menu_id: menu.id, quantity: 1 }]);

    const order = await orders.createCashOrder({
      userId: guest.id,
      lines: computed.lines,
      total: computed.total,
    });

    expect(order.pay_method).toBe(PayMethod.CASH);
    expect(order.status).toBe(OrderStatus.APPROVED);
    expect(order.call_name).toBeTruthy(); // 게스트 성경 인물 배정
    expect(tts.generateOrderAudio).toHaveBeenCalledTimes(1);
    expect(realtime.orderTts).toHaveBeenCalledTimes(1);
  });
});

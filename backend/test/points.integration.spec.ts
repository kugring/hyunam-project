import { PointChargeStatus, PointDirection } from '@prisma/client';
import { PointsService } from '../src/points/points.service';
import { PointLedgerService } from '../src/points/point-ledger.service';
import { makeConfig, makeRealtimeStub, makeUser, prisma, resetDb } from './helpers';

describe('PointsService (DB 통합)', () => {
  let points: PointsService;
  let realtime: ReturnType<typeof makeRealtimeStub>;

  beforeAll(() => {
    realtime = makeRealtimeStub();
    points = new PointsService(prisma, new PointLedgerService(), realtime as never, makeConfig());
  });

  beforeEach(async () => {
    await resetDb();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('충전 요청: PENDING 1건 제한(CHARGE_PENDING_EXISTS)', async () => {
    const user = await makeUser({ point: 0 });
    await points.requestCharge(user.id, 5000);
    await expect(points.requestCharge(user.id, 3000)).rejects.toMatchObject({
      code: 'CHARGE_PENDING_EXISTS',
    });
  });

  it('충전 금액 검증: 단위/최소/최대', async () => {
    const user = await makeUser({ point: 0 });
    await expect(points.requestCharge(user.id, 1050)).rejects.toMatchObject({ code: 'VALIDATION' }); // 100원 단위 아님
    await expect(points.requestCharge(user.id, 500)).rejects.toMatchObject({ code: 'VALIDATION' }); // 최소 미만
    await expect(points.requestCharge(user.id, 2000000)).rejects.toMatchObject({ code: 'VALIDATION' }); // 최대 초과
  });

  it('승인: 잔액 증가 + 원장 CREDIT(point_charge_id 연결)', async () => {
    const user = await makeUser({ point: 1000 });
    const keeper = await makeUser({ point: 0 });
    const charge = await points.requestCharge(user.id, 5000);

    await points.approveCharge(keeper.id, charge.id);

    expect((await prisma.user.findUnique({ where: { id: user.id } }))!.point).toBe(6000);
    const ledger = await prisma.pointHistory.findFirst({ where: { user_id: user.id } });
    expect(ledger!.direction).toBe(PointDirection.CREDIT);
    expect(ledger!.amount).toBe(5000);
    expect(ledger!.point_charge_id).toBe(charge.id);

    const updated = await prisma.pointCharge.findUnique({ where: { id: charge.id } });
    expect(updated!.status).toBe(PointChargeStatus.APPROVED);
  });

  it('직접 충전: PointCharge(APPROVED) + CREDIT 원장(결정 7A)', async () => {
    const user = await makeUser({ point: 0 });
    const keeper = await makeUser({ point: 0 });

    await points.directCharge(keeper.id, user.id, 10000);

    expect((await prisma.user.findUnique({ where: { id: user.id } }))!.point).toBe(10000);
    const charge = await prisma.pointCharge.findFirst({ where: { user_id: user.id } });
    expect(charge!.status).toBe(PointChargeStatus.APPROVED);
    expect(charge!.keeper_id).toBe(keeper.id);
    const ledger = await prisma.pointHistory.findFirst({ where: { user_id: user.id } });
    expect(ledger!.point_charge_id).toBe(charge!.id);
  });

  it('주간무료 가용성: is_staff만 true', async () => {
    const staff = await makeUser({ point: 0, is_staff: true });
    const normal = await makeUser({ point: 0, is_staff: false });
    expect(await points.weeklyFreeAvailability(staff.id)).toEqual({ available: true });
    expect(await points.weeklyFreeAvailability(normal.id)).toEqual({ available: false });
  });
});

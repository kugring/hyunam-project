import { PointChargeStatus } from '@prisma/client';
import { ChargeTimeoutService } from '../src/points/charge-timeout.service';
import { makeConfig, makeRealtimeStub, makeUser, prisma, resetDb } from './helpers';

describe('ChargeTimeoutService.sweep (DB 통합)', () => {
  let svc: ChargeTimeoutService;
  let realtime: ReturnType<typeof makeRealtimeStub>;

  beforeAll(() => {
    realtime = makeRealtimeStub();
    svc = new ChargeTimeoutService(prisma, realtime as never, makeConfig());
  });
  beforeEach(async () => {
    await resetDb();
    jest.clearAllMocks();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('타임아웃 초과 PENDING → DECLINED + resolved 방송', async () => {
    const user = await makeUser();
    // 2분 전에 생성된 PENDING (기본 타임아웃 1분 초과)
    const old = await prisma.pointCharge.create({
      data: {
        user_id: user.id,
        amount: 5000,
        status: PointChargeStatus.PENDING,
        created_at: new Date(Date.now() - 2 * 60 * 1000),
      },
    });
    // 방금 생성된 PENDING (유지되어야 함)
    const fresh = await prisma.pointCharge.create({
      data: { user_id: user.id, amount: 3000, status: PointChargeStatus.PENDING },
    });

    await svc.sweep();

    expect((await prisma.pointCharge.findUnique({ where: { id: old.id } }))!.status).toBe(
      PointChargeStatus.DECLINED,
    );
    expect((await prisma.pointCharge.findUnique({ where: { id: fresh.id } }))!.status).toBe(
      PointChargeStatus.PENDING,
    );
    expect(realtime.pointChargeResolved).toHaveBeenCalledTimes(1);
  });
});

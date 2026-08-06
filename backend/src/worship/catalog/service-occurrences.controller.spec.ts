import type { AuthPrincipal } from '@/identity/auth';

import type { ServiceOccurrenceQueryService } from './service-occurrence-query.service';
import type { ServiceOccurrenceService } from './service-occurrence.service';
import { ServiceOccurrencesController } from './service-occurrences.controller';

describe('ServiceOccurrencesController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<ServiceOccurrenceQueryService>;
    lifecycle?: Partial<ServiceOccurrenceService>;
  } = {}) {
    return new ServiceOccurrencesController(
      {
        listOccurrences: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getOccurrence: jest.fn().mockResolvedValue({
          id: '7',
          title: '주일',
          service_type: null,
          starts_at: '2026-08-06T10:00:00.000Z',
          location: null,
        }),
        ...overrides.query,
      } as ServiceOccurrenceQueryService,
      {
        create: jest.fn().mockResolvedValue({ id: 7n }),
        update: jest.fn().mockResolvedValue({ id: 7n }),
        archive: jest.fn().mockResolvedValue({ id: 7n }),
        restore: jest.fn().mockResolvedValue({ id: 7n }),
        ...overrides.lifecycle,
      } as ServiceOccurrenceService,
    );
  }

  it('create는 starts_at을 Date로 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({ id: 7n });
    await controller({ lifecycle: { create } }).create(principal, {
      title: '주일',
      starts_at: '2026-08-06T10:00:00.000Z',
    });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      title: '주일',
      startsAt: new Date('2026-08-06T10:00:00.000Z'),
      serviceType: undefined,
      location: undefined,
    });
  });

  it('restore는 id를 넘긴다', async () => {
    const restore = jest.fn().mockResolvedValue({ id: 7n });
    await controller({ lifecycle: { restore } }).restore(principal, { id: '7' });
    expect(restore).toHaveBeenCalledWith({
      actorUserId: 11n,
      serviceOccurrenceId: 7n,
    });
  });
});

import { PracticeAnnotationType } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import { PracticeAnnotationsController } from './practice-annotations.controller';
import type { PracticeAnnotationService } from './practice-annotation.service';
import type { PracticeQueryService } from './practice-query.service';

describe('PracticeAnnotationsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    annotations?: Partial<PracticeAnnotationService>;
    query?: Partial<PracticeQueryService>;
  } = {}) {
    return new PracticeAnnotationsController(
      {
        update: jest.fn().mockResolvedValue({ id: 2n }),
        remove: jest.fn().mockResolvedValue({ id: 2n }),
        ...overrides.annotations,
      } as PracticeAnnotationService,
      {
        getAnnotation: jest.fn().mockResolvedValue({ id: '2' }),
        ...overrides.query,
      } as PracticeQueryService,
    );
  }

  it('NOTE shape를 lifecycle에 넘긴다', async () => {
    const update = jest.fn().mockResolvedValue({ id: 2n });
    await controller({ annotations: { update } }).patch(principal, { id: '2' }, {
      annotation_type: PracticeAnnotationType.NOTE,
      x: 1.5,
      y: 2.5,
      text: '메모',
    });
    expect(update).toHaveBeenCalledWith({
      actorUserId: 11n,
      annotationId: 2n,
      pageNumber: undefined,
      color: undefined,
      shape: {
        annotationType: PracticeAnnotationType.NOTE,
        x: 1.5,
        y: 2.5,
        text: '메모',
      },
    });
  });

  it('삭제는 deleted를 반환한다', async () => {
    await expect(controller().remove(principal, { id: '2' })).resolves.toEqual({
      deleted: true,
    });
  });
});

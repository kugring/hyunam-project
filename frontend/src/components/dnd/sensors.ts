import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

/**
 * 터치 스크롤과 드래그를 분리한다.
 * distance 8px — 탭/스크롤은 통과시키고, 의도적 끌기만 활성화한다.
 * KeyboardSensor는 Space/Enter 집기·화살표 이동·Esc 취소를 제공한다.
 */
export function useDndSensors() {
  return useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
}

export type { UniqueIdentifier };

import { useEffect, useRef, useState } from 'react';
import { duration, prefersReducedMotion, type DurationToken } from '@/styles/tokens/motion';

/**
 * 리스트 항목 exit를 위해 제거된 행을 잠깐 유지한다.
 * framer-motion 없이 CSS keyframe + timeout으로 AnimatePresence 역할을 한다.
 */
export type PresenceEntry<T extends { id: string }> = {
  item: T;
  exiting: boolean;
  entering: boolean;
};

export function usePresenceList<T extends { id: string }>(
  items: T[],
  exitToken: DurationToken = 'base',
): PresenceEntry<T>[] {
  const exitMs = prefersReducedMotion() ? 1 : duration[exitToken];
  const enterMs = prefersReducedMotion() ? 1 : duration.slow;
  const cacheRef = useRef(new Map<string, T>());
  const prevIdsRef = useRef<Set<string> | null>(null);
  const [exiting, setExiting] = useState<T[]>([]);
  const [enteringIds, setEnteringIds] = useState<Set<string>>(() => new Set());

  for (const item of items) {
    cacheRef.current.set(item.id, item);
  }

  useEffect(() => {
    const nextIds = new Set(items.map((i) => i.id));
    const prevIds = prevIdsRef.current;

    if (prevIds === null) {
      prevIdsRef.current = nextIds;
      return;
    }

    const removedIds = [...prevIds].filter((id) => !nextIds.has(id));
    const addedIds = [...nextIds].filter((id) => !prevIds.has(id));
    prevIdsRef.current = nextIds;

    const timers: number[] = [];

    if (removedIds.length > 0) {
      const removedItems = removedIds
        .map((id) => cacheRef.current.get(id))
        .filter((x): x is T => x != null);
      if (removedItems.length > 0) {
        setExiting((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...removedItems.filter((r) => !ids.has(r.id))];
        });
        for (const id of removedIds) {
          timers.push(
            window.setTimeout(() => {
              setExiting((prev) => prev.filter((e) => e.id !== id));
              cacheRef.current.delete(id);
            }, exitMs),
          );
        }
      }
    }

    if (addedIds.length > 0) {
      setEnteringIds((prev) => {
        const next = new Set(prev);
        for (const id of addedIds) next.add(id);
        return next;
      });
      timers.push(
        window.setTimeout(() => {
          setEnteringIds((prev) => {
            const next = new Set(prev);
            for (const id of addedIds) next.delete(id);
            return next;
          });
        }, enterMs),
      );
    }

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [items, exitMs, enterMs]);

  const activeIds = new Set(items.map((i) => i.id));
  return [
    ...items.map((item) => ({
      item,
      exiting: false,
      entering: enteringIds.has(item.id),
    })),
    ...exiting
      .filter((e) => !activeIds.has(e.id))
      .map((item) => ({ item, exiting: true as const, entering: false as const })),
  ];
}

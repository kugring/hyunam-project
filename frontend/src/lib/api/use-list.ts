import { useCallback, useEffect, useState } from 'react';
import type { PageStatusKind } from '@/components/feedback/page-status';
import { ApiClientError } from '@/lib/api/envelope';

type Internal<T> =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; forbidden: boolean }
  | { kind: 'ready'; items: T[] };

/**
 * 목록 한 번 불러오기.
 *
 * 화면마다 `useEffect` + `AbortController` + 3상태 union을 다시 쓰던 걸 한 군데로 모은다.
 * 돌려주는 `status`는 `PageStatus`가 그대로 받는 이름이라 화면에서 다시 매핑하지 않는다.
 *
 * **403은 오류가 아니라 답이다.** 관리 화면은 권한 레벨로 막히는 게 정상 경로라
 * "요청을 처리하지 못했습니다"로 보여주면 사용자가 재시도를 반복한다. 그래서 여기서
 * `forbidden`으로 갈라 준다.
 *
 * ponytail: 캐시·요청 중복 제거는 없다. CLAUDE.md가 서버 상태로 TanStack Query를
 * 지목해 뒀으니 그걸 넣는 스텝에서 이 훅을 갈아끼운다 — 화면은 `status`/`items`만
 * 보므로 교체 지점이 여기 하나다.
 */
export function useList<T>(
  load: (signal: AbortSignal) => Promise<T[]>,
  deps: unknown[],
): {
  status: PageStatusKind;
  items: T[];
  error: string | null;
  reload: () => void;
} {
  const [state, setState] = useState<Internal<T>>({ kind: 'loading' });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: 'loading' });

    load(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setState({ kind: 'ready', items });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
          forbidden: error instanceof ApiClientError && error.status === 403,
        });
      });

    return () => controller.abort();
    // load는 화면마다 새 클로저라 deps에 넣으면 매 렌더 다시 부른다.
    // 언제 다시 부를지는 호출부가 deps로 정한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const items = state.kind === 'ready' ? state.items : [];

  return {
    status:
      state.kind === 'loading'
        ? 'loading'
        : state.kind === 'error'
          ? state.forbidden
            ? 'forbidden'
            : 'error'
          : items.length === 0
            ? 'empty'
            : 'ready',
    items,
    error: state.kind === 'error' ? state.message : null,
    reload: useCallback(() => setNonce((n) => n + 1), []),
  };
}

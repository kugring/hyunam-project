import { useEffect, useState } from 'react';
import { getApiConfig, getAuthMe, listNotices, listOrders } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Section } from '@/pages/section';

/**
 * `/dev` API 경계 검수.
 * live=false일 때 fixture만 읽고, 네트워크를 타지 않는지 확인한다.
 */

type LoadState =
  | { status: 'idle' | 'loading' }
  | { status: 'ok'; summary: string }
  | { status: 'error'; message: string };

export function ApiBoundaryPage() {
  const config = getApiConfig();
  const [notices, setNotices] = useState<LoadState>({ status: 'idle' });
  const [me, setMe] = useState<LoadState>({ status: 'idle' });
  const [orders, setOrders] = useState<LoadState>({ status: 'idle' });

  async function loadAll() {
    setNotices({ status: 'loading' });
    setMe({ status: 'loading' });
    setOrders({ status: 'loading' });

    try {
      const res = await listNotices();
      setNotices({
        status: 'ok',
        summary: `${res.data.items.length}건 · request_id=${res.meta.request_id}`,
      });
    } catch (e) {
      setNotices({ status: 'error', message: e instanceof Error ? e.message : '실패' });
    }

    try {
      const res = await getAuthMe();
      setMe({
        status: 'ok',
        summary: `${res.data.name} (#${res.data.id}) · ${res.data.position_name}`,
      });
    } catch (e) {
      setMe({ status: 'error', message: e instanceof Error ? e.message : '실패' });
    }

    try {
      const res = await listOrders();
      setOrders({
        status: 'ok',
        summary: `${res.data.items.length}건 · 첫 금액 ${res.data.items[0]?.total_amount ?? '-'}(string)`,
      });
    } catch (e) {
      setOrders({ status: 'error', message: e instanceof Error ? e.message : '실패' });
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  return (
    <div className="flex flex-col gap-10">
      <Section
        title="API 모드"
        note="VITE_API_LIVE 기본 false. true일 때만 fetch. JWT/PIN은 P7."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={config.live ? 'warning' : 'success'}>
            {config.live ? 'LIVE' : 'FIXTURE'}
          </Badge>
          <span className="text-base text-muted-foreground">
            baseUrl: {config.baseUrl || '(없음)'}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadAll()}>
            다시 읽기
          </Button>
        </div>
      </Section>

      <Section title="샘플 리소스">
        <ul className="flex flex-col gap-3 text-base">
          <li>
            <span className="font-medium">listNotices</span>
            {' — '}
            <StateText state={notices} />
          </li>
          <li>
            <span className="font-medium">getAuthMe</span>
            {' — '}
            <StateText state={me} />
          </li>
          <li>
            <span className="font-medium">listOrders</span>
            {' — '}
            <StateText state={orders} />
          </li>
        </ul>
      </Section>
    </div>
  );
}

function StateText({ state }: { state: LoadState }) {
  if (state.status === 'ok') {
    return <span>{state.summary}</span>;
  }
  if (state.status === 'error') {
    return <span className="text-destructive-text">{state.message}</span>;
  }
  return <span className="text-muted-foreground">불러오는 중…</span>;
}

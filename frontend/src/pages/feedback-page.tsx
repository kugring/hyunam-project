import { useState } from 'react';
import { PageStatus, type PageStatusKind } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ForbiddenState } from '@/components/ui/forbidden-state';
import { Skeleton, SkeletonStack } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { Section } from '@/pages/section';

const STATUSES: { id: PageStatusKind; label: string }[] = [
  { id: 'loading', label: '로딩' },
  { id: 'empty', label: '빈 상태' },
  { id: 'error', label: '오류' },
  { id: 'forbidden', label: '권한 없음' },
  { id: 'ready', label: '준비됨' },
];

/** `/dev` 검수용 — 피드백 패턴 갤러리. */
export function FeedbackPage() {
  const [status, setStatus] = useState<PageStatusKind>('ready');

  return (
    <div className="flex flex-col gap-10 font-sans">
      <Section title="Skeleton">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-20 w-full max-w-xl" />
          </div>
          <SkeletonStack rows={2} />
        </div>
      </Section>

      <Section title="Empty / Error / Forbidden">
        <div className="grid gap-4 lg:grid-cols-3">
          <EmptyState
            title="검색 결과가 없습니다"
            description="다른 키워드로 다시 검색해 보세요."
            action={
              <Button type="button" variant="outline" size="md">
                필터 초기화
              </Button>
            }
          />
          <ErrorState
            title="네트워크 오류"
            description="연결을 확인한 뒤 다시 시도해 주세요."
            action={
              <Button type="button" variant="destructive" size="md">
                다시 시도
              </Button>
            }
          />
          <ForbiddenState
            action={
              <Button type="button" variant="secondary" size="md">
                홈으로
              </Button>
            }
          />
        </div>
      </Section>

      <Section title="PageStatus 슬롯">
        <div className="mb-4 flex flex-wrap gap-2">
          {STATUSES.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="md"
              variant={status === item.id ? 'primary' : 'outline'}
              onClick={() => setStatus(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <PageStatus
          status={status}
          emptyDescription="등록된 공지가 없습니다."
          errorAction={
            <Button type="button" variant="destructive" size="md" onClick={() => setStatus('ready')}>
              재시도
            </Button>
          }
          forbiddenAction={
            <Button type="button" variant="secondary" size="md" onClick={() => setStatus('ready')}>
              닫기
            </Button>
          }
        >
          <p className="text-base text-foreground">준비된 콘텐츠가 여기에 렌더됩니다.</p>
        </PageStatus>
      </Section>

      <Section title="Sonner">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="md" onClick={() => toast.success('저장했습니다.')}>
            성공 토스트
          </Button>
          <Button
            type="button"
            size="md"
            variant="destructive"
            onClick={() => toast.error('저장에 실패했습니다.')}
          >
            오류 토스트
          </Button>
          <Button
            type="button"
            size="md"
            variant="outline"
            onClick={() => toast('알림을 확인하세요.')}
          >
            기본 토스트
          </Button>
        </div>
      </Section>
    </div>
  );
}

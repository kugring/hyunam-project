import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

export function AuthCallbackPage() {
  useLayoutTheme('church');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const provider = params.get('provider') ?? 'oauth';
  const [done, setDone] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 900);
    return () => window.clearTimeout(id);
  }, []);

  if (!done) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 font-sans">
        <h1 className="text-2xl font-semibold">로그인 처리 중</h1>
        <p className="text-muted-foreground">{provider} 공급자 콜백 (fixture)</p>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 font-sans">
      <h1 className="text-2xl font-semibold">로그인 완료(검수)</h1>
      <p className="text-muted-foreground">
        세션 발급·User provisioning은 P7에서 연결합니다. 지금은 내 프로필로 이동할 수 있습니다.
      </p>
      <div className="flex flex-col gap-2">
        <Button size="lg" onClick={() => navigate('/me')}>
          내 프로필
        </Button>
        <Button size="md" variant="outline" asChild>
          <Link to="/church">교회 홈</Link>
        </Button>
      </div>
    </div>
  );
}

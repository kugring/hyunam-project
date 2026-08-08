import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { getApiConfig } from '@/lib/api/config';
import { setTokens } from '@/lib/auth/token-store';

type Phase = { kind: 'working' } | { kind: 'done' } | { kind: 'failed'; message: string };

/**
 * OAuth 콜백.
 *
 * 서버가 `OAUTH_SUCCESS_REDIRECT`로 302하면서 토큰을 **쿼리 스트링에** 얹어 보낸다.
 * 여기서 꺼내 보관하고 **즉시 주소창에서 지운다** — 그대로 두면 히스토리와 리퍼러에
 * 토큰이 남아 뒤로 가기만 해도 다시 노출된다.
 */
export function AuthCallbackPage() {
  useLayoutTheme('church');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const provider = params.get('provider') ?? 'oauth';
  const [phase, setPhase] = useState<Phase>({ kind: 'working' });

  useEffect(() => {
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const expiresIn = Number(params.get('expires_in') ?? '0');

    // 주소창 정리는 토큰이 있든 없든(오류 파라미터도) 먼저 한다.
    window.history.replaceState(null, '', window.location.pathname);

    if (accessToken === null || refreshToken === null) {
      const config = getApiConfig();
      setPhase(
        config.live
          ? { kind: 'failed', message: '토큰이 오지 않았습니다. 다시 로그인해 주세요.' }
          : // fixture 모드에서는 콜백에 올 토큰이 없다. 화면 흐름만 확인한다.
            { kind: 'done' },
      );
      return;
    }

    setTokens({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 600,
    });
    setPhase({ kind: 'done' });
    navigate('/me', { replace: true });
  }, [params, navigate]);

  if (phase.kind === 'working') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 font-sans">
        <h1 className="text-2xl font-semibold">로그인 처리 중</h1>
        <p className="text-muted-foreground">{provider} 공급자 콜백</p>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }

  if (phase.kind === 'failed') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 font-sans">
        <h1 className="text-2xl font-semibold">로그인하지 못했습니다</h1>
        <p className="text-muted-foreground">{phase.message}</p>
        <Button size="lg" asChild>
          <Link to="/login">다시 로그인</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 font-sans">
      <h1 className="text-2xl font-semibold">로그인 완료</h1>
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

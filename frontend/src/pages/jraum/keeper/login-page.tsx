import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/**
 * 카페지기 로그인 진입.
 * 실 OAuth는 P7. 지금은 대시보드로 이어지는 검수 경로만 둔다.
 */
export function KeeperLoginPage() {
  return (
    <div className="mx-auto flex min-h-[50dvh] max-w-md flex-col justify-center gap-6">
      <div>
        <h1 className="text-2xl font-semibold">카페지기 로그인</h1>
        <p className="mt-2 text-muted-foreground">
          OAuth(JWT) 후 CafeAccount.is_keeper로 판정합니다. 실 인증은 P7에서 연결합니다.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Button size="lg" asChild>
          <Link to="/login">교회 계정으로 로그인</Link>
        </Button>
        <Button size="md" variant="outline" asChild>
          <Link to="/jraum/keeper">검수용으로 대시보드 열기</Link>
        </Button>
      </div>
    </div>
  );
}

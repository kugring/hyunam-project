import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

const PROVIDERS = [
  { id: 'kakao', label: '카카오로 계속' },
  { id: 'naver', label: '네이버로 계속' },
  { id: 'google', label: '구글로 계속' },
] as const;

export function LoginPage() {
  useLayoutTheme('church');

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 p-6 font-sans">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">현암교회</p>
        <h1 className="mt-2 text-3xl font-semibold">로그인</h1>
        <p className="mt-2 text-muted-foreground">
          카카오·네이버·구글 중 하나로 로그인합니다. 최초 로그인은 성도 계정을 만듭니다.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {PROVIDERS.map((p) => (
          <Button key={p.id} size="lg" variant="outline" asChild>
            <Link to={`/auth/callback?provider=${p.id}`}>{p.label}</Link>
          </Button>
        ))}
      </div>
      <p className="text-center text-sm text-muted-foreground">
        실 OAuth는 P7. 지금은 callback 검수 화면으로 이동합니다.
      </p>
      <Button variant="ghost" size="sm" asChild>
        <Link to="/church">교회로</Link>
      </Button>
    </div>
  );
}

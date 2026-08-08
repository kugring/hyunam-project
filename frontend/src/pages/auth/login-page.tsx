import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { getApiConfig } from '@/lib/api/config';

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
        {PROVIDERS.map((provider) => (
          <ProviderButton key={provider.id} id={provider.id} label={provider.label} />
        ))}
      </div>
      <Button variant="ghost" size="sm" asChild>
        <Link to="/church">교회로</Link>
      </Button>
    </div>
  );
}

/**
 * 공급자로 보낸다.
 *
 * `GET /auth/{provider}/start`는 **서버가 302로 공급자에 넘기는** 라우트라 fetch가 아니라
 * 주소창을 옮겨야 한다. React Router `<Link>`로는 앱 내부 경로가 되어 버린다.
 *
 * fixture 모드에는 갈 서버가 없어 콜백 화면으로 바로 보낸다.
 */
function ProviderButton({ id, label }: { id: string; label: string }) {
  const config = getApiConfig();

  if (!config.live || config.baseUrl === '') {
    return (
      <Button size="lg" variant="outline" asChild>
        <Link to={`/auth/callback?provider=${id}`}>{label}</Link>
      </Button>
    );
  }

  return (
    <Button
      size="lg"
      variant="outline"
      onClick={() => {
        window.location.href = `${config.baseUrl}/auth/${id}/start`;
      }}
    >
      {label}
    </Button>
  );
}

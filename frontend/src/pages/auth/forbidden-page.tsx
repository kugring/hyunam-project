import { Link } from 'react-router-dom';
import { ForbiddenState } from '@/components/ui/forbidden-state';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

export function ForbiddenPage() {
  useLayoutTheme('church');

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center p-6 font-sans">
      <ForbiddenState
        title="접근 권한이 없습니다"
        description="필요 직책·팀 소속·위임 범위를 확인해 주세요. 관리자에게 권한 부여를 요청할 수 있습니다."
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="md" asChild>
              <Link to="/me">내 프로필</Link>
            </Button>
            <Button size="md" variant="outline" asChild>
              <Link to="/church">교회 홈</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}

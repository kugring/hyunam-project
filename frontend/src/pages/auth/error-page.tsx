import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/ui/error-state';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

export function ErrorPage() {
  useLayoutTheme('church');

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center p-6 font-sans">
      <ErrorState
        title="오류가 발생했습니다"
        description="잠시 후 다시 시도해 주세요. 문제가 계속되면 관리자에게 알려 주세요."
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="md" onClick={() => window.location.reload()}>
              다시 시도
            </Button>
            <Button size="md" variant="outline" asChild>
              <Link to="/church">홈으로</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}

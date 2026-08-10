import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

export function NotFoundPage() {
  useLayoutTheme('church');

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
      <p className="text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold">페이지를 찾을 수 없습니다</h1>
      <p className="max-w-md text-muted-foreground">주소를 확인하거나 홈으로 이동해 주세요.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild variant="primary" size="md">
          <Link to="/church">교회 홈</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/worship">Worship</Link>
        </Button>
      </div>
    </div>
  );
}

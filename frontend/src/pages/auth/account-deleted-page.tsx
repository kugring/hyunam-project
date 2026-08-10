import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

export function AccountDeletedPage() {
  useLayoutTheme('church');

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center p-6 font-sans">
      <EmptyState
        title="계정이 보관되어 있습니다"
        description="삭제된 사용자는 서비스를 이용할 수 없습니다. 복원이 필요하면 관리자에게 요청해 주세요. 개인 CafeAccount도 함께 보관됩니다."
        action={
          <Button size="md" variant="outline" asChild>
            <Link to="/login">로그인 화면</Link>
          </Button>
        }
      />
    </div>
  );
}

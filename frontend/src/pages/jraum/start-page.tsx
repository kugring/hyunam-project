import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useKioskSession } from '@/jraum/kiosk-session';

export function JraumStartPage() {
  const navigate = useNavigate();
  const { reset } = useKioskSession();

  return (
    <div className="flex min-h-[calc(100dvh-5rem)] flex-col items-center justify-center gap-8 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">현암교회 · 제이라움</p>
        <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">주문하기</h1>
        <p className="max-w-md text-lg text-muted-foreground">화면을 터치하면 결제를 시작합니다</p>
      </div>
      <Button
        size="lg"
        className="min-w-64"
        onClick={() => {
          reset();
          navigate('/jraum/payment');
        }}
      >
        터치하여 시작
      </Button>
    </div>
  );
}

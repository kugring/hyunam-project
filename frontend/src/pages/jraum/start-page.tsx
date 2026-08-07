import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useKioskSession } from '@/features/jraum/kiosk-session';
import { cn } from '@/lib/utils';

export function JraumStartPage() {
  const navigate = useNavigate();
  const { reset } = useKioskSession();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setReady(true);
      return;
    }
    const id = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  function start() {
    reset();
    navigate('/jraum/payment');
  }

  return (
    <button
      type="button"
      onClick={start}
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden text-left"
      aria-label="화면을 터치하여 시작하세요"
    >
      <img alt=""
        src="/menu/americano-hot.png"
        className={cn(
          'absolute inset-0 h-full w-full scale-110 object-cover transition-[opacity,transform] duration-[var(--duration-slow)] ease-[var(--ease-out)]',
          ready ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0',
        )}
      />
      <div className="absolute inset-0 bg-background/55" aria-hidden="true" />
      <div
        className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-background/10"
        aria-hidden="true"
      />

      <div
        className={cn(
          'relative z-10 flex max-w-xl flex-col items-center gap-5 rounded-3xl bg-background/75 px-10 py-12 text-center shadow-xs backdrop-blur-sm transition-[opacity,transform] duration-[var(--duration-slow)] ease-[var(--ease-out)] lg:px-14 lg:py-14',
          ready ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
        )}
      >
        <p className="text-lg font-medium tracking-wide text-area-jraum lg:text-xl">현암교회 · 제이라움</p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground lg:text-5xl">주문하기</h1>
        <span className="h-1.5 w-24 rounded-full bg-cta" aria-hidden />
        <p className="text-xl text-foreground lg:text-2xl">화면을 터치하여 시작하세요</p>
      </div>
    </button>
  );
}

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { TokensPage } from '@/pages/tokens-page';
import { ComponentsPage } from '@/pages/components-page';
import { FeedbackPage } from '@/pages/feedback-page';
import { ApiBoundaryPage } from '@/pages/api-boundary-page';
import { FormsPage } from '@/pages/forms-page';
import { KioskPage } from '@/pages/kiosk-page';
import { OrderScreenPage } from '@/pages/order-screen-page';
import { CafePage } from '@/pages/cafe-page';

/**
 * 디자인 시스템 검수 갤러리 (`/dev`).
 *
 * 제품 화면이 아니다. 토큰과 공통 컴포넌트를 네 조합(Jraum/Church × Light/Dark)에서
 * 눈으로 확인하기 위한 하네스다.
 */

type Theme = 'jraum' | 'church';
type Mode = 'light' | 'dark';
type Tab = 'tokens' | 'components' | 'feedback' | 'forms' | 'api' | 'kiosk' | 'order' | 'cafe';

const TABS: { id: Tab; label: string }[] = [
  { id: 'tokens', label: '토큰' },
  { id: 'components', label: '공통 컴포넌트' },
  { id: 'feedback', label: '피드백' },
  { id: 'forms', label: '폼·표' },
  { id: 'api', label: 'API 경계' },
  { id: 'kiosk', label: '키오스크 조각' },
  { id: 'order', label: '주문 화면' },
  { id: 'cafe', label: '카페지기' },
];

export function DesignGalleryPage() {
  const [theme, setTheme] = useState<Theme>('jraum');
  const [mode, setMode] = useState<Mode>('light');
  const [tab, setTab] = useState<Tab>('tokens');
  const [kioskFont, setKioskFont] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle('dark', mode === 'dark');
  }, [theme, mode]);

  const chip = (active: boolean) =>
    cn(
      'h-11 rounded-md border border-border px-4 text-base transition-colors',
      active ? 'bg-secondary text-secondary-foreground' : 'bg-card text-card-foreground hover:bg-muted',
    );

  return (
    <div className={cn('min-h-dvh bg-background', kioskFont && 'font-kiosk')}>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 p-4 lg:p-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-sans text-xl font-semibold text-foreground">디자인 시스템 검수</h1>
            <p className="font-sans text-sm text-muted-foreground">
              현암교회-디자인토큰.md 기준. Semantic 이름만 사용하고 Primitive를 직접 참조하지 않는다.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 font-sans">
            {(['jraum', 'church'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTheme(t)} className={chip(theme === t)}>
                {t === 'jraum' ? '제이라움' : '교회'}
              </button>
            ))}
            <span className="w-px bg-border" />
            {(['light', 'dark'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={chip(mode === m)}>
                {m === 'light' ? '라이트' : '다크'}
              </button>
            ))}
            <span className="w-px bg-border" />
            <button type="button" onClick={() => setKioskFont((v) => !v)} className={chip(kioskFont)}>
              {kioskFont ? 'ONE Mobile POP' : 'Pretendard'}
            </button>
          </div>

          <nav className="flex flex-wrap gap-2 font-sans" aria-label="검수 영역">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
                className={cn(
                  'h-11 rounded-full px-4 text-base transition-colors',
                  tab === t.id
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 pb-20 lg:p-6">
        {tab === 'tokens' && <TokensPage />}
        {tab === 'components' && <ComponentsPage />}
        {tab === 'feedback' && <FeedbackPage />}
        {tab === 'forms' && <FormsPage />}
        {tab === 'api' && <ApiBoundaryPage />}
        {tab === 'kiosk' && <KioskPage />}
        {tab === 'order' && <OrderScreenPage />}
        {tab === 'cafe' && <CafePage />}
      </main>
    </div>
  );
}

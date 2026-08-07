import { cn } from '@/lib/utils';
import { Section } from '@/pages/section';

/*
 * 토큰 검수 페이지
 * Semantic 토큰만으로 화면이 성립하는지, 네 조합에서 대비가 살아 있는지 본다.
 */

const SURFACE_TOKENS = ['background', 'card', 'popover', 'muted', 'sidebar', 'sidebar-accent', 'secondary', 'accent'] as const;

const TEXT_TOKENS = [
  'foreground',
  'card-foreground',
  'second-foreground',
  'muted-foreground',
  'secondary-foreground',
  'accent-foreground',
  'sidebar-foreground',
] as const;

const STATUS = [
  { name: 'destructive', solid: 'destructive', label: '위험' },
  { name: 'success', solid: 'success-solid', label: '성공' },
  { name: 'warning', solid: 'warning-solid', label: '경고' },
  { name: 'info', solid: 'info-solid', label: '정보' },
] as const;

/* Tailwind는 완성된 클래스 문자열만 스캔하므로 리터럴로 적는다. */
const SIZES = [
  { label: 'xs', cls: 'text-xs' },
  { label: 'sm', cls: 'text-sm' },
  { label: 'base', cls: 'text-base' },
  { label: 'md', cls: 'text-md' },
  { label: 'lg', cls: 'text-lg' },
  { label: 'xl', cls: 'text-xl' },
  { label: '2xl', cls: 'text-2xl' },
  { label: '3xl', cls: 'text-3xl' },
  { label: '4xl', cls: 'text-4xl' },
] as const;

const RADII = [
  { label: 'none', cls: 'rounded-none' },
  { label: 'xs', cls: 'rounded-xs' },
  { label: 'sm', cls: 'rounded-sm' },
  { label: 'md', cls: 'rounded-md' },
  { label: 'lg', cls: 'rounded-lg' },
  { label: 'xl', cls: 'rounded-xl' },
  { label: '2xl', cls: 'rounded-2xl' },
  { label: '3xl', cls: 'rounded-3xl' },
  { label: '4xl', cls: 'rounded-4xl' },
  { label: 'full', cls: 'rounded-full' },
] as const;

export function TokensPage() {
  return (
    <div className="flex flex-col gap-10">
      <Section title="표면" note="배경 계열. 텍스트 색 피커에는 나오지 않아야 하는 값들이다.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SURFACE_TOKENS.map((token) => (
            <div key={token} className="overflow-hidden rounded-md border border-border">
              <div className="h-14" style={{ backgroundColor: `var(--${token})` }} />
              <p className="bg-card px-2 py-1.5 text-xs text-muted-foreground">{token}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="전경" note="같은 배경 위에서 위계가 구분되는지 확인한다.">
        <div className="flex flex-col gap-1 rounded-md border border-border bg-card p-4">
          {TEXT_TOKENS.map((token) => (
            <p key={token} className="text-base" style={{ color: `var(--${token})` }}>
              {token} — 다시 오신 것을 환영합니다
            </p>
          ))}
        </div>
      </Section>

      <Section title="상태" note="solid 위 전경 대비가 네 조합 모두에서 읽히는지가 핵심이다.">
        <div className="grid gap-3 sm:grid-cols-2">
          {STATUS.map((s) => (
            <div
              key={s.name}
              className="flex flex-col gap-3 rounded-md border p-3"
              style={{ backgroundColor: `var(--${s.name}-bg)`, borderColor: `var(--${s.name}-border)` }}
            >
              <p className="text-sm" style={{ color: `var(--${s.name}-text)` }}>
                {s.label} · {s.name}-text
              </p>
              <div
                className="flex h-11 items-center justify-center rounded-sm px-3 text-md"
                style={{ backgroundColor: `var(--${s.solid})`, color: `var(--${s.name}-foreground)` }}
              >
                {s.solid} / {s.name}-foreground
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="타이포그래피" note="크기 클래스는 하나다. 글꼴만 셸 루트에서 바꾸고 크기·줄높이는 같다. 말씀·표어는 font-serif.">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-md border border-border bg-card p-4">
            <p className="mb-2 text-xs text-muted-foreground">Pretendard · font-sans</p>
            {SIZES.map((s) => (
              <p key={s.label} className={cn('text-foreground', s.cls)}>
                {s.label} · 따뜻한 아메리카노
              </p>
            ))}
          </div>
          <div className="rounded-md border border-border bg-card p-4 font-serif">
            <p className="mb-2 font-sans text-xs text-muted-foreground">Noto Serif KR · font-serif</p>
            {SIZES.map((s) => (
              <p key={s.label} className={cn('text-foreground', s.cls)}>
                {s.label} · 말씀과 예배
              </p>
            ))}
          </div>
          <div className="rounded-md border border-border bg-card p-4 font-kiosk">
            <p className="mb-2 font-sans text-xs text-muted-foreground">ONE Mobile POP · font-kiosk</p>
            {SIZES.map((s) => (
              <p key={s.label} className={cn('text-foreground', s.cls)}>
                {s.label} · 따뜻한 아메리카노
              </p>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Radius" note="임의 값을 쓰지 않고 이 10단계 안에서만 고른다.">
        <div className="flex flex-wrap gap-3">
          {RADII.map((r) => (
            <div key={r.label} className="flex flex-col items-center gap-1">
              <div className={cn('size-14 border border-border bg-secondary', r.cls)} />
              <span className="text-xs text-muted-foreground">{r.label}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="컬러 그림자" note="Dark에서도 밝아지지 않도록 Light 원시값으로 고정했다.">
        <div className="flex flex-wrap gap-4">
          {(['primary', 'accent', 'destructive'] as const).map((s) => (
            <div
              key={s}
              className="flex h-16 items-center rounded-lg bg-card px-5 text-base text-card-foreground"
              style={{ boxShadow: `0 8px 24px var(--shadow-${s})` }}
            >
              shadow-{s}
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

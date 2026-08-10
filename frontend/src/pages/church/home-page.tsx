import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
  type SVGProps,
} from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Church, MapPin, ScrollText, UserPlus } from 'lucide-react';
import {
  ABOUT_INTRO,
  ABOUT_LOCATION,
  ABOUT_MOTTO,
  ABOUT_NEXT_GEN_SERVICES,
  ABOUT_SERVICES,
  GALLERIES,
  HOME_IMAGES,
  HOME_QUICK_LINKS,
  MEDIA_ITEMS,
  NOTICE_POSTS,
  formatChurchDate,
  formatEventPeriod,
} from '@/features/church/content-fixtures';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const HERO_COPY = {
  brand: '현암교회',
  line1: '말씀과 예배,',
  line2: '공동체로 함께합니다',
} as const;

const QUICK_ICONS: Record<
  (typeof HOME_QUICK_LINKS)[number]['to'],
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  '/church/about': Church,
  '/church/resources': UserPlus,
  '/church/bulletins': ScrollText,
  '/church/about/services': BookOpen,
  '/church/about/location': MapPin,
};

type RevealVariant = 'fade-up' | 'fade-left' | 'fade-right' | 'fade-in';

/** 레퍼런스 AOS: opacity+transform 1s, y/x 50 */
function Reveal({
  children,
  className,
  style,
  variant = 'fade-up',
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  variant?: RevealVariant;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setVisible(true);
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hidden =
    variant === 'fade-up'
      ? 'translate-y-[50px] opacity-0'
      : variant === 'fade-left'
        ? 'translate-x-[-50px] opacity-0'
        : variant === 'fade-right'
          ? 'translate-x-[50px] opacity-0'
          : 'opacity-0';

  return (
    <div
      ref={ref}
      style={{ ...style, transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={cn(
        'transition-[opacity,transform] duration-[var(--duration-reveal)] ease-[var(--ease-out)]',
        visible ? 'translate-x-0 translate-y-0 opacity-100' : hidden,
        className,
      )}
    >
      {children}
    </div>
  );
}

function ServiceRows({
  items,
}: {
  items: readonly { name: string; time: string; place: string }[];
}) {
  return (
    <ul className="mt-4 space-y-3">
      {items.map((item) => (
        <li key={item.name} className="grid gap-0.5 text-[15px] sm:grid-cols-[1fr_auto] sm:gap-4">
          <span className="font-medium tracking-tight">{item.name}</span>
          <span className="tabular-nums text-primary-foreground/75 sm:text-right">
            {item.time}
            <span className="text-primary-foreground/55"> ({item.place})</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ChurchHomePage() {
  const [heroReady, setHeroReady] = useState(false);
  const featuredSermon = MEDIA_ITEMS.find((item) => item.media_type === 'SERMON') ?? MEDIA_ITEMS[0];
  const latestNotices = NOTICE_POSTS.slice(0, 5);
  const galleryPreview = GALLERIES.slice(0, 2);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setHeroReady(true);
      return;
    }
    const id = window.requestAnimationFrame(() => setHeroReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <div className="bg-background text-foreground">
      {/* 0 — Hero: 레퍼런스와 동일 ellipse(100% 100% at 50% 0) */}
      <section className="relative overflow-hidden">
        <div
          className="relative h-[min(100dvh,51.875rem)] lg:h-[51.875rem]"
          style={{ clipPath: 'ellipse(120% 90% at 50% 0px)' }}
        >
          <img alt="현암교회 예배당 전경"
            src={HOME_IMAGES.hero}
            className={cn(
              'absolute inset-0 h-full w-full object-cover object-center transition-[opacity,transform] duration-[var(--duration-reveal)] ease-[var(--ease-out)]',
              heroReady ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0',
            )}
          />
          <div className="absolute inset-0 bg-media-scrim" aria-hidden />
          {/*
            텍스트 영역 국소 스크림 (C-00 §C-02 계약). 전면 농도를 올리면 사진이
            죽으므로 텍스트가 놓이는 좌측만 그라디언트로 어둡게 한다. 이 레이어
            덕에 아래 카피의 알파 없는 흰 글자가 사진 밝기와 무관하게 AA를 넘는다
            (verify:render-contrast가 그라디언트를 점 합성해 실측).
          */}
          <div
            className="absolute inset-0 bg-gradient-to-r from-media-scrim-strong via-media-scrim to-transparent"
            aria-hidden
          />
          <div
            className={cn(
              'relative z-10 mx-auto flex h-full w-full max-w-[96rem] items-center px-6 pb-24 pt-28 lg:px-16 lg:pb-32',
              'transition-[opacity,transform] duration-[var(--duration-reveal)] ease-[var(--ease-out)]',
              heroReady ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
            )}
          >
            <div className="max-w-xl lg:ml-[min(10vw,10rem)]">
              {/* 사진 위 텍스트에 알파 감소 금지 — 배경이 밝을수록 대비가 1로 수렴한다 (C-00 §1.1) */}
              <p className="text-sm font-semibold tracking-[0.2em] text-primary-foreground">
                {HERO_COPY.brand}
              </p>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-primary-foreground lg:text-[3.5rem] lg:leading-[1.2]">
                <span className="block">{HERO_COPY.line1}</span>
                <span className="mt-3 flex items-center gap-5">
                  <span className="hidden h-px w-12 shrink-0 bg-primary-foreground sm:block" aria-hidden />
                  {HERO_COPY.line2}
                </span>
              </h1>
              <div className="mt-12">
                <p className="text-sm font-semibold text-primary-foreground">{ABOUT_MOTTO.label}</p>
                <p className="mt-3 font-serif text-2xl font-semibold tracking-tight text-primary-foreground lg:text-[1.75rem]">
                  {ABOUT_MOTTO.title}
                  <span className="ml-2 font-sans text-sm font-normal text-primary-foreground">
                    {ABOUT_MOTTO.verse_ref}
                  </span>
                </p>
                <p className="mt-3 font-serif text-base text-primary-foreground lg:text-lg">
                  {ABOUT_MOTTO.verse}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1+2 — 환영·퀵·설교|예배 */}
      <section className="relative overflow-hidden">
        <img alt=""
          src={HOME_IMAGES.welcomeBg}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-0 h-[min(70%,48rem)] w-[min(140%,90rem)] max-w-none -translate-x-1/2 object-cover opacity-[0.2] brightness-125 contrast-75 saturate-50"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/35 via-background/72 to-background"
          aria-hidden
        />

        <div className="relative z-10 mx-auto w-full max-w-[96rem] px-6 py-24 lg:px-16 lg:py-[200px]">
          <Reveal variant="fade-up" className="flex flex-col items-center text-center">
            <h2 className="text-[1.75rem] font-semibold tracking-tight text-foreground lg:text-[2.25rem]">
              <span className="block text-xl font-medium lg:text-2xl">할렐루야!</span>
              <span className="mt-3 block">
                {/* text-primary(rose/11)는 모드 불변이라 다크 사진 배경 위 2.19:1 — area-church-text(rose/12)는 모드별 AA */}
                <b className="text-area-church-text">현암교회</b>에 오신 것을 환영합니다.
              </span>
            </h2>
            <p className="mt-5 max-w-xl text-[15px] text-muted-foreground">{ABOUT_INTRO.lead}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild variant="cta" size="lg" className="rounded-full">
                <Link to="/church/about/services">예배 안내</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="rounded-full">
                <Link to="/church/about/location">오시는길</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal variant="fade-up" delayMs={80} className="mt-16 lg:mt-20">
            <nav aria-label="바로가기">
              <ul className="flex flex-wrap justify-center gap-5">
                {HOME_QUICK_LINKS.map((item) => {
                  const Icon = QUICK_ICONS[item.to];
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className={cn(
                          'flex size-40 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-background text-foreground',
                          'transition-[transform,border-color,background-color] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                          'hover:-translate-y-0.5 hover:border-ring/35 hover:bg-muted/40',
                          'active:translate-y-0 active:scale-[0.98]',
                          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        )}
                      >
                        <Icon className="size-9 stroke-[1.25] text-second-foreground" aria-hidden />
                        <span className="text-[15px] font-medium">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </Reveal>

          <div className="mt-20 grid gap-[50px] lg:mt-[100px] lg:grid-cols-2">
            <Reveal
              variant="fade-left"
              className="relative flex min-h-[20rem] flex-col justify-between overflow-hidden rounded-[13px] bg-primary p-[50px] text-primary-foreground"
            >
              {/*
                텍스트 밑 soft-light 사진(opacity-40)은 제거했다. 블렌드 합성은
                하네스가 검증할 수 없고, 흰 글자 vs primary는 6.61:1로 여유가
                크지 않아 사진이 국소적으로 밝히면 2.09:1까지 무너졌다(C-02 실측).
                로즈 솔리드 + serif 제목이 패널 위계를 만든다.
              */}
              <div className="relative z-10">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[15px] font-medium text-primary-foreground">금주의 주일설교</p>
                  {featuredSermon ? (
                    <span className="text-sm text-primary-foreground">
                      {formatChurchDate(`${featuredSermon.service_date}T00:00:00+09:00`)}
                    </span>
                  ) : null}
                </div>
                {featuredSermon ? (
                  <>
                    <h2 className="mt-6 font-serif text-[1.75rem] font-semibold tracking-tight lg:text-[2rem]">
                      {featuredSermon.title}
                    </h2>
                    <ul className="mt-5 space-y-1.5 text-[15px] text-primary-foreground">
                      {featuredSermon.description !== null && (
                        <li>{featuredSermon.description}</li>
                      )}
                      {featuredSermon.preacher_name !== null && (
                        <li>{featuredSermon.preacher_name}</li>
                      )}
                    </ul>
                  </>
                ) : null}
              </div>
              <div className="relative z-10 mt-10">
                <Button
                  asChild
                  size="lg"
                  className="rounded-full border-0 bg-media-scrim text-primary-foreground backdrop-blur-sm hover:bg-media-scrim-strong"
                >
                  <Link to={featuredSermon ? `/church/sermons/${featuredSermon.id}` : '/church/sermons'}>
                    전체설교 보기
                  </Link>
                </Button>
              </div>
            </Reveal>

            <Reveal
              variant="fade-right"
              className="relative min-h-[20rem] overflow-hidden rounded-[13px] bg-media-band p-[50px] text-primary-foreground"
            >
              <img alt=""
                src={HOME_IMAGES.worship}
                aria-hidden
                className="pointer-events-none absolute inset-0 size-full object-cover opacity-25 saturate-50"
              />
              <div className="relative z-10">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="inline-flex rounded-full border border-primary-foreground/40 px-3.5 py-1 text-sm font-medium">
                    장년예배
                  </span>
                  <Link
                    to="/church/about/services"
                    className="shrink-0 text-sm font-medium text-primary-foreground/80 underline-offset-4 hover:underline"
                  >
                    상세
                  </Link>
                </div>
                <ServiceRows items={ABOUT_SERVICES} />

                <div className="mt-8 border-t border-primary-foreground/20 pt-7">
                  <span className="inline-flex rounded-full border border-primary-foreground/40 px-3.5 py-1 text-sm font-medium">
                    다음세대
                  </span>
                  <ServiceRows items={ABOUT_NEXT_GEN_SERVICES} />
                </div>
              </div>
            </Reveal>
          </div>

          {/* 소식 | 갤러리 */}
          <div className="mt-20 grid gap-16 lg:mt-[100px] lg:grid-cols-2 lg:gap-[50px]">
            <Reveal variant="fade-left">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
                  <b className="text-primary">현암교회</b> 새로운 소식
                </h2>
                <Link
                  to="/church/notices"
                  className="shrink-0 rounded-full border border-border px-4 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-background"
                >
                  더보기
                </Link>
              </div>
              <ul className="mt-8 divide-y divide-border border-border">
                {latestNotices.map((post) => (
                  <li key={post.id} className="border-t border-border">
                    <Link
                      to={`/church/notices/${post.id}`}
                      className="group flex flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                    >
                      <span className="text-[15px] font-medium tracking-tight text-foreground transition-opacity group-hover:opacity-70">
                        {post.title}
                      </span>
                      <time dateTime={post.created_at} className="shrink-0 text-sm text-muted-foreground">
                        {formatChurchDate(post.created_at)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal variant="fade-right">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
                  <b className="text-primary">현암교회</b> 갤러리
                </h2>
                <Link
                  to="/church/galleries"
                  className="shrink-0 rounded-full border border-border px-4 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-background"
                >
                  더보기
                </Link>
              </div>
              <ul className="mt-8 grid gap-5 sm:grid-cols-2">
                {galleryPreview.map((album) => (
                  <li key={album.id}>
                    <Link
                      to={`/church/galleries/${album.id}`}
                      className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-[13px]"
                    >
                    <img alt=""
                      src={album.cover_src ?? HOME_IMAGES.welcomeBg}
                      className="absolute inset-0 size-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                      <div className="absolute inset-0 bg-media-scrim" aria-hidden />
                      {/* 캡션 국소 스크림 — 전면 40%로는 밝은 사진에서 3.31:1까지 무너진다 (C-02 실측) */}
                      <div
                        className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-media-band to-transparent"
                        aria-hidden
                      />
                      <div className="relative z-10 p-5 text-primary-foreground">
                        <p className="font-medium tracking-tight">{album.title}</p>
                        <p className="mt-1 text-sm">
                          {formatEventPeriod(album.event_start_date, album.event_end_date)} · 사진 {album.photo_count}장
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 3 — 오시는길 마감: ellipse(100% 100% at 50% 100%) */}
      <section
        className="relative overflow-hidden bg-media-band"
        style={{ clipPath: 'ellipse(120% 80% at 50% 100%)' }}
      >
        <img alt=""
          src={HOME_IMAGES.location}
          className="absolute inset-0 size-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-media-scrim-strong" aria-hidden />
        <Reveal
          variant="fade-up"
          className="relative z-10 mx-auto flex w-full max-w-[96rem] flex-col gap-10 px-6 py-[150px] text-primary-foreground lg:flex-row lg:items-end lg:justify-between lg:px-16 lg:pb-[150px] lg:pt-[250px]"
        >
          <div className="max-w-xl">
            <p className="text-sm font-medium text-primary-foreground/70">오시는길</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight lg:text-4xl">함께 예배하러 오세요</h2>
            <span className="mt-5 block h-px w-12 bg-primary-foreground/70" aria-hidden />
            <p className="mt-5 text-xl font-medium tracking-tight">{ABOUT_LOCATION.address}</p>
            <p className="mt-3 text-primary-foreground/75">{ABOUT_LOCATION.transport}</p>
            <p className="mt-2 text-sm text-primary-foreground/65">{ABOUT_LOCATION.parking}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="rounded-full border-0 bg-background text-foreground hover:bg-background/90"
            >
              <Link to="/church/about/location">오시는길 자세히</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-full border-primary-foreground/35 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Link to="/church/about/services">예배 시간</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

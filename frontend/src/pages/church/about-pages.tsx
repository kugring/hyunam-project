import { Link, Outlet } from 'react-router-dom';
import {
  ABOUT_INTRO,
  ABOUT_LOCATION,
  ABOUT_MOTTO,
  ABOUT_NEXT_GEN_SERVICES,
  ABOUT_PASTOR,
  ABOUT_PEOPLE,
  ABOUT_SERVICES,
} from '@/features/church/content-fixtures';
import { Button } from '@/components/ui/button';
import { BackLink } from '@/pages/church/content-layout';
import { SectionLayout, type SectionNavItem } from '@/pages/church/section-layout';

const ABOUT_NAV: readonly SectionNavItem[] = [
  { to: '/church/about', label: '소개', end: true },
  { to: '/church/about/pastor', label: '담임목사' },
  { to: '/church/about/services', label: '예배 안내' },
  { to: '/church/about/people', label: '섬기는 사람들' },
  { to: '/church/about/location', label: '오시는 길' },
];

function ServiceTable({
  title,
  items,
}: {
  title: string;
  items: readonly { name: string; time: string; place: string }[];
}) {
  return (
    <section>
      <h3 className="text-lg font-semibold tracking-tight lg:text-xl">{title}</h3>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {items.map((item) => (
          <li
            key={item.name}
            className="grid gap-2 py-5 sm:grid-cols-[minmax(0,1.2fr)_1fr_auto] sm:items-baseline sm:gap-8"
          >
            <p className="text-lg font-medium tracking-tight lg:text-xl">{item.name}</p>
            <p className="text-lg text-foreground lg:text-xl">{item.time}</p>
            <p className="text-sm text-muted-foreground sm:text-right">{item.place}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ChurchAboutLayout() {
  return (
    <SectionLayout
      title="교회 소개"
      description="처음 오시는 분도, 함께하는 성도도 — 예배와 공동체를 차분히 안내합니다."
      eyebrow="현암교회"
      navLabel="소개"
      nav={ABOUT_NAV}
      visual={
        <img alt="" src="/church/hero.png" className="aspect-[21/9] w-full object-cover object-center sm:aspect-[2.4/1]" />
      }
    >
      <Outlet />
    </SectionLayout>
  );
}

/** 스택: 리드 → 비전/표어(font-serif) → CTA */
export function ChurchAboutIndexPage() {
  return (
    <article className="flex max-w-3xl flex-col gap-10">
      <div className="flex flex-col gap-5">
        <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">{ABOUT_INTRO.title}</h2>
        <p className="border-l-4 border-highlight pl-5 text-lg leading-relaxed lg:text-xl">
          {ABOUT_INTRO.lead}
        </p>
        <p className="leading-relaxed text-muted-foreground lg:text-md">{ABOUT_INTRO.body}</p>
      </div>

      <div>
        <p className="text-sm font-semibold tracking-wide text-second-foreground">{ABOUT_MOTTO.label}</p>
        <p className="mt-3 font-serif text-2xl font-semibold tracking-tight lg:text-[1.75rem]">
          {ABOUT_MOTTO.title}
          <span className="ml-2 font-sans text-sm font-normal text-muted-foreground">
            {ABOUT_MOTTO.verse_ref}
          </span>
        </p>
        <p className="mt-3 font-serif text-base text-foreground/90 lg:text-lg">{ABOUT_MOTTO.verse}</p>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <Button asChild variant="cta" size="lg">
          <Link to="/church/about/services">예배 시간 보기</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/church/about/location">오시는길</Link>
        </Button>
      </div>
    </article>
  );
}

/** 스택: 사진+프로필 → 인사 → 약력 */
export function ChurchAboutPastorPage() {
  return (
    <article className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
      <div className="overflow-hidden rounded-2xl bg-muted">
        <img src="/church/sermon.png" alt="" className="aspect-[4/5] w-full object-cover" />
      </div>
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-sm font-medium tracking-wide text-secondary-foreground">{ABOUT_PASTOR.title}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight lg:text-4xl">{ABOUT_PASTOR.name}</h2>
          <span className="mt-4 block h-0.5 w-10 bg-highlight" aria-hidden />
        </div>
        <p className="text-xl leading-relaxed lg:text-2xl">{ABOUT_PASTOR.greeting}</p>
        <p className="leading-relaxed text-muted-foreground lg:text-md">{ABOUT_PASTOR.bio}</p>
      </div>
    </article>
  );
}

/** 스택: 장년 표 → 다음세대 표 → 안내 */
export function ChurchAboutServicesPage() {
  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">예배 안내</h2>
        <p className="mt-3 text-muted-foreground lg:text-md">
          주일과 주중 예배입니다. 처음이어도 시간에 맞춰 오시면 됩니다.
        </p>
      </header>

      <ServiceTable title="장년 예배" items={ABOUT_SERVICES} />
      <ServiceTable title="다음세대" items={ABOUT_NEXT_GEN_SERVICES} />

      <div className="rounded-2xl bg-secondary/50 px-5 py-5 sm:px-6">
        <p className="text-sm font-medium text-secondary-foreground">처음 방문이신가요?</p>
        <p className="mt-2 text-muted-foreground">오시는길과 주차 안내를 먼저 확인해 주세요.</p>
        <Button asChild variant="cta" size="lg" className="mt-4">
          <Link to="/church/about/location">오시는길 보기</Link>
        </Button>
      </div>
    </div>
  );
}

/** 스택: 역할 그룹 → 인물 행 */
export function ChurchAboutPeoplePage() {
  const groups = [...new Set(ABOUT_PEOPLE.map((p) => p.group))];

  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">섬기는 사람들</h2>
        <p className="mt-3 text-muted-foreground lg:text-md">교역자와 섬기는 이들을 소개합니다.</p>
      </header>

      {groups.map((group) => (
        <section key={group}>
          <h3 className="text-sm font-semibold tracking-[0.14em] text-second-foreground uppercase">
            {group}
          </h3>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {ABOUT_PEOPLE.filter((p) => p.group === group).map((person) => (
              <li
                key={person.name}
                className="flex flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
              >
                <p className="text-lg font-medium tracking-tight lg:text-2xl">{person.name}</p>
                <p className="text-muted-foreground">{person.role}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** 스택: 주소·교통 → 지도 앵커 → 주차 */
export function ChurchAboutLocationPage() {
  return (
    <article className="flex max-w-4xl flex-col gap-12">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">오시는 길</h2>
        <p className="mt-3 text-muted-foreground lg:text-md">
          예배와 모임에 처음 오시는 분을 위한 안내입니다.
        </p>
      </header>

      <dl className="grid gap-8 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-sm font-medium tracking-wide text-muted-foreground">주소</dt>
          <dd className="mt-2 text-2xl font-medium tracking-tight lg:text-3xl">
            {ABOUT_LOCATION.address}
          </dd>
        </div>
        <div>
          <dt className="text-sm font-medium tracking-wide text-muted-foreground">대중교통</dt>
          <dd className="mt-2 text-muted-foreground">{ABOUT_LOCATION.transport}</dd>
        </div>
      </dl>

      <div
        id="map"
        className="relative flex min-h-64 flex-col justify-end overflow-hidden rounded-2xl bg-muted lg:min-h-80"
      >
        <img alt="" src="/church/location.png" className="absolute inset-0 size-full object-cover opacity-55" />
        {/*
          텍스트는 그라디언트의 불투명 구간(via-65% 아래)에 둔다. 페이드는 위쪽
          pt 여백에서만 일어난다 — 투명 구간에 글자가 걸리면 사진이 비쳐
          muted-foreground가 3.11:1로 미달했다(C-02 실측).
        */}
        <div className="relative z-10 bg-gradient-to-t from-background via-background/95 via-65% to-transparent p-6 pt-12">
          <p className="max-w-sm text-sm text-muted-foreground">{ABOUT_LOCATION.map_note}</p>
          <p className="mt-2 text-xs text-muted-foreground">지도 임베드는 P7 연동</p>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium tracking-wide text-muted-foreground">주차</p>
        <p className="mt-2 text-muted-foreground">{ABOUT_LOCATION.parking}</p>
      </div>

      <BackLink to="/church" label="홈으로" />
    </article>
  );
}

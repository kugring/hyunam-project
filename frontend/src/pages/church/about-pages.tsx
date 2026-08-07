import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ABOUT_INTRO,
  ABOUT_LOCATION,
  ABOUT_PASTOR,
  ABOUT_PEOPLE,
  ABOUT_SERVICES,
} from '@/church/content-fixtures';
import { Button } from '@/components/ui/button';
import { BackLink, ContentLayout } from '@/pages/church/content-layout';
import { cn } from '@/lib/utils';

const ABOUT_NAV = [
  { to: '/church/about', label: '소개', end: true },
  { to: '/church/about/pastor', label: '담임목사', end: false },
  { to: '/church/about/services', label: '예배 안내', end: false },
  { to: '/church/about/people', label: '섬기는 사람들', end: false },
  { to: '/church/about/location', label: '오시는 길', end: false },
] as const;

export function ChurchAboutLayout() {
  return (
    <ContentLayout
      title="교회 소개"
      description="처음 오시는 분도, 함께하는 성도도 — 예배와 공동체를 차분히 안내합니다."
      eyebrow="현암교회"
      visual={
        <img alt=""
          src="/church/hero.png"
          className="aspect-[21/9] w-full object-cover object-center sm:aspect-[2.4/1]"
        />
      }
    >
      <nav className="flex flex-wrap gap-x-1 gap-y-2 border-b border-border pb-4" aria-label="소개 하위">
        {ABOUT_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'px-3 py-2.5 text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                isActive
                  ? 'border-b-2 border-area-church font-medium text-area-church'
                  : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </ContentLayout>
  );
}

export function ChurchAboutIndexPage() {
  return (
    <article className="flex max-w-3xl flex-col gap-8">
      <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">{ABOUT_INTRO.title}</h2>
      <p className="border-l-4 border-highlight pl-5 text-lg leading-relaxed lg:text-xl">{ABOUT_INTRO.lead}</p>
      <p className="leading-relaxed text-muted-foreground lg:text-md">{ABOUT_INTRO.body}</p>
      <div className="flex flex-wrap gap-3 pt-2">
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

export function ChurchAboutPastorPage() {
  return (
    <article className="grid max-w-4xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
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

export function ChurchAboutServicesPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">예배 안내</h2>
        <p className="mt-3 text-muted-foreground lg:text-md">
          주일과 주중 예배입니다. 처음이어도 시간에 맞춰 오시면 됩니다.
        </p>
      </header>
      <ul className="divide-y divide-border border-y border-border">
        {ABOUT_SERVICES.map((item) => (
          <li
            key={item.name}
            className="grid gap-2 py-6 sm:grid-cols-[minmax(0,1.2fr)_1fr_auto] sm:items-baseline sm:gap-8"
          >
            <p className="text-lg font-medium tracking-tight lg:text-2xl">{item.name}</p>
            <p className="text-lg text-foreground lg:text-xl">{item.time}</p>
            <p className="text-sm text-muted-foreground sm:text-right">{item.place}</p>
          </li>
        ))}
      </ul>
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

export function ChurchAboutPeoplePage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">섬기는 사람들</h2>
        <p className="mt-3 text-muted-foreground lg:text-md">교역자와 섬기는 이들을 소개합니다.</p>
      </header>
      <ul className="divide-y divide-border border-y border-border">
        {ABOUT_PEOPLE.map((person) => (
          <li
            key={person.name}
            className="flex flex-col gap-1 py-6 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
          >
            <p className="text-lg font-medium tracking-tight lg:text-2xl">{person.name}</p>
            <p className="text-muted-foreground">{person.role}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChurchAboutLocationPage() {
  return (
    <article className="grid max-w-5xl gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
      <div className="flex flex-col gap-10">
        <header>
          <h2 className="text-2xl font-semibold tracking-tight lg:text-4xl">오시는 길</h2>
          <p className="mt-3 text-muted-foreground lg:text-md">
            예배와 모임에 처음 오시는 분을 위한 안내입니다.
          </p>
        </header>
        <dl className="grid gap-8">
          <div>
            <dt className="text-sm font-medium tracking-wide text-muted-foreground">주소</dt>
            <dd className="mt-2 text-2xl font-medium tracking-tight lg:text-3xl">{ABOUT_LOCATION.address}</dd>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium tracking-wide text-muted-foreground">대중교통</dt>
              <dd className="mt-2 text-muted-foreground">{ABOUT_LOCATION.transport}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium tracking-wide text-muted-foreground">주차</dt>
              <dd className="mt-2 text-muted-foreground">{ABOUT_LOCATION.parking}</dd>
            </div>
          </div>
        </dl>
        <BackLink to="/church" label="홈으로" />
      </div>
      <div className="relative flex min-h-64 flex-col justify-end overflow-hidden rounded-2xl bg-muted lg:min-h-80">
        <img src="/church/location.png" alt="" className="absolute inset-0 size-full object-cover opacity-55" />
        <div className="relative z-10 bg-gradient-to-t from-background via-background/80 to-transparent p-6">
          <p className="max-w-sm text-sm text-muted-foreground">{ABOUT_LOCATION.map_note}</p>
          <p className="mt-2 text-xs text-muted-foreground">지도 임베드는 P7 연동</p>
        </div>
      </div>
    </article>
  );
}

import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ABOUT_INTRO,
  ABOUT_LOCATION,
  ABOUT_PASTOR,
  ABOUT_PEOPLE,
  ABOUT_SERVICES,
} from '@/church/content-fixtures';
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
    <ContentLayout title="교회 소개" description="현암교회의 정체성과 예배·섬김 안내입니다.">
      <nav className="flex flex-wrap gap-1 border-b border-border pb-3" aria-label="소개 하위">
        {ABOUT_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'rounded-md px-3 py-1.5 text-sm transition-colors',
                isActive ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-muted',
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
    <article className="flex max-w-3xl flex-col gap-4">
      <h2 className="text-xl font-semibold">{ABOUT_INTRO.title}</h2>
      <p className="text-muted-foreground">{ABOUT_INTRO.lead}</p>
      <p>{ABOUT_INTRO.body}</p>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link to="/church/about/pastor" className="text-primary underline-offset-4 hover:underline">
          담임목사 소개
        </Link>
        <Link to="/church/about/services" className="text-primary underline-offset-4 hover:underline">
          예배 안내
        </Link>
      </div>
    </article>
  );
}

export function ChurchAboutPastorPage() {
  return (
    <article className="flex max-w-3xl flex-col gap-4">
      <div>
        <p className="text-sm text-muted-foreground">{ABOUT_PASTOR.title}</p>
        <h2 className="text-xl font-semibold">{ABOUT_PASTOR.name}</h2>
      </div>
      <p className="text-lg">{ABOUT_PASTOR.greeting}</p>
      <p className="text-muted-foreground">{ABOUT_PASTOR.bio}</p>
    </article>
  );
}

export function ChurchAboutServicesPage() {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">예배 안내</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {ABOUT_SERVICES.map((item) => (
          <li key={item.name} className="rounded-lg border border-border px-4 py-3">
            <p className="font-medium">{item.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{item.time}</p>
            <p className="text-sm text-muted-foreground">{item.place}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChurchAboutPeoplePage() {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">섬기는 사람들</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {ABOUT_PEOPLE.map((person) => (
          <li key={person.name} className="rounded-lg border border-border px-4 py-3">
            <p className="font-medium">{person.name}</p>
            <p className="text-sm text-muted-foreground">{person.role}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChurchAboutLocationPage() {
  return (
    <article className="flex max-w-3xl flex-col gap-3">
      <h2 className="text-xl font-semibold">오시는 길</h2>
      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="font-medium">주소</dt>
          <dd className="text-muted-foreground">{ABOUT_LOCATION.address}</dd>
        </div>
        <div>
          <dt className="font-medium">대중교통</dt>
          <dd className="text-muted-foreground">{ABOUT_LOCATION.transport}</dd>
        </div>
        <div>
          <dt className="font-medium">주차</dt>
          <dd className="text-muted-foreground">{ABOUT_LOCATION.parking}</dd>
        </div>
      </dl>
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
        {ABOUT_LOCATION.map_note}
      </p>
      <BackLink to="/church" label="홈으로" />
    </article>
  );
}

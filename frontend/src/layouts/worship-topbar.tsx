import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';
import { CHOIRS, PRAISES } from '@/features/worship/worship-fixtures';
import { getAuthMe } from '@/lib/api/resources/auth';
import { cn } from '@/lib/utils';

type Crumb = { label: string; to?: string };

type WorshipTopbarProps = {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onOpenMobile: () => void;
};

export function WorshipTopbar({
  collapsed,
  onToggleCollapsed,
  onOpenMobile,
}: WorshipTopbarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const crumbs = useWorshipBreadcrumbs();
  const [userLabel, setUserLabel] = useState('로그인 사용자');
  const [searchDraft, setSearchDraft] = useState('');

  const [userName, setUserName] = useState('로그인 사용자');
  const [userPosition, setUserPosition] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await getAuthMe();
        if (cancelled) return;
        const data = res.data as {
          name: string;
          nickname?: string | null;
          position_name?: string;
          position?: { name?: string };
        };
        // AuthMeResponseDto: name + position.name. fixture는 position_name도 있음.
        // 닉네임만 쓰면 짧은 한글이 truncate에 잘려 오인독됨 → 법률명(name)을 1줄로.
        const name = data.name?.trim() || data.nickname?.trim() || '사용자';
        const position = data.position?.name?.trim() || data.position_name?.trim() || null;
        setUserName(name);
        setUserPosition(position);
        setUserLabel(position ? `${name} ${position}` : name);
      } catch {
        if (!cancelled) {
          setUserName('로그인 필요');
          setUserPosition(null);
          setUserLabel('로그인 필요');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 곡 라이브러리 URL의 q와 상단 검색 초안을 맞춘다.
  useEffect(() => {
    if (!location.pathname.startsWith('/worship/songs')) return;
    const q = new URLSearchParams(location.search).get('q') ?? '';
    setSearchDraft(q);
  }, [location.pathname, location.search]);

  function submitSongSearch(event: FormEvent) {
    event.preventDefault();
    const q = searchDraft.trim();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    navigate(q ? `/worship/songs?${params.toString()}` : '/worship/songs');
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-worship-item-border bg-worship-hero px-3 backdrop-blur-sm lg:px-5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="lg:hidden"
        onClick={onOpenMobile}
        aria-label="메뉴 열기"
      >
        <Menu className="size-5" aria-hidden />
        <span>메뉴</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="hidden size-9 px-0 lg:inline-flex"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
        aria-pressed={collapsed}
      >
        {collapsed ? (
          <PanelLeftOpen className="size-5" aria-hidden />
        ) : (
          <PanelLeftClose className="size-5" aria-hidden />
        )}
      </Button>

      <nav aria-label="현재 위치" className="min-w-0 flex-1">
        <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1">
                {index > 0 ? (
                  <span className="text-muted-foreground" aria-hidden>
                    /
                  </span>
                ) : null}
                {last || !crumb.to ? (
                  <span
                    className={cn(
                      'truncate font-medium',
                      last ? 'text-foreground' : 'text-muted-foreground',
                    )}
                    aria-current={last ? 'page' : undefined}
                  >
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    to={crumb.to}
                    className="truncate text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <form
        role="search"
        aria-label="곡 검색"
        className="hidden min-w-0 items-center gap-2 md:flex"
        onSubmit={submitSongSearch}
      >
        <SearchInput
          name="q"
          id="worship-shell-song-search"
          containerClassName="w-56 lg:w-72"
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          placeholder="곡 검색…"
          aria-label="곡 제목·아티스트 검색"
        />
        <Button type="submit" size="sm" variant="secondary">
          검색
        </Button>
      </form>

      <Link
        to="/me"
        title={userLabel}
        aria-label={userLabel}
        className={cn(
          'hidden max-w-[13rem] items-baseline gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 sm:inline-flex',
          'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        )}
      >
        <span className="truncate text-xs font-semibold text-foreground">
          {truncateLabel(userName, 12)}
        </span>
        {userPosition ? (
          <>
            <span className="shrink-0 text-[11px] text-muted-foreground" aria-hidden>
              ·
            </span>
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {truncateLabel(userPosition, 8)}
            </span>
          </>
        ) : null}
      </Link>
    </header>
  );
}

/** 긴 이름·직책은 말줄임. title/aria-label에는 전체 문자열을 둔다. */
function truncateLabel(value: string, maxChars: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars)}…`;
}

function useWorshipBreadcrumbs(): Crumb[] {
  const { pathname } = useLocation();
  const params = useParams();
  const crumbs: Crumb[] = [{ label: '예배', to: '/worship' }];

  if (pathname === '/worship' || pathname === '/worship/') {
    crumbs.push({ label: '홈' });
    return crumbs;
  }

  if (pathname.startsWith('/worship/songs')) {
    crumbs.push({ label: '곡 라이브러리' });
    return crumbs;
  }

  if (pathname.startsWith('/worship/manage/praises')) {
    crumbs.push({ label: '찬양팀 관리' });
    return crumbs;
  }

  if (pathname.startsWith('/worship/manage/choirs')) {
    crumbs.push({ label: '성가대 관리' });
    return crumbs;
  }

  if (pathname.startsWith('/worship/praises/') && params.id) {
    const org = PRAISES.find((item) => item.id === params.id);
    const base = `/worship/praises/${params.id}`;
    crumbs.push({ label: org?.name ?? '찬양팀', to: base });
    appendOrgTail(crumbs, pathname, base, params.setlistId, params.lineupId, params.practiceRoomId);
    return crumbs;
  }

  if (pathname.startsWith('/worship/choirs/') && params.id) {
    const org = CHOIRS.find((item) => item.id === params.id);
    const base = `/worship/choirs/${params.id}`;
    crumbs.push({ label: org?.name ?? '성가대', to: base });
    appendOrgTail(crumbs, pathname, base, params.setlistId, params.lineupId, params.practiceRoomId);
    return crumbs;
  }

  crumbs.push({ label: '페이지' });
  return crumbs;
}

function appendOrgTail(
  crumbs: Crumb[],
  pathname: string,
  base: string,
  setlistId?: string,
  lineupId?: string,
  practiceRoomId?: string,
) {
  if (pathname.includes('/setlists')) {
    crumbs.push({ label: '콘티', to: `${base}/setlists` });
    if (pathname.endsWith('/new')) {
      crumbs.push({ label: '새로 만들기' });
    } else if (setlistId) {
      crumbs.push({ label: '워크스페이스' });
    }
    return;
  }
  if (pathname.includes('/lineups')) {
    crumbs.push({ label: '편성', to: `${base}/lineups` });
    if (lineupId) crumbs.push({ label: '상세' });
    return;
  }
  if (pathname.includes('/members')) {
    crumbs.push({ label: '구성원' });
    return;
  }
  if (pathname.includes('/practice/') && practiceRoomId) {
    crumbs.push({ label: '연습방' });
  }
}

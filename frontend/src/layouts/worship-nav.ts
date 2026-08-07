import { CHOIRS, PRAISES } from '@/features/worship/worship-fixtures';

/** Worship 사이드바·브레드크럼용 정보구조. 실제 라우트·화면목록만 근거로 둔다. */

export type WorshipCrumb = { label: string; to?: string };

export function teamChildren(kind: 'praise' | 'choir', id: string) {
  const base = kind === 'praise' ? `/worship/praises/${id}` : `/worship/choirs/${id}`;
  return [
    { to: base, label: '개요', end: true },
    { to: `${base}/setlists`, label: '콘티', end: false },
    { to: `${base}/lineups`, label: '편성', end: false },
    { to: `${base}/members`, label: '구성원', end: false },
  ] as const;
}

export function buildWorshipCrumbs(pathname: string): WorshipCrumb[] {
  const crumbs: WorshipCrumb[] = [{ label: 'Worship', to: '/worship' }];
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  // ['worship', ...]
  if (parts[0] !== 'worship') return crumbs;
  if (parts.length === 1) {
    crumbs.push({ label: '홈' });
    return crumbs;
  }

  if (parts[1] === 'songs') {
    crumbs.push({ label: '곡 라이브러리' });
    return crumbs;
  }

  if (parts[1] === 'manage') {
    crumbs.push({ label: '관리', to: '/worship/manage/praises' });
    if (parts[2] === 'praises') crumbs.push({ label: '찬양팀' });
    else if (parts[2] === 'choirs') crumbs.push({ label: '성가대' });
    return crumbs;
  }

  if (parts[1] === 'praises' && parts[2]) {
    const org = PRAISES.find((p) => p.id === parts[2]);
    crumbs.push({ label: '찬양팀', to: '/worship/manage/praises' });
    crumbs.push({ label: org?.name ?? '팀', to: `/worship/praises/${parts[2]}` });
    appendOrgTail(crumbs, parts.slice(3), `/worship/praises/${parts[2]}`);
    return crumbs;
  }

  if (parts[1] === 'choirs' && parts[2]) {
    const org = CHOIRS.find((c) => c.id === parts[2]);
    crumbs.push({ label: '성가대', to: '/worship/manage/choirs' });
    crumbs.push({ label: org?.name ?? '팀', to: `/worship/choirs/${parts[2]}` });
    appendOrgTail(crumbs, parts.slice(3), `/worship/choirs/${parts[2]}`);
    return crumbs;
  }

  return crumbs;
}

function appendOrgTail(crumbs: WorshipCrumb[], tail: string[], orgBase: string) {
  if (tail.length === 0) {
    crumbs.push({ label: '개요' });
    return;
  }
  const [section, id, ...rest] = tail;
  if (section === 'setlists') {
    crumbs.push({ label: '콘티', to: `${orgBase}/setlists` });
    if (id === 'new') crumbs.push({ label: '새 콘티' });
    else if (id) crumbs.push({ label: '워크스페이스' });
    return;
  }
  if (section === 'lineups') {
    crumbs.push({ label: '편성', to: `${orgBase}/lineups` });
    if (id) crumbs.push({ label: '편성 상세' });
    return;
  }
  if (section === 'members') {
    crumbs.push({ label: '구성원' });
    return;
  }
  if (section === 'practice') {
    crumbs.push({ label: '연습방' });
    if (id) crumbs.push({ label: id });
    return;
  }
  if (rest.length || id) crumbs.push({ label: section });
}

export function pathMatches(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to || pathname === `${to}/`;
  return pathname === to || pathname.startsWith(`${to}/`);
}

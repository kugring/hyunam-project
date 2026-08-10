/**
 * 배선 검증 — P9 완료 기준 "미연결 버튼·죽은 라우트 0개"를 기계로 센다.
 *
 * 왜 필요한가: 연습방은 라우트가 있는데 **아무 화면도 링크하지 않아** URL을 직접 쳐야만
 * 들어갈 수 있었다. tsc·라우트 검증·렌더 대비 전부 통과하는 상태였다 — 화면이 존재하고
 * 렌더도 되니까. "갈 길이 없다"는 건 그 셋 중 어느 것도 보지 않는 축이다.
 *
 * 죽은 라우트는 **실패**시킨다. 만들어 놓고 닿지 못하는 화면은 없는 것과 같다.
 * 미연결 버튼(toast 스텁)은 **늘어나면 실패**시킨다 — 남은 P7 작업량이라 0이 목표지만
 * 지금 0을 요구하면 게이트가 상시 빨갛고, 그러면 아무도 안 본다.
 *
 * 실행: npm run verify:wiring
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const ROUTES = join(SRC, 'app', 'routes.tsx');

/**
 * 지금 남은 미연결 버튼 수. **줄이는 방향으로만 고친다.**
 * 늘리려면 그게 왜 필요한지 지시서에 먼저 적는다.
 *
 * 줄일 때마다 이 숫자도 함께 내린다 — 안 내리면 다시 늘어나도 잡히지 않는다.
 * 지난 이력: 12(최초) → 카페지기 5화면·직책 관리를 연결해 6 → 교회 관리 6화면을 연결해 0.
 *
 * 0이 되었으니 이제 이 게이트는 **새로 생기는 미연결 버튼을 막는다.** 쓰기 라우트가
 * 없어서 못 붙이는 화면(주보·자료실·갤러리 등록)은 버튼을 없애고 그 사실을 화면에
 * 적었다 — 누르면 "나중에 됩니다" 하는 버튼을 남기는 쪽이 예산을 쓰는 것보다 나쁘다.
 */
const STUB_BUDGET = 0;

/** 링크가 없어도 되는 경로. 이유를 함께 적는다. */
const REACHABLE_WITHOUT_LINK = new Map<string, string>([
  ['/', '루트 리다이렉트'],
  ['/login', '비로그인 진입점'],
  ['/auth/callback', 'OAuth 공급자가 302로 보낸다'],
  ['/403', 'Guard가 보낸다'],
  ['/404', '매칭 실패 시'],
  ['/error', '오류 경계가 보낸다'],
  ['/account-deleted', '삭제된 계정 로그인 시'],
  ['/dev', '개발 전용'],
  ['/jraum/keeper/login', '카페지기 미인증 시 보낸다'],
  /*
   * 키오스크 구 경로. 흐름을 `/jraum/start`와 `/jraum/menu` + 모달로 합치면서 남긴
   * 리다이렉트 대상이다(연결표 §5) — 북마크한 사람이 빈 화면을 보지 않게 한다.
   */
  ['/jraum/payment', '구 경로 → start'],
  ['/jraum/pin', '구 경로 → start'],
  ['/jraum/cart', '구 경로 → menu'],
  ['/jraum/charge', '구 경로 → menu + 모달'],
  ['/jraum/review', '구 경로 → menu + 모달'],
  ['/jraum/processing', '구 경로 → menu + 모달'],
  ['/jraum/complete', '구 경로 → menu + 모달'],
  ['/jraum/cash-request/:id', '구 경로 → menu + 모달'],
]);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(entry) && !/\.(test|spec)\.tsx?$/.test(entry) ? [full] : [];
  });
}

const files = walk(SRC);
const sources = new Map(files.map((file) => [file, readFileSync(file, 'utf8')]));
const routerSource = sources.get(ROUTES) ?? '';

/** 라우터가 선언한 절대 경로. `verify-routes`와 같은 방식으로 중첩을 편다. */
function routePaths(src: string): string[] {
  const paths: string[] = [];
  const parents: string[] = [];
  let depth = 0;
  const stack: string[] = [];

  for (const line of src.split(/\r?\n/)) {
    const opens = (line.match(/\[/g) ?? []).length;
    const closes = (line.match(/]/g) ?? []).length;
    const openChildren = /children:\s*\[/.test(line);
    const match = line.match(/path:\s*['"]([^'"]+)['"]/);

    if (match && match[1] !== '*') {
      const parent = parents[parents.length - 1] ?? '';
      const abs = match[1].startsWith('/')
        ? match[1]
        : `${parent.replace(/\/$/, '')}/${match[1]}`.replace(/\/{2,}/g, '/');
      paths.push(abs);
      stack[depth] = abs;
    }
    if (/index:\s*true/.test(line)) paths.push(parents[parents.length - 1] ?? '/');

    if (openChildren) {
      parents.push(stack[depth] ?? parents[parents.length - 1] ?? '');
      depth += 1;
    } else if (closes > opens) {
      for (let i = 0; i < closes - opens && depth > 0; i += 1) {
        depth -= 1;
        parents.pop();
      }
    }
  }
  return [...new Set(paths)];
}

/** 파라미터를 지운 형태로 비교한다. `/worship/songs/:songId` ↔ `/worship/songs/${id}` */
function shape(path: string): string {
  return path
    .replace(/:[A-Za-z_][A-Za-z0-9_]*/g, '*')
    .replace(/\$\{[^}]*\}/g, '*')
    .replace(/\/$/, '');
}

const declared = routePaths(routerSource);

/** 코드 어디서든 이동 대상으로 쓰인 경로. Link·navigate·redirect를 모두 본다. */
const linked = new Set<string>();
for (const [file, text] of sources) {
  if (file === ROUTES) continue;
  for (const match of text.matchAll(/(?:to|href|path)=\{?["'`]([^"'`]+)["'`]/g)) {
    if (match[1].startsWith('/')) linked.add(shape(match[1]));
  }
  for (const match of text.matchAll(/navigate\(\s*[`'"]([^`'"]+)[`'"]/g)) {
    if (match[1].startsWith('/')) linked.add(shape(match[1]));
  }
  for (const match of text.matchAll(/to=\{`([^`]+)`\}/g)) {
    if (match[1].startsWith('/')) linked.add(shape(match[1]));
  }
  /*
   * 내비게이션은 JSX보다 **설정 배열**로 더 많이 산다 — `{ to: '/church/manage', label: '관리' }`.
   * 이걸 빼면 레이아웃 nav로만 닿는 화면이 전부 죽은 것처럼 보인다.
   */
  for (const match of text.matchAll(/(?:to|href|path)\s*:\s*[`'"]([^`'"]+)[`'"]/g)) {
    if (match[1].startsWith('/')) linked.add(shape(match[1]));
  }
}

/**
 * 상세 화면은 목록이 **변수로** 링크하는 일이 많다 — `to={`${basePath}/${item.id}`}`.
 * 접두사가 prop이면 정적으로 읽을 수 없어 전부 죽은 것처럼 보인다.
 *
 * 그래서 파라미터가 있는 경로는 **부모가 닿으면 닿은 것으로 본다.** 링크된 목록이
 * 자기 상세를 링크하지 않는 경우는 드물고, 오탐으로 게이트가 자주 빨개지면 아무도
 * 안 보게 된다 — 그게 더 비싸다.
 */
function reachable(path: string): boolean {
  if (linked.has(shape(path))) return true;
  if (!path.includes('/:')) return false;
  const parent = path.slice(0, path.lastIndexOf('/:'));
  return parent !== '' && linked.has(shape(parent));
}

const dead = declared
  .filter((path) => !REACHABLE_WITHOUT_LINK.has(path))
  .filter((path) => !reachable(path));

/** 화면에 있지만 아무 일도 하지 않는 버튼. */
const stubs: string[] = [];
for (const [file, text] of sources) {
  for (const match of text.matchAll(/toast\.message\(\s*[`'"]([^`'"]+)/g)) {
    stubs.push(`${relative(ROOT, file)} — ${match[1]}`);
  }
}

const problems: string[] = [];

if (dead.length > 0) {
  problems.push(
    `닿을 수 없는 라우트 ${dead.length}건 — 어느 화면도 링크하지 않는다:\n` +
      dead.map((path) => `    - ${path}`).join('\n'),
  );
}

if (stubs.length > STUB_BUDGET) {
  problems.push(
    `미연결 버튼이 ${stubs.length}건으로 늘었다 (허용 ${STUB_BUDGET}). 줄이는 방향으로만 고친다:\n` +
      stubs.map((stub) => `    - ${stub}`).join('\n'),
  );
}

if (problems.length > 0) {
  console.error('배선 검증 실패\n');
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}

console.log(
  `배선 검증 통과: 라우트 ${declared.length}개 모두 닿을 수 있음 · ` +
    `미연결 버튼 ${stubs.length}/${STUB_BUDGET}건 (P7 잔여)`,
);

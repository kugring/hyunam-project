/**
 * 화면목록 경로 ↔ routes.tsx 대조.
 * React 트리를 import하지 않고 path 문자열만 파싱한다.
 *
 * 실행: npm run verify:routes
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const REPO = join(ROOT, '..');
const DOC = join(REPO, 'docs', '현암교회-화면목록.md');
const ROUTES = join(ROOT, 'src', 'app', 'routes.tsx');

function normalize(path: string): string {
  return path
    .replace(/:[A-Za-z_][A-Za-z0-9_]*/g, ':param')
    .replace(/\/{2,}/g, '/')
    .replace(/\/$/, '') || '/';
}

function extractDocPaths(md: string): string[] {
  const paths: string[] = [];
  /** `.../` 가 붙는 섹션 루트. absolute path를 볼 때만 갱신한다. */
  let sectionBase = '';
  /** `/:id/edit` 축약용 — 직전 absolute */
  let lastAbsolute = '';

  for (const match of md.matchAll(/`([^`]+)`/g)) {
    const token = match[1].trim();
    if (!token.includes('/') && !token.startsWith('...')) continue;
    if (/^[A-Za-z][A-Za-z0-9_]*$/.test(token)) continue;

    for (const part of token.split(',').map((s) => s.trim()).filter(Boolean)) {
      let path = part;
      if (path.startsWith('.../')) {
        if (!sectionBase) continue;
        path = `${sectionBase.replace(/\/$/, '')}/${path.slice(4)}`;
      } else if (path.startsWith('/:')) {
        if (!lastAbsolute) continue;
        path = `${lastAbsolute.replace(/\/[^/]+$/, '')}${path}`;
      } else if (!path.startsWith('/')) {
        continue;
      } else {
        sectionBase = path;
        lastAbsolute = path;
      }

      path = path.replace(/\/{2,}/g, '/');
      paths.push(path);
    }
  }

  return [...new Set(paths)];
}

/**
 * routes.tsx의 `path: '...'` 와 중첩 children을 스택으로 풀어 absolute path를 만든다.
 * JSX는 무시하고 path 리터럴·`children: [` / `]` 깊이만 추적한다.
 */
function extractRoutePaths(src: string): string[] {
  const paths: string[] = [];
  const stack: string[] = [];
  const lines = src.split(/\r?\n/);
  let depth = 0;
  const depthParent: string[] = [];

  for (const line of lines) {
    const openChildren = /children:\s*\[/.test(line);
    const pathMatch = line.match(/path:\s*['"]([^'"]+)['"]/);
    const indexMatch = /index:\s*true/.test(line);
    const closes = (line.match(/]/g) ?? []).length;
    const opens = (line.match(/\[/g) ?? []).length;

    if (pathMatch) {
      const seg = pathMatch[1];
      if (seg !== '*') {
        const parent = depthParent[depthParent.length - 1] ?? '';
        const abs = seg.startsWith('/')
          ? seg
          : `${parent.replace(/\/$/, '')}/${seg}`.replace(/\/{2,}/g, '/');
        paths.push(abs || '/');
        stack[depth] = abs;
      }
    }

    if (indexMatch) {
      const parent = depthParent[depthParent.length - 1] ?? '/';
      paths.push(parent || '/');
    }

    if (openChildren) {
      const parentPath = stack[depth] ?? depthParent[depthParent.length - 1] ?? '';
      depthParent.push(parentPath);
      depth += 1;
    }

    if (!openChildren && closes > opens) {
      for (let i = 0; i < closes - opens; i++) {
        if (depth > 0) {
          depth -= 1;
          depthParent.pop();
        }
      }
    }
  }

  return [...new Set(paths)];
}

const docPaths = extractDocPaths(readFileSync(DOC, 'utf8'));
const routePaths = extractRoutePaths(readFileSync(ROUTES, 'utf8')).filter(
  (p) => p !== '/dev' && p !== '/',
);

const routeNorm = new Set(routePaths.map(normalize));
const missing: string[] = [];

for (const doc of docPaths) {
  if (!routeNorm.has(normalize(doc))) missing.push(doc);
}

if (missing.length) {
  console.error(`화면목록 경로가 라우터에 없습니다 (${missing.length}건):`);
  for (const p of missing) console.error(`  - ${p}`);
  console.error('\n라우터에 있는 경로 샘플:');
  for (const p of routePaths.slice(0, 20)) console.error(`  · ${p}`);
  process.exit(1);
}

console.log(
  `라우트 검증 통과: 화면목록 ${docPaths.length}경로 ⊆ 라우터 ${routePaths.length}경로 (정규화 대조)`,
);

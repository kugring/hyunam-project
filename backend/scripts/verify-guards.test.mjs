import assert from 'node:assert/strict';
import test from 'node:test';

import { parseGuardSpecification, verifyGuardContract } from './verify-guards.mjs';

const markdown = `
## API

| Method | Path | 설명 | 권한 |
|---|---|---|---|
| POST | \`/worship/praises\` | 생성 | \`OrganizationScopeGuard(ORG_MANAGE, GLOBAL)\` |
| GET | \`/worship/praises/:id\` | 상세 | PraiseAccessGuard |

---

## 12. Guard 요약

| Guard | 검증 |
|---|---|
| \`OrganizationScopeGuard\` | 조직 scope |
| \`PraiseAccessGuard\` | 구성원 |

---
`;

const source = `
class OrganizationScopeGuard {}
class PraiseAccessGuard {}

@Controller('worship')
class PraiseController {
  @Post('praises')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationScope('ORG_MANAGE', 'GLOBAL')
  create() {}

  @Get('praises/:id')
  @UseGuards(PraiseAccessGuard)
  findOne() {}
}
`;

test('Guard 요약과 명시적 API Guard 계약을 파싱한다', () => {
  const result = parseGuardSpecification(markdown);
  assert.deepEqual([...result.guards], ['OrganizationScopeGuard', 'PraiseAccessGuard']);
  assert.equal(result.routes.length, 2);
  assert.deepEqual(result.routes[0].requirements[0], {
    name: 'OrganizationScopeGuard',
    args: ['ORG_MANAGE', 'GLOBAL'],
  });
});

test('Controller Guard와 scope metadata를 문서에 대조한다', () => {
  const result = verifyGuardContract(markdown, [{ path: 'praise.controller.ts', text: source }]);
  assert.deepEqual(result.issues, []);

  const withoutScope = source.replace("  @RequireOrganizationScope('ORG_MANAGE', 'GLOBAL')\n", '');
  const issues = verifyGuardContract(markdown, [
    { path: 'praise.controller.ts', text: withoutScope },
  ]).issues;
  assert.ok(issues.some((issue) => issue.startsWith('scope 불일치:')));
});

test('문서에 없는 Guard 클래스를 거부한다', () => {
  const issues = verifyGuardContract(markdown, [
    { path: 'praise.controller.ts', text: `${source}\nclass UnlistedGuard {}` },
  ]).issues;
  assert.ok(issues.includes('문서에 없는 Guard 클래스: UnlistedGuard'));
});

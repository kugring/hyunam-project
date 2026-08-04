import assert from 'node:assert/strict';
import test from 'node:test';

import { parseDataModelDocument, verifySchemaContract } from './verify-schema.mjs';

const markdown = `
# 데이터 모델

## 1. 공통 컬럼과 규칙

### 2.1 User

\`\`\`text
id BIGINT PK
name VARCHAR(100) NOT NULL
nickname VARCHAR(100)?
\`\`\`

### 2.2 Team·Membership

\`\`\`text
Team
- id BIGINT PK
- name VARCHAR(100)

Membership
- id BIGINT PK
- team_id BIGINT FK -> Team.id
- state ENUM(JOINED, LEFT)
\`\`\`
`;

const schema = `
enum MembershipState {
  JOINED
  LEFT
}

model User {
  id         BigInt   @id
  name       String
  nickname   String?
  created_at DateTime
  updated_at DateTime
  deleted_at DateTime?
}

model Team {
  id          BigInt       @id
  name        String
  memberships Membership[]
  created_at  DateTime
  updated_at  DateTime
  deleted_at  DateTime?
}

model Membership {
  id         BigInt          @id
  team_id    BigInt
  state      MembershipState
  team       Team            @relation(fields: [team_id], references: [id])
  created_at DateTime
  updated_at DateTime
  deleted_at DateTime?
}
`;

test('단일·복합 데이터모델 섹션과 공통 필드를 파싱한다', () => {
  const models = parseDataModelDocument(markdown);
  assert.deepEqual([...models.keys()], ['User', 'Team', 'Membership']);
  assert.deepEqual([...models.get('User').keys()], [
    'id',
    'name',
    'nickname',
    'created_at',
    'updated_at',
    'deleted_at',
  ]);
});

test('Prisma 물리 필드·nullable·enum을 문서 계약과 대조한다', () => {
  assert.deepEqual(verifySchemaContract(markdown, schema).issues, []);

  const broken = schema
    .replace('nickname   String?', 'nickname   String')
    .replace('  LEFT\n', '  REMOVED\n');
  const issues = verifySchemaContract(markdown, broken).issues;
  assert.ok(issues.some((issue) => issue.includes('nullable 불일치: User.nickname')));
  assert.ok(issues.some((issue) => issue.includes('enum 불일치: Membership.state')));
});

test('문서에 없는 모델과 필드를 거부한다', () => {
  const broken = `${schema}\nmodel Extra {\n  id BigInt @id\n}\n`.replace(
    '  name       String\n',
    '  name       String\n  leaked     String\n',
  );
  const issues = verifySchemaContract(markdown, broken).issues;
  assert.ok(issues.includes('문서에 없는 모델: Extra'));
  assert.ok(issues.includes('문서에 없는 필드: User.leaked'));
});

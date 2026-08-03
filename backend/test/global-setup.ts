import { execSync } from 'child_process';
import { config } from 'dotenv';

/**
 * 통합 테스트 시작 전 1회: hyunam_test DB에 스키마 동기화(db push).
 * db push는 DB가 없으면 생성 + 마이그레이션 히스토리 없이 스키마 반영 → 테스트에 적합.
 */
export default async function globalSetup(): Promise<void> {
  config({ path: '.env.test' });
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('.env.test의 DATABASE_URL이 필요합니다');
  execSync('npx prisma db push --skip-generate --accept-data-loss', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}

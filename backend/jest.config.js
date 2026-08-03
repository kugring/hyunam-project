/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testMatch: ['**/*.spec.ts'],
  setupFiles: ['<rootDir>/test/load-env.ts'],
  globalSetup: '<rootDir>/test/global-setup.ts',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // 통합 테스트는 실제 DB 트랜잭션이라 여유롭게
  testTimeout: 20000,
  // 모든 스펙이 단일 hyunam_test DB를 공유하므로 직렬 실행(파일 간 데이터 레이스 방지)
  maxWorkers: 1,
};

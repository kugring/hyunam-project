export * from './access';
export * from './availability';
export * from './comments';
export * from './lineups';
export * from './practice';
export * from './praises';
export * from './setlists';
export * from './songs';
export * from './teams';
export { WorshipDomainErrorRegistration } from './worship-domain-errors';
export { WorshipModule } from './worship.module';

/**
 * 팀 열람 판정은 `common/worship-access`에 둔다.
 *
 * `common/files`와 `common/realtime`이 이 판정을 쓰기 때문에 워십 모듈에 두면
 * common -> worship 방향 의존이 생긴다. 재설계 전 코드가 그랬고, W-01에서 뒤집었다.
 */
export { canAccessWorshipTeam, WORSHIP_READ_POSITION_LEVEL } from '@/common/worship-access';

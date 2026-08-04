import { WorshipError } from '../shared';

/** 연습방 집합체 불변식 위반이다. XOR 원본, 조직 불일치, 빈 콘티 등이 여기 해당한다. */
export class PracticeInvariantError extends WorshipError {
  readonly code = 'PRACTICE_INVARIANT_VIOLATION';
}

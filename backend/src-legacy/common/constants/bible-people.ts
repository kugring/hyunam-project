/**
 * 게스트 호출명용 성경 인물 (레거시 common/BiblePeople.java 채택, 결정 19A).
 * 동시 대기 중인 게스트 주문의 call_name과 겹치지 않도록 배정한다(정책 §2.5).
 */
export const BIBLE_PEOPLE = [
  '아브라함',
  '모세',
  '다윗',
  '이사야',
  '엘리야',
  '마리아',
  '바울',
  '노아',
  '삼손',
  '솔로몬',
] as const;

/**
 * 현재 사용 중(대기)인 이름을 제외하고 랜덤 배정. 전부 소진되면 접미사로 유일성 확보.
 * @param inUse 이미 대기 중인 call_name 목록
 */
export function pickCallName(inUse: string[]): string {
  const remaining = BIBLE_PEOPLE.filter((p) => !inUse.includes(p));
  if (remaining.length > 0) {
    return remaining[Math.floor(Math.random() * remaining.length)];
  }
  // 폴백: 소진 시 접미사 부여 (예: 솔로몬-2)
  const base = BIBLE_PEOPLE[Math.floor(Math.random() * BIBLE_PEOPLE.length)];
  let n = 2;
  while (inUse.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

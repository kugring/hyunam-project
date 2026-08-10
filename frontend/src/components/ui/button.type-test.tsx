import { Button } from '@/components/ui/button';

/*
 * 타입 계약 회귀 테스트
 *
 * 실행 파일이 아니라 `tsc -b`가 검사하는 계약이다.
 * `@ts-expect-error`는 "여기서 반드시 타입 오류가 나야 한다"는 뜻이므로,
 * 누군가 제약을 풀면 오류가 사라지고 이 파일이 빌드를 깨뜨린다.
 *
 * 지키는 규칙: solid 배경(primary·destructive) 위 라벨은 대비가 3.0~3.7이라
 * 대형 텍스트 기준에서만 성립한다 (현암교회-디자인토큰.md §2.5).
 * 따라서 solid variant에 `sm`을 줄 수 없다.
 */

export const allowed = (
  <>
    <Button size="md">기본</Button>
    <Button size="lg">큰 버튼</Button>
    <Button variant="primary" size="lg">
      포인트 결제
    </Button>
    <Button variant="destructive" size="md">
      주문 취소
    </Button>
    {/* solid가 아닌 variant는 sm을 쓸 수 있다 */}
    <Button variant="ghost" size="sm">
      더보기
    </Button>
    <Button variant="outline" size="sm">
      필터
    </Button>
  </>
);

export const rejected = (
  <>
    {/* @ts-expect-error solid variant는 sm을 받지 않는다 (기본 variant = primary) */}
    <Button size="sm">작은 주요 버튼</Button>
    {/* @ts-expect-error solid variant는 sm을 받지 않는다 */}
    <Button variant="primary" size="sm">
      작은 주요 버튼
    </Button>
    {/* @ts-expect-error solid variant는 sm을 받지 않는다 */}
    <Button variant="destructive" size="sm">
      작은 삭제 버튼
    </Button>
  </>
);

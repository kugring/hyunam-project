import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/*
 * CafeAccountForm — 시안 ⑦의 회원 등록 모달을 모델에 맞게 다시 짠 것
 *
 * ⚠️ 시안과 다른 점 두 가지. 둘 다 의도적이다.
 *
 * 1. 포인트 입력란이 없다.
 *    포인트는 CafeAccount가 소유하고 불변 복식 원장이 단일 진실 원천이다.
 *    폼에서 잔액을 직접 쓰면 원장을 우회하게 되어 대사가 깨진다.
 *    충전은 별도의 PointChargePanel에서 원장 거래로 처리한다.
 *    (현암교회-디자인UX검토.md §3 "User 포인트 직접 수정 UI가 없다")
 *
 * 2. "회원 번호"가 없다.
 *    User 모델에 대응 필드가 없다. 필요하면 데이터모델을 먼저 정하고 추가한다.
 *
 * User는 이름·닉네임·이메일·전화번호·직책만 가지며 별도 상태 enum이 없다.
 * PIN과 카페지기 여부는 User가 아니라 CafeAccount가 소유한다.
 */

export type CafeAccountFormValue = {
  name: string;
  nickname: string;
  email: string;
  phoneNumber: string;
  positionId: string;
  /** CafeAccount가 소유하는 값 */
  pin: string;
  isBarista: boolean;
};

export type Position = { id: string; label: string };

export function CafeAccountForm({
  value,
  onChange,
  positions,
  errors,
}: {
  value: CafeAccountFormValue;
  onChange: (next: CafeAccountFormValue) => void;
  positions: Position[];
  errors?: Partial<Record<keyof CafeAccountFormValue, string>>;
}) {
  const set = <K extends keyof CafeAccountFormValue>(key: K, next: CafeAccountFormValue[K]) =>
    onChange({ ...value, [key]: next });

  const field = (key: keyof CafeAccountFormValue, label: string, node: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`account-${key}`} className="text-sm text-muted-foreground">
        {label}
      </label>
      {node}
      {errors?.[key] && (
        <p id={`account-${key}-error`} role="alert" className="text-sm text-destructive-text">
          {errors[key]}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-4">
        <legend className="pb-2 text-base font-semibold">성도 정보</legend>

        {field(
          'name',
          '이름',
          <Input
            id="account-name"
            value={value.name}
            invalid={!!errors?.name}
            aria-describedby={errors?.name ? 'account-name-error' : undefined}
            onChange={(e) => set('name', e.target.value)}
          />,
        )}

        {field(
          'nickname',
          '닉네임',
          <Input id="account-nickname" value={value.nickname} onChange={(e) => set('nickname', e.target.value)} />,
        )}

        {field(
          'email',
          '이메일',
          <Input
            id="account-email"
            type="email"
            value={value.email}
            invalid={!!errors?.email}
            aria-describedby={errors?.email ? 'account-email-error' : undefined}
            onChange={(e) => set('email', e.target.value)}
          />,
        )}

        {field(
          'phoneNumber',
          '전화번호',
          <Input
            id="account-phoneNumber"
            type="tel"
            value={value.phoneNumber}
            onChange={(e) => set('phoneNumber', e.target.value)}
          />,
        )}

        {field(
          'positionId',
          '직책',
          <Select value={value.positionId} onValueChange={(v) => set('positionId', v)}>
            <SelectTrigger id="account-positionId">
              <SelectValue placeholder="직책 선택" />
            </SelectTrigger>
            <SelectContent>
              {positions.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>,
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="pb-2 text-base font-semibold">카페 계정</legend>

        {field(
          'pin',
          'PIN (키오스크 포인트 결제용)',
          <Input
            id="account-pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={value.pin}
            invalid={!!errors?.pin}
            aria-describedby={errors?.pin ? 'account-pin-error' : undefined}
            onChange={(e) => set('pin', e.target.value.replace(/\D/g, ''))}
          />,
        )}

        <div className="flex items-center gap-3">
          <Checkbox
            id="account-isBarista"
            checked={value.isBarista}
            onCheckedChange={(c) => set('isBarista', c === true)}
          />
          <label htmlFor="account-isBarista" className="text-base">
            카페지기 권한 부여
          </label>
        </div>

        <p className="rounded-md border border-border bg-muted p-3 text-sm text-muted-foreground">
          포인트 잔액은 이 화면에서 수정할 수 없습니다. 충전과 차감은 원장 거래로만 기록되며 포인트 충전 화면에서 처리합니다.
        </p>
      </fieldset>
    </div>
  );
}

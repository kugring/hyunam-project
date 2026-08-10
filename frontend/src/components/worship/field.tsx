import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * 폼 한 칸.
 *
 * 라벨·입력·도움말의 간격과 순서를 한 군데서 정한다. 화면마다 손으로 쓰면 어떤 폼은
 * 라벨이 `mb-1`, 어떤 폼은 `mb-2`가 되고, "선택" 표시를 붙이는 방식도 제각각이 된다 —
 * 폼이 여러 화면에 흩어져 있을수록 그 어긋남이 눈에 띈다.
 *
 * `id`를 만들어 라벨과 이어 준다. 호출부가 문자열 id를 짓다 보면 같은 화면에 두 번
 * 나타나는 폼(곡마다 붙는 진행표 입력 같은)에서 id가 겹친다.
 */
export function Field({
  label,
  hint,
  optional,
  children,
  className,
}: {
  label: string;
  /** 입력 아래 한 줄. 왜 필요한지 또는 무엇이 들어가는지. */
  hint?: ReactNode;
  optional?: boolean;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted-foreground">선택</span>}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** 나란히 놓는 칸들. 좁아지면 자동으로 쌓인다. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-4 [&>*]:min-w-36 [&>*]:flex-1">{children}</div>;
}

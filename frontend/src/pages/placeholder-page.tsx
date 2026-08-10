import { useLocation } from 'react-router-dom';

type PlaceholderPageProps = {
  title: string;
  /** 사이트·채널 라벨 (구 shell). */
  channel: string;
};

/** P6 이전 제품 경로용 placeholder. 경로·제목만 보여 라우트 등록을 검증한다. */
export function PlaceholderPage({ title, channel }: PlaceholderPageProps) {
  const { pathname } = useLocation();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-6 font-sans">
      <p className="text-sm text-muted-foreground">{channel}</p>
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-base text-muted-foreground">
        경로 <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{pathname}</code>
      </p>
      <p className="text-base text-muted-foreground">화면 조립은 P6, API 연동은 P7에서 진행한다.</p>
    </div>
  );
}

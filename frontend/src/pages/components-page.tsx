import { useRef, useState } from 'react';
import { Section } from '@/pages/section';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  ColumnVisibilityMenu,
  type ColumnVisibilityOption,
} from '@/components/ui/column-visibility-menu';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column, type DataTableDensity } from '@/components/ui/data-table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FilterChip } from '@/components/ui/filter-chip';
import { ForbiddenState } from '@/components/ui/forbidden-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Skeleton, SkeletonStack } from '@/components/ui/skeleton';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ReadOnlyNotice } from '@/components/ui/read-only-notice';
import { SaveIndicator, type SaveState } from '@/components/ui/save-indicator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ViewerDialog } from '@/components/ui/viewer-dialog';
import { WizardDialog } from '@/components/ui/wizard-dialog';
import { WorkspaceLayout } from '@/layouts/workspace-layout';

type Row = { id: string; name: string; position: string; point: number };

const ROWS: Row[] = [
  { id: '1', name: '임재혁', position: '성도 · 청년부', point: 10000 },
  { id: '2', name: '김민서', position: '성도 · 청년부', point: 92000 },
  { id: '3', name: '홍길동', position: '집사 · 찬양팀', point: 12500 },
];

const COLUMNS: Column<Row>[] = [
  { key: 'name', header: '이름', render: (r) => r.name },
  { key: 'position', header: '직책 · 소속', render: (r) => <span className="text-muted-foreground">{r.position}</span> },
  { key: 'point', header: '포인트', numeric: true, render: (r) => r.point.toLocaleString('ko-KR') },
];

/* 확장 데모용 컬럼 — 이름은 alwaysVisible, 동작 열은 visibilityLabel로 이름을 따로 준다. */
const EXT_COLUMNS: Column<Row>[] = [
  { key: 'name', header: '이름', alwaysVisible: true, render: (r) => r.name },
  {
    key: 'position',
    header: '직책 · 소속',
    render: (r) => <span className="text-muted-foreground">{r.position}</span>,
  },
  { key: 'point', header: '포인트', numeric: true, render: (r) => r.point.toLocaleString('ko-KR') },
  {
    key: 'action',
    header: '동작',
    visibilityLabel: '행 동작 버튼',
    widthClassName: 'w-24',
    render: () => (
      <Button variant="ghost" size="sm">
        수정
      </Button>
    ),
  },
];

const VISIBILITY_OPTIONS: ColumnVisibilityOption[] = EXT_COLUMNS.map((col) => ({
  key: col.key,
  label: col.visibilityLabel ?? col.header,
  locked: col.alwaysVisible,
}));

const DENSITIES = ['기본', 'comfortable', 'compact'] as const;

export function ComponentsPage() {
  const [confirm, setConfirm] = useState(false);
  const [form, setForm] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [viewer, setViewer] = useState(false);
  const [checked, setChecked] = useState(true);
  const [switched, setSwitched] = useState(false);
  const [radio, setRadio] = useState('point');
  const [tableState, setTableState] = useState<'rows' | 'loading' | 'empty' | 'error'>('rows');
  const [hiddenCols, setHiddenCols] = useState<string[]>(['position']);
  const [density, setDensity] = useState<(typeof DENSITIES)[number]>('기본');
  const [extSearch, setExtSearch] = useState<string | null>('은혜');
  const [saveKind, setSaveKind] = useState<SaveState['kind']>('idle');
  const [metaCollapsed, setMetaCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const inspectorReturnRef = useRef<HTMLButtonElement>(null);

  const densityProp: DataTableDensity | undefined = density === '기본' ? undefined : density;

  const saveState: SaveState =
    saveKind === 'error'
      ? { kind: 'error', message: '저장하지 못했습니다', onRetry: () => setSaveKind('saving') }
      : saveKind === 'saved'
        ? { kind: 'saved', at: new Date() }
        : { kind: saveKind };

  return (
    <div className="flex flex-col gap-10">
      <Section title="Button" note="solid variant는 sm 크기를 타입에서 받지 못한다. md는 44px·18px, lg는 넓은 화면에서 56px·20px.">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg">포인트 결제</Button>
          <Button size="md">주문담기</Button>
          <Button variant="destructive" size="md">주문 취소</Button>
          <Button variant="secondary" size="md">이전</Button>
          <Button variant="outline" size="md">현금 결제</Button>
          <Button variant="ghost" size="sm">더보기</Button>
          <Button variant="link" size="sm">도움말</Button>
          <Button size="md" disabled>처리 중</Button>
        </div>
      </Section>

      <Section title="Badge" note="배지는 작은 글씨라 solid 배경을 쓰지 않는다.">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>대기</Badge>
          <Badge variant="brand">포인트 결제</Badge>
          <Badge variant="success">제공 완료</Badge>
          <Badge variant="warning">수납 대기</Badge>
          <Badge variant="info">차가움</Badge>
          <Badge variant="destructive">취소됨</Badge>
        </div>
      </Section>

      <Section
        title="상태 · 스켈레톤"
        note="dashed 카드 벽을 쓰지 않는다. 좌측 액센트 + 아이콘·문구. 목록 로딩은 SkeletonStack."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <EmptyState
            title="검색 결과가 없습니다"
            description="다른 키워드로 다시 찾아 보세요."
            action={
              <Button type="button" variant="outline" size="md">
                필터 초기화
              </Button>
            }
          />
          <ErrorState
            title="네트워크 오류"
            description="연결을 확인한 뒤 다시 시도해 주세요."
            action={
              <Button type="button" variant="destructive" size="md">
                다시 시도
              </Button>
            }
          />
          <ForbiddenState
            action={
              <Button type="button" variant="secondary" size="md">
                홈으로
              </Button>
            }
          />
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">Skeleton</p>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-20 w-full" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">SkeletonStack (목록 밀도)</p>
            <SkeletonStack rows={2} />
          </div>
        </div>
      </Section>

      <Section title="Card · Avatar · Separator">
        <div className="grid gap-3 md:grid-cols-2">
          <Card type="interactive" tabIndex={0}>
            <CardHeader>
              <CardTitle>Interactive</CardTitle>
              <CardDescription>hover · active · focus 상태를 가진다</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <Avatar size="sm"><AvatarFallback>임</AvatarFallback></Avatar>
              <Avatar size="md"><AvatarFallback>김</AvatarFallback></Avatar>
              <Avatar size="lg"><AvatarFallback>홍</AvatarFallback></Avatar>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Static</CardTitle>
              <CardDescription>상호작용이 없는 표시용</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <span className="text-base">위</span>
              <Separator />
              <span className="text-base">아래</span>
            </CardContent>
          </Card>
        </div>
      </Section>

      <Section title="Input · Select · Checkbox" note="오류는 색만으로 전달하지 않고 aria-invalid와 문구를 함께 쓴다.">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Input placeholder="예: 홍길동" />
            <Input placeholder="이미 사용 중인 이름" invalid aria-describedby="demo-error" />
            <p id="demo-error" className="text-sm text-destructive-text">이미 사용 중인 호출명입니다.</p>
          </div>
          <div className="flex flex-col gap-3">
            <Select>
              <SelectTrigger><SelectValue placeholder="직책 선택" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="member">성도</SelectItem>
                <SelectItem value="deacon">집사</SelectItem>
                <SelectItem value="pastor">목사</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-3">
              <Checkbox id="demo-check" checked={checked} onCheckedChange={(c) => setChecked(c === true)} />
              <label htmlFor="demo-check" className="text-base">카페지기 권한 부여</label>
            </div>
          </div>
        </div>
      </Section>

      <Section
        title="Tabs · ScrollArea"
        note="기본 md는 키오스크 치수(h-11 / lg:h-14)다. sm은 좁은 인스펙터용이다."
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">size=md (기본)</p>
            <Tabs defaultValue="coffee">
              <TabsList>
                <TabsTrigger value="coffee">커피</TabsTrigger>
                <TabsTrigger value="noncoffee">논커피</TabsTrigger>
                <TabsTrigger value="tea">차</TabsTrigger>
              </TabsList>
              <TabsContent value="coffee" className="pt-4">
                <ScrollArea className="h-40 rounded-md border border-border bg-card p-3">
                  <ul className="flex flex-col gap-2">
                    {Array.from({ length: 12 }, (_, i) => (
                      <li key={i} className="text-base">스크롤 항목 {i + 1}</li>
                    ))}
                  </ul>
                </ScrollArea>
              </TabsContent>
              <TabsContent value="noncoffee" className="pt-4 text-base text-muted-foreground">논커피 목록</TabsContent>
              <TabsContent value="tea" className="pt-4 text-base text-muted-foreground">차 목록</TabsContent>
            </Tabs>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">size=sm</p>
            <Tabs defaultValue="meta">
              <TabsList size="sm">
                <TabsTrigger size="sm" value="meta">메타</TabsTrigger>
                <TabsTrigger size="sm" value="detail">상세</TabsTrigger>
                <TabsTrigger size="sm" value="note">메모</TabsTrigger>
              </TabsList>
              <TabsContent value="meta" className="pt-3 text-sm text-muted-foreground">
                인스펙터 폭(약 384px)에 맞는 작은 탭이다.
              </TabsContent>
              <TabsContent value="detail" className="pt-3 text-sm text-muted-foreground">상세 패널</TabsContent>
              <TabsContent value="note" className="pt-3 text-sm text-muted-foreground">메모 패널</TabsContent>
            </Tabs>
          </div>
        </div>
      </Section>

      <Section
        title="SaveIndicator · ReadOnlyNotice"
        note="저장 상태는 색만으로 전달하지 않는다. 읽기 전용은 경고·오류 색을 쓰지 않는다."
      >
        <div className="flex flex-wrap gap-2">
          {(['idle', 'saving', 'saved', 'error'] as const).map((kind) => (
            <Button
              key={kind}
              variant={saveKind === kind ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setSaveKind(kind)}
            >
              {kind}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <SaveIndicator state={saveState} />
          <SaveIndicator state={saveState} variant="compact" />
        </div>
        <div className="flex flex-col gap-3">
          <ReadOnlyNotice
            variant="strip"
            reason="소속되지 않은 팀입니다."
            requirement="편집은 조직 관리 권한이 필요합니다."
          />
          <ReadOnlyNotice
            variant="block"
            reason="소속되지 않은 팀입니다."
            requirement="편집은 조직 관리 권한이 필요합니다."
          />
        </div>
      </Section>

      <Section
        title="T-WorkspaceTriPane"
        note="갤러리는 채널 셸 안이라 dvh 계산이 어긋난다. 고정 높이 래퍼로 독립 스크롤·접기·Sheet만 검수한다."
      >
        <div className="h-[32rem] overflow-hidden rounded-md border border-border">
          <WorkspaceLayout
            className="h-full"
            header={
              <div className="flex w-full items-center justify-between gap-3">
                <p className="text-base font-semibold">워크스페이스 데모</p>
                <div className="flex items-center gap-2">
                  <SaveIndicator state={{ kind: 'saved', at: new Date() }} variant="compact" />
                  <Button
                    ref={inspectorReturnRef}
                    variant="outline"
                    size="sm"
                    onClick={() => setInspectorOpen(true)}
                  >
                    인스펙터
                  </Button>
                </div>
              </div>
            }
            meta={
              <ul className="flex flex-col gap-2">
                {Array.from({ length: 36 }, (_, i) => (
                  <li key={i} className="text-sm text-muted-foreground">
                    메타 항목 {i + 1}
                  </li>
                ))}
              </ul>
            }
            metaRailLabel="메타"
            metaCollapsed={metaCollapsed}
            onMetaCollapsedChange={setMetaCollapsed}
            inspector={
              <div className="flex flex-col gap-3">
                <Tabs defaultValue="a">
                  <TabsList size="sm">
                    <TabsTrigger size="sm" value="a">정보</TabsTrigger>
                    <TabsTrigger size="sm" value="b">메모</TabsTrigger>
                  </TabsList>
                  <TabsContent value="a" className="pt-3">
                    <ul className="flex flex-col gap-2">
                      {Array.from({ length: 24 }, (_, i) => (
                        <li key={i} className="text-sm">인스펙터 행 {i + 1}</li>
                      ))}
                    </ul>
                  </TabsContent>
                  <TabsContent value="b" className="pt-3 text-sm text-muted-foreground">
                    메모 슬롯
                  </TabsContent>
                </Tabs>
              </div>
            }
            inspectorTitle="상세"
            inspectorOpen={inspectorOpen}
            onInspectorOpenChange={setInspectorOpen}
            inspectorReturnFocusRef={inspectorReturnRef}
          >
            <div className="p-4">
              <ReadOnlyNotice
                className="mb-4"
                reason="데모용 읽기 전용 배너입니다."
                requirement="실제 권한 판정은 호출측 pane이 담당합니다."
              />
              <ul className="flex flex-col gap-2">
                {Array.from({ length: 40 }, (_, i) => (
                  <li key={i} className="border-b border-border py-2 text-sm">
                    본문 행 {i + 1}
                  </li>
                ))}
              </ul>
            </div>
          </WorkspaceLayout>
        </div>
      </Section>

      <Section title="DataTable" note="loading · empty · error 세 상태를 props로 강제한다.">
        <div className="flex flex-wrap gap-2">
          {(['rows', 'loading', 'empty', 'error'] as const).map((s) => (
            <Button key={s} variant={tableState === s ? 'secondary' : 'outline'} size="sm" onClick={() => setTableState(s)}>
              {s}
            </Button>
          ))}
        </div>
        <DataTable
          caption="회원 목록"
          columns={COLUMNS}
          rows={tableState === 'rows' ? ROWS : []}
          rowKey={(r) => r.id}
          loading={tableState === 'loading'}
          error={tableState === 'error' ? '목록을 불러오지 못했습니다. 다시 시도해 주세요.' : null}
        />
      </Section>

      <Section
        title="DataTable 확장 · ColumnVisibilityMenu · FilterChip"
        note="확장 props는 전부 optional이라 기존 표 호출은 그대로 둔다. 밀도를 지정하지 않으면 기존 행 높이를 유지한다. 열 토글·밀도 전환·행 확장은 Tab과 Space/Enter만으로 조작된다. 잠긴 열은 체크된 채 disabled로 보인다."
      >
        <div className="flex flex-wrap items-center gap-2">
          {DENSITIES.map((d) => (
            <Button
              key={d}
              variant={density === d ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setDensity(d)}
            >
              {d}
            </Button>
          ))}
        </div>
        <DataTable
          caption="회원 목록 (확장 데모)"
          columns={EXT_COLUMNS}
          rows={ROWS}
          rowKey={(r) => r.id}
          hiddenColumnKeys={hiddenCols}
          density={densityProp}
          expandLabel={(r) => `${r.name} 행 상세 열기`}
          renderExpanded={(r) =>
            r.id === '2' ? null : (
              <div className="flex flex-col gap-1">
                <p className="text-sm">호출명 · {r.name}</p>
                <p className="text-sm">최근 거래 · 따뜻한 아메리카노 2잔</p>
              </div>
            )
          }
          toolbar={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {extSearch && (
                  <FilterChip label="검색" value={extSearch} onRemove={() => setExtSearch(null)} />
                )}
                <FilterChip label="기간" value="이번 주" />
                {hiddenCols.map((key) => {
                  const label = VISIBILITY_OPTIONS.find((o) => o.key === key)?.label ?? key;
                  return (
                    <FilterChip
                      key={key}
                      label="숨긴 열"
                      value={label}
                      removeLabel={`${label} 열 다시 표시`}
                      onRemove={() => setHiddenCols((prev) => prev.filter((k) => k !== key))}
                    />
                  );
                })}
              </div>
              <ColumnVisibilityMenu
                options={VISIBILITY_OPTIONS}
                hiddenKeys={hiddenCols}
                onChange={setHiddenCols}
              />
            </div>
          }
        />
        <p className="text-sm text-muted-foreground">
          아래는 stickyHeader다. 표 높이를 호출부에서 제한해야 고정이 눈에 보인다.
        </p>
        <DataTable
          caption="회원 목록 (고정 헤더 데모)"
          className="max-h-32"
          stickyHeader
          density="compact"
          columns={COLUMNS}
          rows={[...ROWS, ...ROWS.map((r) => ({ ...r, id: `${r.id}-b` }))]}
          rowKey={(r) => r.id}
        />
      </Section>

      <Section
        title="Sheet · Dropdown · AlertDialog · Switch · Radio · Progress · Pagination"
        note="ConfirmDialog는 소프트 삭제·Idempotency를 담는다. AlertDialog는 단순 확인 UI다."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="md">
                Sheet
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>필터</SheetTitle>
                <SheetDescription>모바일·좁은 화면용 패널이다.</SheetDescription>
              </SheetHeader>
              <p className="mt-4 text-base text-muted-foreground">필터 옵션이 들어갑니다.</p>
            </SheetContent>
          </Sheet>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="md">
                DropdownMenu
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem>수정</DropdownMenuItem>
              <DropdownMenuItem>복원</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">삭제</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="md">
                AlertDialog
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>주문을 취소할까요?</AlertDialogTitle>
                <AlertDialogDescription>취소하면 대기열에서 사라집니다.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>돌아가기</AlertDialogCancel>
                <AlertDialogAction>취소 확정</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Switch id="demo-switch" checked={switched} onCheckedChange={setSwitched} />
              <label htmlFor="demo-switch" className="text-base">
                카페지기 알림
              </label>
            </div>
            <RadioGroup value={radio} onValueChange={setRadio}>
              <div className="flex items-center gap-3">
                <RadioGroupItem value="point" id="r-point" />
                <label htmlFor="r-point" className="text-base">
                  포인트
                </label>
              </div>
              <div className="flex items-center gap-3">
                <RadioGroupItem value="cash" id="r-cash" />
                <label htmlFor="r-cash" className="text-base">
                  현금
                </label>
              </div>
            </RadioGroup>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">업로드 진행 45%</span>
              <Progress value={45} />
            </div>
          </div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="#" />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#" isActive>
                  1
                </PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#">2</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext href="#" />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </Section>

      <Section title="모달 래퍼 4종" note="모두 중복 제출을 막고 Idempotency-Key를 유지한다.">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="md" onClick={() => setConfirm(true)}>ConfirmDialog</Button>
          <Button variant="outline" size="md" onClick={() => setForm(true)}>FormDialog</Button>
          <Button variant="outline" size="md" onClick={() => setWizard(true)}>WizardDialog</Button>
          <Button variant="outline" size="md" onClick={() => setViewer(true)}>ViewerDialog</Button>
        </div>

        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          intent="destructive"
          softDelete
          target="따뜻한 아메리카노"
          title="이 메뉴를 판매 중지할까요?"
          description="판매 중지하면 키오스크 메뉴 목록에서 사라지고 새 주문을 받을 수 없습니다."
          confirmLabel="판매 중지"
          onConfirm={async () => { await new Promise((r) => setTimeout(r, 500)); }}
        />

        <FormDialog
          open={form}
          onOpenChange={setForm}
          title="호출명 등록"
          description="카페지기가 부를 이름을 입력하세요."
          onSubmit={async () => { await new Promise((r) => setTimeout(r, 500)); }}
        >
          <Input placeholder="예: 홍길동" />
        </FormDialog>

        <WizardDialog
          open={wizard}
          onOpenChange={setWizard}
          title="연습방 만들기"
          steps={[
            { title: '콘티 선택', description: '이번 주 콘티 전체를 스냅샷합니다.', content: <p className="text-base">콘티 목록이 들어갑니다.</p> },
            { title: '이전 연습 가져오기', description: '가져올 이전 연습을 명시적으로 고릅니다.', content: <p className="text-base">이전 연습 목록이 들어갑니다.</p> },
            { title: '확인', content: <p className="text-base">방을 만들면 참가자가 입장할 수 있습니다.</p> },
          ]}
          finishLabel="연습방 만들기"
          onFinish={async () => { await new Promise((r) => setTimeout(r, 500)); }}
        />

        <ViewerDialog
          open={viewer}
          onOpenChange={setViewer}
          title="2026년 8월 첫째 주 주보"
          alt="2026년 8월 첫째 주 주보 이미지. 예배 순서와 광고가 담겨 있습니다."
          downloadUrl="#"
        >
          <div className="flex h-64 items-center justify-center text-base text-muted-foreground">주보 이미지 자리</div>
        </ViewerDialog>
      </Section>
    </div>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Section } from '@/pages/section';

/**
 * `/dev` 폼·표 검수 페이지.
 * RHF+Zod · ListFilters · DataTable toolbar/footer 패턴만 보여 준다. 실 API 없음.
 */

const callNameSchema = z.object({
  callName: z
    .string()
    .trim()
    .min(1, '호출명을 입력해 주세요.')
    .max(20, '호출명은 20자까지입니다.'),
  note: z.string().trim().max(200, '메모는 200자까지입니다.').optional(),
});

type CallNameValues = z.infer<typeof callNameSchema>;

type Row = { id: string; name: string; status: 'WAITING' | 'COMPLETED' | 'CANCELLED' };

const ALL_ROWS: Row[] = [
  { id: '1', name: '임재혁', status: 'WAITING' },
  { id: '2', name: '김민서', status: 'COMPLETED' },
  { id: '3', name: '홍길동', status: 'CANCELLED' },
  { id: '4', name: '이서연', status: 'WAITING' },
];

const COLUMNS: Column<Row>[] = [
  { key: 'name', header: '호출명', render: (r) => r.name },
  {
    key: 'status',
    header: '상태',
    render: (r) => <span className="text-muted-foreground">{r.status}</span>,
  },
];

export function FormsPage() {
  const form = useForm<CallNameValues>({
    resolver: zodResolver(callNameSchema),
    defaultValues: { callName: '', note: '' },
  });

  const [status, setStatus] = useState<'ALL' | Row['status']>('ALL');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    return ALL_ROWS.filter((r) => {
      if (status !== 'ALL' && r.status !== status) return false;
      if (query.trim() && !r.name.includes(query.trim())) return false;
      return true;
    });
  }, [status, query]);

  function onSubmit(values: CallNameValues) {
    toast.success(`호출명 "${values.callName}"을(를) 검증했습니다.`);
    form.reset();
  }

  return (
    <div className="flex flex-col gap-10">
      <Section
        title="RHF + Zod Form"
        note="오류는 FormMessage와 aria-invalid로 전달한다. 저장 Idempotency는 FormDialog가 담당한다."
      >
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex max-w-md flex-col gap-4">
            <FormField
              control={form.control}
              name="callName"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>호출명</FormLabel>
                  <FormControl>
                    <Input placeholder="예: 홍길동" invalid={!!fieldState.error} {...field} />
                  </FormControl>
                  <FormDescription>카페지기가 부를 이름입니다.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>메모</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="선택 사항"
                      invalid={!!fieldState.error}
                      {...field}
                      value={field.value ?? ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex gap-2">
              <Button type="submit" size="md">
                검증
              </Button>
              <Button type="button" variant="outline" size="md" onClick={() => form.reset()}>
                초기화
              </Button>
            </div>
          </form>
        </Form>
      </Section>

      <Section
        title="DataTable + ListFilters"
        note="toolbar에 필터, footer에 Pagination. 실 cursor API는 P7."
      >
        <DataTable
          caption="주문 목록(검수)"
          columns={COLUMNS}
          rows={rows}
          rowKey={(r) => r.id}
          toolbar={
            <ListFilters
              actions={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatus('ALL');
                    setQuery('');
                  }}
                >
                  초기화
                </Button>
              }
            >
              <ListFilterField label="상태">
                <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                  <SelectTrigger>
                    <SelectValue placeholder="상태" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">전체</SelectItem>
                    <SelectItem value="WAITING">WAITING</SelectItem>
                    <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                    <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                  </SelectContent>
                </Select>
              </ListFilterField>
              <ListFilterField label="검색">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="호출명"
                  aria-label="호출명 검색"
                />
              </ListFilterField>
            </ListFilters>
          }
          footer={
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
                  <PaginationNext href="#" />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          }
        />
      </Section>
    </div>
  );
}

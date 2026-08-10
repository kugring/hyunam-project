import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  DEPARTMENT_CATEGORY_LABEL,
  DEPARTMENTS,
  findDepartment,
  type DepartmentCategory,
} from '@/features/church/org-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

type CategoryFilter = 'ALL' | DepartmentCategory;

export function ChurchDepartmentsListPage() {
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const filtered = useMemo(() => {
    if (category === 'ALL') return DEPARTMENTS;
    return DEPARTMENTS.filter((d) => d.category === category);
  }, [category]);

  return (
    <ContentLayout title="기관·부서" description="카테고리별로 부서를 살펴봅니다.">
      <ListFilters
        actions={
          <Button type="button" variant="outline" size="sm" onClick={() => setCategory('ALL')}>
            전체
          </Button>
        }
      >
        <ListFilterField label="카테고리">
          <Select value={category} onValueChange={(v) => setCategory(v as CategoryFilter)}>
            <SelectTrigger aria-label="부서 카테고리">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">전체</SelectItem>
              <SelectItem value="AGENCY">기관</SelectItem>
              <SelectItem value="CHURCH_SCHOOL">교회학교</SelectItem>
              <SelectItem value="MISSION">선교</SelectItem>
              <SelectItem value="OTHER">기타</SelectItem>
            </SelectContent>
          </Select>
        </ListFilterField>
      </ListFilters>

      <PageStatus
        status={filtered.length === 0 ? 'empty' : 'ready'}
        emptyTitle="해당 카테고리 부서가 없습니다"
      >
        <ul className="flex flex-col gap-2">
          {filtered.map((item) => (
            <li key={item.id}>
              <PostListItem
                to={`/church/departments/${item.id}`}
                title={item.name}
                summary={item.description}
                meta={`${DEPARTMENT_CATEGORY_LABEL[item.category]} · 담당 ${item.leader_name}`}
                badge={DEPARTMENT_CATEGORY_LABEL[item.category]}
              />
            </li>
          ))}
        </ul>
      </PageStatus>
    </ContentLayout>
  );
}

export function ChurchDepartmentDetailPage() {
  const { id } = useParams();
  const department = findDepartment(id);

  if (!department) {
    return (
      <ContentLayout title="부서를 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 부서입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/departments">부서 목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout
      title={department.name}
      description={DEPARTMENT_CATEGORY_LABEL[department.category]}
    >
      <p className="max-w-3xl text-muted-foreground">{department.description}</p>
      <dl className="grid max-w-xl gap-2 text-sm">
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">담당</dt>
          <dd>{department.leader_name}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">연락처</dt>
          <dd>{department.contact}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">구성원</dt>
          <dd>{department.member_count}명</dd>
        </div>
      </dl>
      <BackLink to="/church/departments" label="목록으로" />
    </ContentLayout>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AUTH_ME_FIXTURE } from '@/lib/api/fixtures';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

const schema = z.object({
  name: z.string().trim().min(1, '이름을 입력해 주세요.'),
  nickname: z.string().trim().max(40).optional(),
  email: z.string().email('이메일 형식이 올바르지 않습니다.').or(z.literal('')),
  phone: z.string().trim().max(20).optional(),
});

type Values = z.infer<typeof schema>;

export function MePage() {
  useLayoutTheme('church');
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: AUTH_ME_FIXTURE.name,
      nickname: AUTH_ME_FIXTURE.nickname ?? '',
      email: AUTH_ME_FIXTURE.email ?? '',
      phone: AUTH_ME_FIXTURE.phone ?? '',
    },
  });

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 p-6 font-sans">
      <div>
        <h1 className="text-2xl font-semibold">내 프로필</h1>
        <p className="mt-1 text-muted-foreground">
          직책 {AUTH_ME_FIXTURE.position_name} · 레벨 {AUTH_ME_FIXTURE.position_level}
        </p>
      </div>

      <Form {...form}>
        <form
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit(() => toast.success('프로필을 저장했습니다. (fixture)'))}
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>이름</FormLabel>
                <FormControl>
                  <Input invalid={!!fieldState.error} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="nickname"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>닉네임</FormLabel>
                <FormControl>
                  <Input invalid={!!fieldState.error} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>이메일</FormLabel>
                <FormControl>
                  <Input type="email" invalid={!!fieldState.error} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>전화번호</FormLabel>
                <FormControl>
                  <Input invalid={!!fieldState.error} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="md">
              저장
            </Button>
            <Button type="button" variant="outline" size="md" asChild>
              <Link to="/church">교회 홈</Link>
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}

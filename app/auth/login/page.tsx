import Link from 'next/link';
import { login } from '@/lib/actions/auth';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  return (
    <form action={login} className="form wrap-s" style={{ maxWidth: 440 }}>
      <div><h1>로그인</h1><p className="sub" style={{ marginTop: 8 }}>처음이면 <Link href={`/auth/signup?next=${encodeURIComponent(sp.next || '/')}`} style={{ textDecoration: 'underline' }}>회원가입</Link>부터 해 주세요.</p></div>
      <Flash sp={sp} />
      <input type="hidden" name="next" value={sp.next || '/'} />
      <div><label htmlFor="email">이메일</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div><label htmlFor="password">비밀번호</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <Submit className="btn ink full">로그인</Submit>
    </form>
  );
}

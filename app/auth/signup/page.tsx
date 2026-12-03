import Link from 'next/link';
import { signup } from '@/lib/actions/auth';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  return (
    <form action={signup} className="form" style={{ maxWidth: 480 }}>
      <div><h1>회원가입</h1><p className="sub" style={{ marginTop: 8 }}>가입 후 휴대폰 본인인증을 마쳐야 매물 등록, 입찰, 메시지를 쓸 수 있어요.</p></div>
      <Flash sp={sp} />
      <input type="hidden" name="next" value={sp.next || '/'} />
      <div><label htmlFor="name">이름 (실명)</label><input id="name" name="name" autoComplete="name" required /></div>
      <div><label htmlFor="email">이메일</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div><label htmlFor="password">비밀번호</label><input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required /><p className="hint">8자 이상</p></div>
      <fieldset><legend>약관 동의</legend>
        <label className="check"><input type="checkbox" name="terms" required /><span>[필수] <Link href="/terms" target="_blank" style={{ textDecoration: 'underline' }}>이용약관</Link>과 <Link href="/auction-terms" target="_blank" style={{ textDecoration: 'underline' }}>경매 약관</Link>에 동의해요</span></label>
        <label className="check"><input type="checkbox" name="privacy" required /><span>[필수] <Link href="/privacy" target="_blank" style={{ textDecoration: 'underline' }}>개인정보 수집·이용</Link>에 동의해요</span></label>
        <label className="check"><input type="checkbox" name="adult" required /><span>[필수] 만 19세 이상이에요</span></label>
        <p className="hint">넘김은 통신판매중개자로 거래 당사자가 아니에요. 분쟁이 생기면 판매자 신원정보와 거래내역을 상대방에게 제공할 수 있어요(전자상거래법 제20조의4).</p>
      </fieldset>
      <Submit className="btn ink full">가입하고 본인인증하기</Submit>
      <p className="sub">이미 계정이 있으면 <Link href="/auth/login" style={{ textDecoration: 'underline' }}>로그인</Link></p>
    </form>
  );
}

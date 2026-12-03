import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { sendPhoneCode, confirmPhoneCode } from '@/lib/actions/auth';
import { verifyMode } from '@/lib/verify';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser('/auth/verify');
  const next = sp.next || '/';
  if (u.phoneVerifiedAt && !sp.sent) redirect(next);
  const mock = verifyMode() === 'mock';
  return (
    <div className="form" style={{ maxWidth: 480 }}>
      <div><h1>휴대폰 본인인증</h1><p className="sub" style={{ marginTop: 8 }}>개인 간 거래를 중개하는 플랫폼은 판매자 신원을 확인해야 해요. 입찰자도 같은 인증을 거쳐요.</p></div>
      <Flash sp={sp} />
      <form action={sendPhoneCode} className="stack">
        <input type="hidden" name="next" value={next} />
        <div><label htmlFor="phone">휴대폰 번호</label><input id="phone" name="phone" inputMode="tel" placeholder="01012345678" defaultValue={u.phone || ''} required /></div>
        <Submit className="btn">{sp.sent ? '인증번호 다시 받기' : '인증번호 받기'}</Submit>
      </form>
      {sp.sent && (
        <form action={confirmPhoneCode} className="stack">
          <input type="hidden" name="next" value={next} />
          {mock && <div className="warn-box">테스트 모드라 문자를 보내지 않아요. 인증번호: <b>{u.phoneCode}</b></div>}
          <div><label htmlFor="code">인증번호 6자리</label><input id="code" name="code" inputMode="numeric" maxLength={6} required /><p className="hint">5분 안에 입력해 주세요.</p></div>
          <Submit className="btn ink full">인증 완료</Submit>
        </form>
      )}
    </div>
  );
}

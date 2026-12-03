import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { submitBusiness, addRelated, removeRelated, logout } from '@/lib/actions/auth';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
import Link from 'next/link';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser('/me/profile');
  const rel = await db.relatedParty.findMany({ where: { sellerId: u.id }, orderBy: { createdAt: 'desc' } });
  const bizLabel = { VERIFIED: '확인 완료', PENDING: '관리자 확인 중', REJECTED: '반려됨' }[u.bizStatus || ''] || '미등록';
  return (
    <div className="form" style={{ maxWidth: 760 }}>
      <div><h1>회원 정보</h1></div>
      <Flash sp={sp} />
      <fieldset><legend>본인인증</legend>
        <div className="kv"><span>이름</span><span>{u.name}</span></div>
        <div className="kv"><span>이메일</span><span>{u.email}</span></div>
        <div className="kv"><span>휴대폰</span><span>{u.phoneVerifiedAt ? `${u.phone} 인증 완료` : <Link href="/auth/verify?next=/me/profile" style={{ textDecoration: 'underline' }}>본인인증 하기</Link>}</span></div>
      </fieldset>
      <fieldset><legend>사업자 확인 <span className="mut">({bizLabel})</span></legend>
        <p className="sub">사업자 판매자는 상호와 사업자등록번호가 매물에 표시돼요(전자상거래법 제20조).</p>
        <form action={submitBusiness} className="two">
          <div><label htmlFor="bizName">상호</label><input id="bizName" name="bizName" defaultValue={u.bizName || ''} /></div>
          <div><label htmlFor="bizNo">사업자등록번호</label><input id="bizNo" name="bizNo" inputMode="numeric" placeholder="000-00-00000" defaultValue={u.bizNo || ''} /></div>
          <div><Submit className="btn">사업자 확인 요청</Submit></div>
        </form>
      </fieldset>
      <fieldset><legend>특수관계인 신고</legend>
        <p className="sub">가족, 지인, 관계사 계정을 등록하면 그 회원은 내 경매에 입찰할 수 없어요. 신고하지 않고 입찰하게 하면 경매 약관 위반이에요.</p>
        <form action={addRelated} className="two">
          <div><label htmlFor="remail">상대 이메일</label><input id="remail" name="email" type="email" /></div>
          <div><label htmlFor="relation">관계</label><input id="relation" name="relation" placeholder="예: 배우자, 공동 창업자" /></div>
          <div><Submit className="btn">등록</Submit></div>
        </form>
        {rel.length > 0 && <table className="tbl"><thead><tr><th>이메일</th><th>관계</th><th></th></tr></thead><tbody>
          {rel.map((r) => <tr key={r.id}><td>{r.email}</td><td>{r.relation}</td><td><form action={removeRelated}><input type="hidden" name="id" value={r.id} /><button className="btn" style={{ minHeight: 32 }}>삭제</button></form></td></tr>)}
        </tbody></table>}
      </fieldset>
      <form action={logout}><button className="btn">로그아웃</button></form>
    </div>
  );
}

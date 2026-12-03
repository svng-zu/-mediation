import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { reviewListing, resolveReport, adminUser } from '@/lib/actions/admin';
import { adminResolve } from '@/lib/actions/deal';
import { catLabel, TIERS } from '@/lib/cats';
import { won, dt } from '@/lib/fmt';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
export const dynamic = 'force-dynamic';
const TABS = [['review', '검수 대기'], ['live', '공개 매물'], ['reports', '신고'], ['disputes', '분쟁'], ['deals', '거래'], ['users', '회원'], ['experts', '전문가 연결'], ['flags', '주의 메시지'], ['audit', '감사 로그']];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const tab = sp.tab || 'review';
  const counts = { review: await db.listing.count({ where: { status: 'PENDING' } }), reports: await db.report.count({ where: { status: 'OPEN' } }), disputes: await db.dispute.count({ where: { status: 'OPEN' } }) } as Record<string, number>;
  let body: React.ReactNode = null;

  if (tab === 'review' || tab === 'live') {
    const ls = await db.listing.findMany({ where: tab === 'review' ? { status: 'PENDING' } : { status: { in: ['LIVE', 'IN_DEAL', 'ENDED'] } }, orderBy: { createdAt: tab === 'review' ? 'asc' : 'desc' }, take: 100,
      include: { seller: true, files: { where: { kind: 'PROOF' }, select: { id: true, name: true } } } });
    body = ls.length ? <table className="tbl"><thead><tr><th>매물</th><th>판매자</th><th>증빙</th><th>처리</th></tr></thead><tbody>{ls.map((l) => (
      <tr key={l.id}><td><Link href={`/listings/${l.id}`} style={{ fontWeight: 700, textDecoration: 'underline' }}>{l.title}</Link><div className="mut">{TIERS[l.tier].label} · {catLabel(l.category)} · {l.saleType} · 월매출 {won(l.revenue)} · 순이익 {won(l.profit)}</div><div className="mut">{dt(l.createdAt)}{l.verified ? ' · 매출 확인됨' : ''}</div></td>
        <td>{l.seller.name}<div className="mut">{l.seller.email}{l.seller.bizStatus === 'VERIFIED' ? ` · 사업자 ${l.seller.bizName}` : ''}</div></td>
        <td>{l.files.map((f) => <div key={f.id}><a href={`/api/files/${f.id}`} target="_blank" style={{ textDecoration: 'underline' }}>{f.name}</a></div>)}</td>
        <td>{tab === 'review' ? <form action={reviewListing} className="stack" style={{ gap: 6 }}><input type="hidden" name="id" value={l.id} />
            <label className="check" style={{ minHeight: 0 }}><input type="checkbox" name="verified" />매출 확인 배지</label>
            <Submit className="btn ink" name="act" value="approve">승인·공개</Submit>
            <input name="reason" placeholder="반려 사유" style={{ minHeight: 36, fontSize: 14 }} /><Submit className="btn" name="act" value="reject">반려</Submit></form>
          : <form action={reviewListing} className="row"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="tab" value="live" />
            <Submit className="btn" name="act" value="verify">{l.verified ? '배지 해제' : '매출 확인 배지'}</Submit><Submit className="btn" name="act" value="hide" confirm="공개를 중단할까요?">숨기기</Submit></form>}</td></tr>))}</tbody></table>
      : <div className="empty">처리할 매물이 없어요</div>;
  } else if (tab === 'reports') {
    const rs = await db.report.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'asc' }, include: { listing: { select: { id: true, title: true } }, reporter: { select: { name: true, email: true } } } });
    body = rs.length ? <table className="tbl"><thead><tr><th>매물</th><th>사유</th><th>신고자</th><th></th></tr></thead><tbody>{rs.map((r) => (
      <tr key={r.id}><td><Link href={`/listings/${r.listing.id}`} style={{ textDecoration: 'underline' }}>{r.listing.title}</Link></td><td style={{ whiteSpace: 'pre-wrap' }}>{r.reason}</td><td>{r.reporter.name}<div className="mut">{dt(r.createdAt)}</div></td>
        <td><form action={resolveReport} className="stack" style={{ gap: 6 }}><input type="hidden" name="id" value={r.id} /><label className="check" style={{ minHeight: 0 }}><input type="checkbox" name="hide" />매물 숨기기</label><Submit className="btn">처리 완료</Submit></form></td></tr>))}</tbody></table>
      : <div className="empty">열린 신고가 없어요</div>;
  } else if (tab === 'disputes') {
    const ds = await db.dispute.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'asc' }, include: { deal: { include: { listing: { select: { title: true } }, buyer: true, seller: true } } } });
    body = ds.length ? <table className="tbl"><thead><tr><th>거래</th><th>사유</th><th>결정</th></tr></thead><tbody>{ds.map((x) => (
      <tr key={x.id}><td><Link href={`/deals/${x.dealId}`} style={{ textDecoration: 'underline', fontWeight: 700 }}>{x.deal.listing.title}</Link><div className="mut">{won(x.deal.price)} · 매도 {x.deal.seller.name}({x.deal.seller.phone}) · 매수 {x.deal.buyer.name}({x.deal.buyer.phone})</div><div className="mut">{x.deal.fundedAt ? '입금 완료' : '입금 전'} · {dt(x.createdAt)} · 신청 {x.openedById === x.deal.buyerId ? '매수자' : '매도자'}</div></td>
        <td style={{ whiteSpace: 'pre-wrap' }}>{x.reason}</td>
        <td><form action={adminResolve} className="stack" style={{ gap: 6 }}><input type="hidden" name="disputeId" value={x.id} /><input name="note" placeholder="결정 사유 (양측에 표시)" style={{ minHeight: 36, fontSize: 14 }} />
          <Submit className="btn" name="outcome" value="RESUME">거래 재개</Submit>
          <Submit className="btn" name="outcome" value="REFUND" confirm="매수자에게 환불하고 거래를 취소할까요?">매수자 환불</Submit>
          {x.deal.fundedAt && <Submit className="btn ink" name="outcome" value="RELEASE" confirm="판매자에게 지급할까요?">판매자 지급</Submit>}</form></td></tr>))}</tbody></table>
      : <div className="empty">열린 분쟁이 없어요</div>;
  } else if (tab === 'deals') {
    const ds = await db.deal.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { listing: { select: { title: true } }, buyer: { select: { name: true } }, seller: { select: { name: true } } } });
    body = <table className="tbl"><thead><tr><th>거래</th><th>금액</th><th>수수료</th><th>상태</th><th>시작</th></tr></thead><tbody>{ds.map((d) => <tr key={d.id}><td><Link href={`/deals/${d.id}`} style={{ textDecoration: 'underline' }}>{d.listing.title}</Link><div className="mut">{d.seller.name} → {d.buyer.name}</div></td><td className="num">{won(d.price)}</td><td className="num">{won(d.feeAmount)}</td><td>{d.status}</td><td className="num">{dt(d.createdAt)}</td></tr>)}</tbody></table>;
  } else if (tab === 'users') {
    const us = await db.user.findMany({ orderBy: [{ bizStatus: 'asc' }, { createdAt: 'desc' }], take: 200 });
    body = <table className="tbl"><thead><tr><th>회원</th><th>인증</th><th>사업자</th><th></th></tr></thead><tbody>{us.map((x) => (
      <tr key={x.id}><td>{x.name}{x.role === 'ADMIN' ? ' (관리자)' : ''}<div className="mut">{x.email} · 가입 {dt(x.createdAt)}</div></td><td>{x.phoneVerifiedAt ? `휴대폰 ${x.phone}` : '미인증'}</td>
        <td>{x.bizNo ? <>{x.bizName} {x.bizNo}<div className="mut">{x.bizStatus}</div></> : '—'}</td>
        <td><form action={adminUser} className="row"><input type="hidden" name="id" value={x.id} />
          {x.bizStatus === 'PENDING' && <><Submit className="btn" name="act" value="bizok">사업자 승인</Submit><Submit className="btn" name="act" value="bizno">반려</Submit></>}
          {x.role !== 'ADMIN' && (x.suspended ? <Submit className="btn" name="act" value="unsuspend">정지 해제</Submit> : <Submit className="btn" name="act" value="suspend" confirm="이 회원을 정지할까요?">정지</Submit>)}</form></td></tr>))}</tbody></table>;
  } else if (tab === 'experts' || tab === 'audit') {
    const logs = await db.auditLog.findMany({ where: tab === 'experts' ? { action: 'EXPERT_REQUEST' } : {}, orderBy: { createdAt: 'desc' }, take: 200 });
    const users = await db.user.findMany({ where: { id: { in: logs.map((l) => l.userId!).filter(Boolean) } }, select: { id: true, name: true, email: true, phone: true } });
    const um = Object.fromEntries(users.map((x) => [x.id, x]));
    body = <table className="tbl"><thead><tr><th>시각</th><th>회원</th><th>{tab === 'experts' ? '요청' : '행동'}</th><th>대상</th></tr></thead><tbody>{logs.map((l) => (
      <tr key={l.id}><td className="num">{dt(l.createdAt)}</td><td>{l.userId ? `${um[l.userId]?.name ?? ''} ${tab === 'experts' ? um[l.userId]?.phone ?? '' : ''}` : '시스템'}<div className="mut">{l.userId ? um[l.userId]?.email : ''}</div></td>
        <td>{tab === 'experts' ? `${{ MNA: 'M&A 자문사', ADMIN_AGENT: '행정사', REALTOR: '공인중개사', TAX: '세무사' }[(l.meta as any).kind as string] || (l.meta as any).kind} · ${(l.meta as any).note || ''}` : l.action}</td>
        <td>{l.target ? <Link href={`/listings/${l.target}`} style={{ textDecoration: 'underline' }}>{l.target.slice(0, 10)}</Link> : '—'}</td></tr>))}</tbody></table>;
  } else if (tab === 'flags') {
    const ms = await db.message.findMany({ where: { flagged: true }, orderBy: { createdAt: 'desc' }, take: 100, include: { sender: { select: { name: true, email: true } }, thread: { select: { id: true, listing: { select: { title: true } } } } } });
    body = ms.length ? <table className="tbl"><thead><tr><th>시각</th><th>보낸 사람</th><th>내용</th></tr></thead><tbody>{ms.map((m) => <tr key={m.id}><td className="num">{dt(m.createdAt)}</td><td>{m.sender.name}<div className="mut">{m.thread.listing.title}</div></td><td style={{ whiteSpace: 'pre-wrap' }}><Link href={`/messages/${m.thread.id}`}>{m.body}</Link></td></tr>)}</tbody></table> : <div className="empty">주의 메시지가 없어요</div>;
  }

  return (
    <>
      <div className="hello"><h1>관리자</h1><p className="sub">검수, 신고, 분쟁, 회원 제재를 처리해요. 모든 처리는 감사 로그에 남아요.</p></div>
      <Flash sp={sp} />
      <div className="tabs">{TABS.map(([k, t]) => <Link key={k} href={`/admin?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{t}{counts[k] ? <span className="pill-n">{counts[k]}</span> : null}</Link>)}</div>
      <section style={{ marginTop: 16 }}>{body}</section>
    </>
  );
}

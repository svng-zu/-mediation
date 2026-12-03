import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { cardSelect } from '@/lib/query';
import { ListingCard, Flash } from '@/components/ui';
import { won, dt } from '@/lib/fmt';
export const dynamic = 'force-dynamic';
const ST: Record<string, string> = { PENDING: '검수 대기', REJECTED: '반려', LIVE: '공개 중', ENDED: '마감', IN_DEAL: '거래 중', SOLD: '거래완료', HIDDEN: '비공개' };
const DS: Record<string, string> = { AWAITING_PAYMENT: '입금 대기', FUNDED: '이전 진행', INSPECTING: '검수 중', RELEASED: '지급 완료', CANCELLED: '취소', DISPUTED: '분쟁 중' };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser('/me');
  const [mine, deals, deps, watches] = await Promise.all([
    db.listing.findMany({ where: { sellerId: u.id }, orderBy: { createdAt: 'desc' }, select: { ...cardSelect, rejectReason: true } }),
    db.deal.findMany({ where: { OR: [{ buyerId: u.id }, { sellerId: u.id }] }, orderBy: { createdAt: 'desc' }, include: { listing: { select: { title: true } } } }),
    db.auctionDeposit.findMany({ where: { userId: u.id, status: { not: 'PENDING' } }, orderBy: { createdAt: 'desc' }, include: { listing: { select: { title: true, currentBid: true, highBidderId: true, status: true } } } }),
    db.watch.findMany({ where: { userId: u.id }, include: { listing: { select: cardSelect } } }),
  ]);
  return (
    <>
      <div className="hello"><h1>내 거래</h1><p className="sub">{u.name}님{u.phoneVerifiedAt ? ', 본인인증 완료' : ''} · <Link href="/me/profile" style={{ textDecoration: 'underline' }}>회원 정보·사업자·특수관계인</Link></p></div>
      <Flash sp={sp} />
      {!u.phoneVerifiedAt && <div className="warn-box">본인인증을 마쳐야 매물 등록, 입찰, 메시지를 쓸 수 있어요. <Link href="/auth/verify?next=/me" style={{ textDecoration: 'underline' }}>본인인증 하기</Link></div>}
      <section className="sec"><div className="sh"><h2>거래방 <span className="mut num">{deals.length}</span></h2></div>
        {deals.length ? <table className="tbl"><thead><tr><th>매물</th><th>내 역할</th><th>금액</th><th>상태</th><th>시작</th></tr></thead><tbody>
          {deals.map((d) => <tr key={d.id}><td><Link href={`/deals/${d.id}`} style={{ textDecoration: 'underline', fontWeight: 700 }}>{d.listing.title}</Link></td><td>{d.buyerId === u.id ? '매수자' : '매도자'}</td><td className="num">{won(d.price)}</td><td>{DS[d.status]}</td><td className="num">{dt(d.createdAt)}</td></tr>)}
        </tbody></table> : <div className="empty" style={{ borderTop: 0 }}>진행 중인 거래가 없어요</div>}</section>
      <section className="sec"><div className="sh"><h2>내가 올린 매물 <span className="mut num">{mine.length}</span></h2><Link className="sub" href="/sell" style={{ textDecoration: 'underline' }}>매물 등록</Link></div>
        {mine.length ? <table className="tbl"><thead><tr><th>매물</th><th>상태</th><th>입찰</th></tr></thead><tbody>
          {mine.map((l) => <tr key={l.id}><td><Link href={`/listings/${l.id}`} style={{ textDecoration: 'underline', fontWeight: 700 }}>{l.title}</Link>{l.status === 'REJECTED' && <div className="mut">반려 사유: {l.rejectReason}</div>}</td><td>{ST[l.status]}</td><td className="num">{l.bidCount}</td></tr>)}
        </tbody></table> : <div className="empty" style={{ borderTop: 0 }}>올린 매물이 없어요. <Link href="/sell">매물 등록</Link></div>}</section>
      <section className="sec"><div className="sh"><h2>입찰보증금 <span className="mut num">{deps.length}</span></h2></div>
        {deps.length ? <table className="tbl"><thead><tr><th>경매</th><th>보증금</th><th>상태</th></tr></thead><tbody>
          {deps.map((d) => <tr key={d.id}><td><Link href={`/listings/${d.listingId}`} style={{ textDecoration: 'underline' }}>{d.listing.title}</Link>{d.listing.highBidderId === u.id && d.listing.status === 'LIVE' && <span className="mut"> · 최고가 입찰 중</span>}</td><td className="num">{won(d.amount)}</td><td>{{ HELD: '예치 중', REFUNDED: '환불됨', FORFEITED: '몰수됨', APPLIED: '정산됨' }[d.status] || d.status}</td></tr>)}
        </tbody></table> : <div className="empty" style={{ borderTop: 0 }}>예치한 보증금이 없어요</div>}</section>
      <section className="sec"><div className="sh"><h2>관심 매물 <span className="mut num">{watches.length}</span></h2></div>
        {watches.length ? <div className="grid" style={{ borderLeft: 0 }}>{watches.map((w) => <ListingCard key={w.listingId} l={w.listing} />)}</div> : <div className="empty" style={{ borderTop: 0 }}>담아 둔 매물이 없어요</div>}</section>
    </>
  );
}

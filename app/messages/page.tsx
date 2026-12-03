import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { dt } from '@/lib/fmt';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const u = await requireUser('/messages');
  const ts = await db.thread.findMany({ where: { OR: [{ buyerId: u.id }, { sellerId: u.id }] }, orderBy: { updatedAt: 'desc' },
    include: { listing: { select: { title: true } }, buyer: { select: { name: true } }, seller: { select: { name: true } }, messages: { orderBy: { createdAt: 'desc' }, take: 1 } } });
  const unread = await db.message.groupBy({ by: ['threadId'], where: { readAt: null, senderId: { not: u.id }, threadId: { in: ts.map((t) => t.id) } }, _count: true });
  const un = Object.fromEntries(unread.map((r) => [r.threadId, r._count]));
  return (
    <>
      <div className="hello"><h1>메시지</h1><p className="sub">매도자와 매수자만 보는 대화예요. 계좌로 직접 송금하라는 요청은 거절하고 에스크로를 쓰세요.</p></div>
      <section className="sec">{ts.length ? ts.map((t) => (
        <Link key={t.id} href={`/messages/${t.id}`} className="rowi" style={{ display: 'block' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{t.listing.title}</b><span className="mut num">{dt(t.updatedAt)}</span></div>
          <div className="sub">{t.buyerId === u.id ? `판매자 ${t.seller.name}` : `문의자 ${t.buyer.name}`}{un[t.id] ? <span className="pill-n">{un[t.id]}</span> : null}</div>
          <div className="mut" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.messages[0]?.body}</div>
        </Link>)) : <div className="empty">아직 대화가 없어요. 매물에서 비밀유지 동의 후 문의를 보낼 수 있어요.</div>}</section>
    </>
  );
}

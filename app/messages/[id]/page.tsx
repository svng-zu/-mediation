import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { sendMessage } from '@/lib/actions/listing';
import { messageRisk } from '@/lib/risk';
import { dt } from '@/lib/fmt';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
export const dynamic = 'force-dynamic';
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params; const sp = await searchParams;
  const u = await requireUser(`/messages/${id}`);
  const t = await db.thread.findUnique({ where: { id }, include: { listing: { select: { id: true, title: true } }, buyer: { select: { name: true } }, seller: { select: { name: true } }, messages: { orderBy: { createdAt: 'asc' } } } });
  if (!t || (t.buyerId !== u.id && t.sellerId !== u.id && u.role !== 'ADMIN')) notFound();
  await db.message.updateMany({ where: { threadId: id, senderId: { not: u.id }, readAt: null }, data: { readAt: new Date() } });
  const other = t.buyerId === u.id ? `판매자 ${t.seller.name}` : `문의자 ${t.buyer.name}`;
  return (
    <div className="wrap-s" style={{ paddingTop: 24 }}>
      <Link className="back" href="/messages">← 메시지</Link>
      <h1 style={{ fontSize: 26 }}><Link href={`/listings/${t.listing.id}`}>{t.listing.title}</Link></h1><p className="sub">{other}</p>
      <Flash sp={sp} />
      {sp.warn && <div className="warn-box">계좌번호나 직접 송금을 요청하는 내용이 보여요. 넘김 밖에서 돈을 보내면 보호를 받을 수 없어요.</div>}
      <div className="stack" style={{ margin: '24px 0' }}>
        {t.messages.map((m) => { const risk = m.flagged && m.senderId !== u.id ? messageRisk(m.body) : [];
          return <div key={m.id}>
            <div className={`bubble${m.senderId === u.id ? ' me' : ''}${m.flagged ? ' flag' : ''}`}>{m.body}</div>
            <div className="mut" style={{ textAlign: m.senderId === u.id ? 'right' : 'left', marginTop: 4 }}>{dt(m.createdAt)}{risk.length ? ` · 주의: ${risk.join(', ')}가 있어요. 에스크로 밖 송금은 하지 마세요.` : ''}</div>
          </div>; })}
      </div>
      <form action={sendMessage} className="stack"><input type="hidden" name="threadId" value={t.id} />
        <textarea name="body" maxLength={2000} aria-label="메시지" placeholder="메시지를 입력하세요" required style={{ minHeight: 100 }} />
        <div><Submit className="btn ink">보내기</Submit></div></form>
    </div>
  );
}

import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireVerified } from '@/lib/auth';
import { orderInfo } from '@/lib/paydone';
import { paymentMode } from '@/lib/site';
import { mockPay } from '@/lib/actions/deal';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
import TossPay from '@/components/TossPay';
export const dynamic = 'force-dynamic';
export default async function Page({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<Record<string, string>> }) {
  const { orderId } = await params; const sp = await searchParams;
  const u = await requireVerified(`/pay/${orderId}`);
  const o = await orderInfo(orderId);
  if (!o || o.userId !== u.id) notFound();
  if (o.paid) redirect(o.next);
  const toss = paymentMode() === 'toss';
  return (
    <div className="form" style={{ maxWidth: 560 }}>
      <Link className="back" href={o.next}>← 돌아가기</Link>
      <div><h1>{o.kind === 'deposit' ? '입찰보증금 예치' : '에스크로 입금'}</h1><p className="sub" style={{ marginTop: 8 }}>{o.name}</p></div>
      <Flash sp={sp} />
      <div className="kv"><span><b>결제 금액</b></span><span className="num"><b>{o.amountWon.toLocaleString('ko-KR')}원</b></span></div>
      <div className="note">대금은 결제대행사(토스페이먼츠)가 보관하고 넘김 계좌를 거치지 않아요. {o.kind === 'deposit' ? '낙찰받지 못하면 경매가 끝날 때 전액 환불돼요.' : '매수자가 검수를 승인해야 판매자에게 지급돼요.'}</div>
      {toss ? <TossPay clientKey={process.env.TOSS_CLIENT_KEY || ''} customerKey={u.id} amount={o.amountWon} orderId={orderId} orderName={o.name} email={u.email} name={u.name} />
        : <form action={mockPay} className="stack"><input type="hidden" name="orderId" value={orderId} />
            <div className="warn-box">테스트 모드예요. 버튼을 누르면 실제 결제 없이 결제 완료로 처리돼요.</div>
            <Submit className="btn ink full">테스트 결제하기</Submit></form>}
    </div>
  );
}

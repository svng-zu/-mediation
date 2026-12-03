import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { amounts, PAY_DAYS } from '@/lib/deal';
import { sweepDeals } from '@/lib/paydone';
import { setContractType, startDealPayment, toggleTask, sellerDone, buyerApprove, openDispute } from '@/lib/actions/deal';
import { won, dt } from '@/lib/fmt';
import { paymentMode } from '@/lib/site';
import { Flash } from '@/components/ui';
import Submit from '@/components/Submit';
import Withholding from '@/components/Withholding';
export const dynamic = 'force-dynamic';
const STEPS = [['AWAITING_PAYMENT', '에스크로 입금'], ['FUNDED', '자산 이전'], ['INSPECTING', '매수자 검수'], ['RELEASED', '대금 지급'], ['DONE', '거래 완료']];

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params; const sp = await searchParams;
  const u = await requireUser(`/deals/${id}`);
  await sweepDeals();
  const d = await db.deal.findUnique({ where: { id }, include: { listing: true, buyer: true, seller: true, tasks: { orderBy: { order: 'asc' } }, disputes: { orderBy: { createdAt: 'desc' } } } });
  if (!d || (d.buyerId !== u.id && d.sellerId !== u.id && u.role !== 'ADMIN')) notFound();
  const isBuyer = d.buyerId === u.id, isSeller = d.sellerId === u.id;
  const a = amounts(d.price, d.feeRate);
  const idx = d.status === 'RELEASED' ? 4 : STEPS.findIndex(([k]) => k === d.status);
  const payBy = new Date(d.createdAt.getTime() + PAY_DAYS * 864e5);
  const thread = await db.thread.findFirst({ where: { listingId: d.listingId, buyerId: d.buyerId } });
  const sellerTasks = d.tasks.filter((t) => t.owner === 'SELLER'), buyerTasks = d.tasks.filter((t) => t.owner === 'BUYER');
  const canTask = ['FUNDED', 'INSPECTING'].includes(d.status);
  const Task = ({ t }: { t: (typeof d.tasks)[number] }) => {
    const mine = (t.owner === 'SELLER' && isSeller) || (t.owner === 'BUYER' && isBuyer);
    return (
      <div className={`task${t.doneAt ? ' done' : ''}`}>
        {mine && canTask ? <form action={toggleTask} className="row" style={{ flex: 1, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <input type="hidden" name="dealId" value={d.id} /><input type="hidden" name="taskId" value={t.id} />
          <button className={`chk${t.doneAt ? ' on' : ''}`} aria-label={t.doneAt ? '완료 취소' : '완료'}>{t.doneAt ? '✓' : ''}</button>
          <div className="lbl">{t.label}{!t.doneAt && <input name="note" placeholder="메모 (예: 해당 없음, 이전 완료 화면 첨부)" style={{ minHeight: 36, marginTop: 6, fontSize: 14, padding: '6px 10px' }} />}{t.note && <div className="mut">메모: {t.note}</div>}</div>
        </form> : <><span className={`chk${t.doneAt ? ' on' : ''}`} aria-hidden="true">{t.doneAt ? '✓' : ''}</span><div className="lbl">{t.label}{t.note && <div className="mut">메모: {t.note}</div>}</div></>}
        {t.doneAt && <span className="mut num">{dt(t.doneAt)}</span>}
      </div>);
  };
  return (
    <>
      <Link className="back" href="/me">← 내 거래</Link>
      <div style={{ display: 'grid', gap: 8 }}><div className="mut">거래방 · {d.source === 'AUCTION' ? '경매 낙찰' : d.source === 'BUY_NOW' ? '즉시 구매' : '가격 판매'}</div>
        <h1><Link href={`/listings/${d.listingId}`}>{d.listing.title}</Link></h1>
        <p className="sub">매도자 {d.seller.name} · 매수자 {d.buyer.name} · 내 역할 {isBuyer ? '매수자' : isSeller ? '매도자' : '관리자'}</p></div>
      <Flash sp={sp} />
      {d.status === 'CANCELLED' ? <div className="err-box">취소된 거래예요: {d.cancelReason}</div>
        : d.status === 'DISPUTED' ? <div className="warn-box">분쟁이 접수돼 대금 지급이 멈춰 있어요. 관리자가 확인 중이에요.</div>
        : <div className="steps">{STEPS.map(([k, t], i) => <div key={k} className={i === idx ? 'on' : i < idx ? 'done' : ''}>{i + 1}. {t}</div>)}</div>}

      <div className="detail" style={{ marginTop: 32 }}>
        <div style={{ display: 'grid', gap: 32 }}>
          <div className="card"><h3>1. 계약 유형</h3>
            <p className="sub">자산양수도는 코드·도메인 같은 개별 자산을 넘기는 계약으로 부가가치세가 과세돼요. 사업(영업)양수도는 사업 전체를 포괄적으로 넘기는 계약으로, 요건을 갖추면 부가가치세가 과세되지 않아요(부가가치세법 제10조). 경업금지는 특약이 없으면 상법 제41조에 따라 10년이 적용돼요.</p>
            {(isBuyer || isSeller) && d.status === 'AWAITING_PAYMENT' ? <form action={setContractType} className="row"><input type="hidden" name="dealId" value={d.id} />
              <select name="contractType" defaultValue={d.contractType || 'ASSET'} style={{ width: 'auto' }}><option value="ASSET">자산양수도</option><option value="BUSINESS">사업(영업)양수도</option></select><Submit className="btn">저장</Submit></form>
              : <p><b>{d.contractType === 'BUSINESS' ? '사업(영업)양수도' : d.contractType === 'ASSET' ? '자산양수도' : '미정'}</b></p>}
            <p className="mut"><Link href="/templates/asset-transfer" target="_blank" style={{ textDecoration: 'underline' }}>자산양수도 계약서 표준 양식 보기</Link> · 계약서 검토는 제휴 변호사에게 요청할 수 있어요.</p>
          </div>

          <div className="card"><h3>2. 판매자 이전 체크리스트</h3>
            {!canTask && d.status === 'AWAITING_PAYMENT' && <p className="mut">매수자가 에스크로에 입금하면 이전을 시작해요. 입금 전에는 어떤 자산도 넘기지 마세요.</p>}
            <div>{sellerTasks.map((t) => <Task key={t.id} t={t} />)}</div>
            {isSeller && d.status === 'FUNDED' && <form action={sellerDone}><input type="hidden" name="dealId" value={d.id} /><Submit className="btn ink" confirm="모든 자산을 넘겼나요? 매수자 검수 단계로 넘어가요.">이전 완료 알리기</Submit></form>}
          </div>

          <div className="card"><h3>3. 매수자 검수</h3>
            <div>{buyerTasks.map((t) => <Task key={t.id} t={t} />)}</div>
            {isBuyer && d.status === 'INSPECTING' && <form action={buyerApprove} className="stack"><input type="hidden" name="dealId" value={d.id} />
              <label className="check"><input type="checkbox" name="agree" />검수를 마쳤고, 승인하면 대금이 판매자에게 지급되며 되돌릴 수 없다는 데 동의해요</label>
              <div><Submit className="btn ink">검수 승인하고 대금 지급</Submit></div></form>}
          </div>

          <details className="card"><summary>기타소득 원천징수 계산 (개인 양도인의 영업권 대가)</summary><Withholding price={d.price} /></details>

          {(isBuyer || isSeller) && ['AWAITING_PAYMENT', 'FUNDED', 'INSPECTING'].includes(d.status) && (
            <details className="card"><summary>문제가 있나요? 분쟁 접수 · 실사 불일치 해제 요청</summary>
              <form action={openDispute} className="stack"><input type="hidden" name="dealId" value={d.id} />
                {isBuyer && d.dueDiligenceEndsAt > new Date() && <label className="check"><input type="checkbox" name="ddMismatch" />공시된 매출·지표와 실사 결과가 달라 계약 해제를 요청해요 (실사 기한 {dt(d.dueDiligenceEndsAt)})</label>}
                <textarea name="reason" placeholder="무엇이 다르거나 문제인지 구체적으로 적어 주세요" aria-label="분쟁 사유" style={{ minHeight: 100 }} />
                <div><Submit className="btn" confirm="분쟁을 접수하면 관리자 결정 전까지 거래가 멈춰요. 접수할까요?">분쟁 접수</Submit></div></form>
            </details>)}
          {d.disputes.length > 0 && <div className="card"><h3>분쟁 기록</h3>{d.disputes.map((x) => <div key={x.id} className="kv"><span style={{ flex: 'none' }}>{dt(x.createdAt)}</span><span>{x.reason}<br /><span className="mut">{x.status === 'OPEN' ? '처리 중' : `처리 완료: ${x.resolution || ''}`}</span></span></div>)}</div>}
        </div>

        <aside className="panel">
          <div><div className="mut">거래 금액</div><div className="big num">{won(d.price)}</div></div>
          <div>
            <div className="kv"><span>에스크로 수수료 (5:5)</span><span className="num">{won(a.escrow)}</span></div>
            <div className="kv"><span>매수자 입금액</span><span className="num">{won(a.buyerPays)}</span></div>
            <div className="kv"><span>중개 수수료 ({Math.round(d.feeRate * 1000) / 10}%)</span><span className="num">−{won(a.fee)}</span></div>
            <div className="kv"><span><b>판매자 수령액</b></span><span className="num"><b>{won(a.sellerGets)}</b></span></div>
          </div>
          {d.status === 'AWAITING_PAYMENT' && <div className="note">입금 기한 {dt(payBy)}. 기한이 지나면 거래가 취소되고{d.source !== 'FIXED' ? ' 입찰보증금이 몰수돼요' : '요'}. 실사 기한 {dt(d.dueDiligenceEndsAt)}.</div>}
          {isBuyer && d.status === 'AWAITING_PAYMENT' && <form action={startDealPayment}><input type="hidden" name="dealId" value={d.id} /><Submit className="btn ink full">{won(a.buyerPays)} 에스크로 입금</Submit></form>}
          {d.fundedAt && <p className="mut">{dt(d.fundedAt)} 입금 완료. 대금은 결제대행사가 보관 중이에요{d.releasedAt ? `, ${dt(d.releasedAt)} 판매자 지급 요청됨` : ''}.</p>}
          {paymentMode() === 'mock' && <p className="mut">테스트 모드: 실제 돈이 오가지 않아요.</p>}
          {thread ? <Link className="btn full" href={`/messages/${thread.id}`} style={{ display: 'grid', placeItems: 'center' }}>상대방과 메시지</Link> : null}
          <p className="mut">넘김은 거래 당사자가 아니며 대금을 직접 보관하지 않아요. 판매자 신원정보는 분쟁 시 제공돼요.</p>
        </aside>
      </div>
    </>
  );
}

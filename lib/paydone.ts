import { db } from './db';
import { amounts, PAY_DAYS } from './deal';
import { confirmPayment, refundPayment } from './payments';
import { audit } from './audit';

/** 결제할 금액(원)과 주문 정보 */
export async function orderInfo(orderId: string) {
  const dep = await db.auctionDeposit.findUnique({ where: { orderId }, include: { listing: true } });
  if (dep) return { kind: 'deposit' as const, userId: dep.userId, amountWon: dep.amount * 10000, name: `입찰보증금: ${dep.listing.title}`.slice(0, 90), paid: dep.status === 'HELD', next: `/listings/${dep.listingId}`, dep };
  const deal = await db.deal.findUnique({ where: { orderId }, include: { listing: true } });
  if (deal) return { kind: 'deal' as const, userId: deal.buyerId, amountWon: amounts(deal.price, deal.feeRate).buyerPays * 10000, name: `에스크로: ${deal.listing.title}`.slice(0, 90), paid: deal.status !== 'AWAITING_PAYMENT', next: `/deals/${deal.id}`, deal };
  return null;
}

export async function completePayment(orderId: string, paymentKey: string, amountWon: number | null) {
  const o = await orderInfo(orderId);
  if (!o) return { ok: false, error: '주문을 찾을 수 없어요.' };
  if (o.paid) return { ok: true, next: o.next };
  if (amountWon !== null && amountWon !== o.amountWon) return { ok: false, error: '결제 금액이 주문과 달라요.' };
  const c = await confirmPayment(paymentKey, orderId, o.amountWon);
  if (!c.ok) return { ok: false, error: (c as any).error };
  if (o.kind === 'deposit') {
    await db.auctionDeposit.update({ where: { id: o.dep.id }, data: { status: 'HELD', paymentKey: c.paymentKey } });
    await audit(o.userId, 'DEPOSIT_HELD', o.dep.listingId, { amount: o.dep.amount });
  } else {
    await db.deal.update({ where: { id: o.deal.id }, data: { status: 'FUNDED', fundedAt: new Date(), paymentKey: c.paymentKey } });
    await audit(o.userId, 'DEAL_FUNDED', o.deal.id, { amountWon: o.amountWon });
    // 에스크로 입금이 끝났으니 낙찰자의 입찰보증금 환불
    const dep = await db.auctionDeposit.findFirst({ where: { listingId: o.deal.listingId, userId: o.deal.buyerId, status: 'HELD' } });
    if (dep) { const r = await refundPayment(dep.paymentKey, '에스크로 입금 완료로 보증금 환불'); if (r.ok) await db.auctionDeposit.update({ where: { id: dep.id }, data: { status: 'REFUNDED', settledAt: new Date() } }); }
  }
  return { ok: true, next: o.next };
}

/** 입금 기한이 지난 거래 정리: 거래 취소, 낙찰자 보증금 몰수(경매 약관) */
export async function sweepDeals() {
  const limit = new Date(Date.now() - PAY_DAYS * 864e5);
  const late = await db.deal.findMany({ where: { status: 'AWAITING_PAYMENT', createdAt: { lt: limit } } });
  for (const d of late) {
    await db.$transaction([
      db.deal.update({ where: { id: d.id }, data: { status: 'CANCELLED', cancelReason: `입금 기한(${PAY_DAYS}일) 경과` } }),
      db.listing.update({ where: { id: d.listingId }, data: { status: 'ENDED' } }),
      db.auctionDeposit.updateMany({ where: { listingId: d.listingId, userId: d.buyerId, status: 'HELD' }, data: { status: 'FORFEITED', settledAt: new Date() } }),
    ]);
    await audit(null, 'DEAL_EXPIRED', d.id);
  }
  return late.length;
}

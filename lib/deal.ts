import crypto from 'crypto';
import { db } from './db';
import { SITE } from './site';
import { ONLINE_ASSETS } from './cats';
import { refundPayment } from './payments';
import { audit } from './audit';

export const DUE_DAYS = 10; // 낙찰 후 실사 기간 (7~14일 권장)
export const PAY_DAYS = 3; // 에스크로 입금 기한

export function amounts(price: number, feeRate = SITE.feeRate) {
  const fee = Math.round(price * feeRate);
  const escrow = Math.max(1, Math.round(price * SITE.escrowRate));
  const buyerEscrow = Math.ceil(escrow / 2);
  const sellerEscrow = escrow - buyerEscrow;
  return { fee, escrow, buyerPays: price + buyerEscrow, sellerGets: price - fee - sellerEscrow, buyerEscrow, sellerEscrow };
}
export const orderId = (p: string) => `${p}_${crypto.randomBytes(9).toString('base64url')}`;

type Tx = Omit<typeof db, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends' | '$use'>;

export async function createDeal(tx: Tx, listing: { id: string; sellerId: string; hasCustomerData: boolean }, buyerId: string, price: number, source: string) {
  const a = amounts(price);
  const tasks = [
    ...ONLINE_ASSETS.filter(([k]) => k !== 'customer' || listing.hasCustomerData).map(([, label]) => ({ label, owner: 'SELLER' })),
    ...(listing.hasCustomerData ? [{ label: '고객에게 개인정보 이전 사실·받는 자·거부 방법 통지 (개인정보보호법 제27조)', owner: 'SELLER' }] : []),
    { label: '양도인 폐업 또는 사업자 정리, 양수인 사업자 등록 (해당 시)', owner: 'SELLER' },
    { label: '실사 자료 확인: 정산 내역, 부가세 신고서, 광고 계정, 트래픽', owner: 'BUYER' },
    { label: '이전받은 자산 접속·작동 확인', owner: 'BUYER' },
    { label: '기타소득 원천징수 대상 여부 세무사 확인 (영업권 대가, 개인 양도인)', owner: 'BUYER' },
  ];
  return tx.deal.create({
    data: {
      listingId: listing.id, buyerId, sellerId: listing.sellerId, source, price,
      feeRate: SITE.feeRate, feeAmount: a.fee, escrowFee: a.escrow,
      dueDiligenceEndsAt: new Date(Date.now() + DUE_DAYS * 864e5), orderId: orderId('deal'),
      tasks: { create: tasks.map((t, i) => ({ ...t, order: i })) },
    },
  });
}

/** 마감된 경매를 정리: 낙찰이면 거래방 생성, 아니면 유찰. 입찰보증금은 낙찰자 외 전원 환불. */
export async function finalizeAuction(listingId: string) {
  const l = await db.listing.findUnique({ where: { id: listingId } });
  if (!l || l.saleType !== 'AUCTION' || l.status !== 'LIVE' || l.finalizedAt || !l.endsAt || l.endsAt > new Date()) return;
  const won = !!l.highBidderId && (!l.reserve || l.currentBid >= l.reserve);
  const done = await db.$transaction(async (tx) => {
    const r = await tx.listing.updateMany({ where: { id: l.id, finalizedAt: null }, data: { finalizedAt: new Date(), status: won ? 'IN_DEAL' : 'ENDED' } });
    if (!r.count) return null;
    if (won) await createDeal(tx, l, l.highBidderId!, l.currentBid, 'AUCTION');
    return true;
  });
  if (!done) return;
  await audit(null, won ? 'AUCTION_WON' : 'AUCTION_UNSOLD', l.id, { price: l.currentBid, winner: l.highBidderId });
  const deps = await db.auctionDeposit.findMany({ where: { listingId: l.id, status: 'HELD' } });
  for (const d of deps) {
    if (won && d.userId === l.highBidderId) continue; // 낙찰자 보증금은 에스크로 입금 후 환불, 미입금 시 몰수
    const r = await refundPayment(d.paymentKey, '경매 종료 입찰보증금 환불');
    if (r.ok) await db.auctionDeposit.update({ where: { id: d.id }, data: { status: 'REFUNDED', settledAt: new Date() } });
  }
}

export async function finalizeDue() {
  const due = await db.listing.findMany({ where: { saleType: 'AUCTION', status: 'LIVE', finalizedAt: null, endsAt: { lte: new Date() } }, select: { id: true } });
  for (const d of due) await finalizeAuction(d.id);
  return due.length;
}

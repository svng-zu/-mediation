'use server';
import { redirect } from 'next/navigation';
import { db } from '../db';
import { requireVerified, requireAdmin, clientIp } from '../auth';
import { audit } from '../audit';
import { amounts } from '../deal';
import { payoutSeller, refundPayment } from '../payments';
import { completePayment } from '../paydone';
import { paymentMode } from '../site';

const back = (path: string, err: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}err=${encodeURIComponent(err)}`);
const ok = (path: string, msg: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}ok=${encodeURIComponent(msg)}`);

async function load(fd: FormData) {
  const id = String(fd.get('dealId') || '');
  const u = await requireVerified(`/deals/${id}`);
  const d = await db.deal.findUnique({ where: { id }, include: { tasks: true, listing: true } });
  if (!d || (d.buyerId !== u.id && d.sellerId !== u.id && u.role !== 'ADMIN')) redirect('/me');
  return { u, d: d!, path: `/deals/${id}` };
}

export async function setContractType(fd: FormData) {
  const { u, d, path } = await load(fd);
  if (d.sellerId !== u.id && d.buyerId !== u.id) return back(path, '권한이 없어요.');
  const t = String(fd.get('contractType')) === 'BUSINESS' ? 'BUSINESS' : 'ASSET';
  await db.deal.update({ where: { id: d.id }, data: { contractType: t } });
  ok(path, '계약 유형을 저장했어요.');
}

export async function startDealPayment(fd: FormData) {
  const { u, d, path } = await load(fd);
  if (d.buyerId !== u.id) return back(path, '매수자만 결제할 수 있어요.');
  if (d.status !== 'AWAITING_PAYMENT') return back(path, '이미 결제됐거나 결제할 수 없는 상태예요.');
  if (!d.contractType) return back(path, '먼저 계약 유형을 골라 주세요.');
  redirect(`/pay/${d.orderId}`);
}

export async function toggleTask(fd: FormData) {
  const { u, d, path } = await load(fd);
  const t = d.tasks.find((x) => x.id === String(fd.get('taskId')));
  if (!t) return back(path, '항목을 찾을 수 없어요.');
  const mine = (t.owner === 'SELLER' && d.sellerId === u.id) || (t.owner === 'BUYER' && d.buyerId === u.id);
  if (!mine) return back(path, '상대방 항목은 체크할 수 없어요.');
  if (!['FUNDED', 'INSPECTING'].includes(d.status)) return back(path, '에스크로 입금 후 진행할 수 있어요.');
  await db.dealTask.update({ where: { id: t.id }, data: { doneAt: t.doneAt ? null : new Date(), note: String(fd.get('note') || t.note || '').slice(0, 300) || null } });
  redirect(path);
}

export async function sellerDone(fd: FormData) {
  const { u, d, path } = await load(fd);
  if (d.sellerId !== u.id || d.status !== 'FUNDED') return back(path, '지금은 이전 완료를 알릴 수 없어요.');
  const left = d.tasks.filter((t) => t.owner === 'SELLER' && !t.doneAt);
  if (left.length) return back(path, `판매자 이전 항목 ${left.length}개가 남았어요. 해당 없는 항목은 메모에 '해당 없음'이라 적고 체크해 주세요.`);
  await db.deal.update({ where: { id: d.id }, data: { status: 'INSPECTING', sellerDoneAt: new Date() } });
  await audit(u.id, 'DEAL_SELLER_DONE', d.id, {}, await clientIp());
  ok(path, '이전 완료를 알렸어요. 매수자가 검수하면 대금이 지급돼요.');
}

export async function buyerApprove(fd: FormData) {
  const { u, d, path } = await load(fd);
  if (d.buyerId !== u.id || d.status !== 'INSPECTING') return back(path, '지금은 검수 승인을 할 수 없어요.');
  const left = d.tasks.filter((t) => t.owner === 'BUYER' && !t.doneAt);
  if (left.length) return back(path, `매수자 확인 항목 ${left.length}개가 남았어요.`);
  if (!fd.get('agree')) return back(path, '승인하면 대금이 판매자에게 지급된다는 내용에 동의해 주세요.');
  const a = amounts(d.price, d.feeRate);
  const p = await payoutSeller(d.id, a.sellerGets * 10000);
  if (!p.ok) return back(path, '지급 요청에 실패했어요. 잠시 후 다시 시도해 주세요.');
  await db.$transaction([
    db.deal.update({ where: { id: d.id }, data: { status: 'RELEASED', buyerApprovedAt: new Date(), releasedAt: new Date() } }),
    db.listing.update({ where: { id: d.listingId }, data: { status: 'SOLD' } }),
  ]);
  await audit(u.id, 'DEAL_RELEASED', d.id, { sellerGets: a.sellerGets, recordedOnly: p.recordedOnly }, await clientIp());
  ok(path, '검수를 승인했어요. 판매자에게 대금 지급을 요청했어요.');
}

export async function openDispute(fd: FormData) {
  const { u, d, path } = await load(fd);
  const reason = String(fd.get('reason') || '').trim().slice(0, 2000);
  if (!reason) return back(path, '사유를 적어 주세요.');
  if (!['AWAITING_PAYMENT', 'FUNDED', 'INSPECTING'].includes(d.status)) return back(path, '지금 상태에서는 분쟁을 열 수 없어요.');
  await db.$transaction([
    db.dispute.create({ data: { dealId: d.id, openedById: u.id, reason: (fd.get('ddMismatch') ? '[실사 불일치] ' : '') + reason } }),
    db.deal.update({ where: { id: d.id }, data: { status: 'DISPUTED' } }),
  ]);
  await audit(u.id, 'DISPUTE_OPENED', d.id, {}, await clientIp());
  ok(path, '분쟁을 접수했어요. 처리될 때까지 대금 지급이 멈춰요. 관리자가 양쪽 이야기를 듣고 결과를 알려 드려요.');
}

/** 결제 테스트 모드 전용 */
export async function mockPay(fd: FormData) {
  const orderId = String(fd.get('orderId') || '');
  await requireVerified(`/pay/${orderId}`);
  if (paymentMode() !== 'mock') return back(`/pay/${orderId}`, '테스트 결제가 꺼져 있어요.');
  const r = await completePayment(orderId, 'mock_' + orderId, null);
  if (!r.ok) return back(`/pay/${orderId}`, r.error || '결제 처리 실패');
  redirect(r.next + '?ok=' + encodeURIComponent('결제가 완료됐어요. 대금은 결제대행사가 보관해요.'));
}

export async function adminResolve(fd: FormData) {
  const admin = await requireAdmin();
  const did = String(fd.get('disputeId'));
  const outcome = String(fd.get('outcome'));
  const note = String(fd.get('note') || '').slice(0, 1000);
  const dis = await db.dispute.findUnique({ where: { id: did }, include: { deal: true } });
  if (!dis || dis.status !== 'OPEN') return back('/admin?tab=disputes', '처리할 분쟁이 없어요.');
  const d = dis.deal;
  if (outcome === 'RELEASE') {
    if (!d.fundedAt) return back('/admin?tab=disputes', '입금 전 거래는 지급할 수 없어요.');
    const a = amounts(d.price, d.feeRate);
    await payoutSeller(d.id, a.sellerGets * 10000);
    await db.$transaction([
      db.deal.update({ where: { id: d.id }, data: { status: 'RELEASED', releasedAt: new Date() } }),
      db.listing.update({ where: { id: d.listingId }, data: { status: 'SOLD' } }),
      db.dispute.update({ where: { id: did }, data: { status: 'RESOLVED_RELEASE', resolution: note } }),
    ]);
  } else if (outcome === 'REFUND') {
    if (d.paymentKey) { const r = await refundPayment(d.paymentKey, '분쟁 결과 환불'); if (!r.ok) return back('/admin?tab=disputes', r.error || '환불 실패'); }
    await db.$transaction([
      db.deal.update({ where: { id: d.id }, data: { status: 'CANCELLED', cancelReason: note || '분쟁 결과 환불' } }),
      db.listing.update({ where: { id: d.listingId }, data: { status: 'ENDED' } }),
      db.dispute.update({ where: { id: did }, data: { status: 'RESOLVED_REFUND', resolution: note } }),
    ]);
  } else if (outcome === 'RESUME') {
    await db.$transaction([
      db.deal.update({ where: { id: d.id }, data: { status: d.sellerDoneAt ? 'INSPECTING' : d.fundedAt ? 'FUNDED' : 'AWAITING_PAYMENT' } }),
      db.dispute.update({ where: { id: did }, data: { status: 'RESOLVED_RESUME', resolution: note } }),
    ]);
  }
  await audit(admin.id, 'DISPUTE_' + outcome, d.id, { note });
  ok('/admin?tab=disputes', '분쟁을 처리했어요.');
}

import { paymentMode } from './site';
// 결제 어댑터. 대금은 PG(토스페이먼츠)가 보관하고 넘김 계좌를 거치지 않습니다.
// mock: 테스트용 가상 결제 / toss: 토스페이먼츠 결제위젯(테스트·라이브 키) + 승인·취소 API
// 판매자 지급(release)은 PG 지급대행 계약이 필요합니다. 계약 전에는 지급 요청을 기록만 합니다.
const TOSS = 'https://api.tosspayments.com/v1';
function auth() {
  const s = process.env.TOSS_SECRET_KEY;
  if (!s) throw new Error('TOSS_SECRET_KEY가 없어요');
  return 'Basic ' + Buffer.from(s + ':').toString('base64');
}
export async function confirmPayment(paymentKey: string, orderId: string, amountWon: number) {
  if (paymentMode() === 'mock') return { ok: true, paymentKey: paymentKey || 'mock_' + orderId };
  const r = await fetch(`${TOSS}/payments/confirm`, {
    method: 'POST', headers: { Authorization: auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentKey, orderId, amount: amountWon }),
  });
  const j = await r.json();
  return r.ok ? { ok: true, paymentKey: j.paymentKey } : { ok: false, error: j.message || '결제 승인 실패' };
}
export async function refundPayment(paymentKey: string | null, reason: string) {
  if (!paymentKey || paymentMode() === 'mock') return { ok: true };
  const r = await fetch(`${TOSS}/payments/${encodeURIComponent(paymentKey)}/cancel`, {
    method: 'POST', headers: { Authorization: auth(), 'Content-Type': 'application/json' }, body: JSON.stringify({ cancelReason: reason.slice(0, 200) }),
  });
  const j = await r.json();
  return r.ok ? { ok: true } : { ok: false, error: j.message || '환불 실패' };
}
export async function payoutSeller(dealId: string, amountWon: number) {
  // TODO: PG 지급대행 계약 후 연동 (예: 토스페이먼츠 지급대행 API). 지금은 지급 요청만 기록.
  return { ok: true, recordedOnly: paymentMode() !== 'mock', dealId, amountWon };
}

import { NextRequest, NextResponse } from 'next/server';
import { completePayment } from '@/lib/paydone';
export async function GET(req: NextRequest) {
  const u = req.nextUrl;
  const orderId = u.searchParams.get('orderId') || '', paymentKey = u.searchParams.get('paymentKey') || '', amount = Number(u.searchParams.get('amount'));
  const r = await completePayment(orderId, paymentKey, amount);
  const to = r.ok ? `${r.next}?ok=${encodeURIComponent('결제가 완료됐어요. 대금은 결제대행사가 보관해요.')}` : `/pay/${orderId}?err=${encodeURIComponent(r.error || '결제 실패')}`;
  return NextResponse.redirect(new URL(to, req.url));
}

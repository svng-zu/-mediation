'use client';
import { useEffect, useRef, useState } from 'react';
declare global { interface Window { TossPayments?: any } }
export default function TossPay(p: { clientKey: string; customerKey: string; amount: number; orderId: string; orderName: string; email: string; name: string }) {
  const w = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!p.clientKey) { setErr('TOSS_CLIENT_KEY가 설정되지 않았어요.'); return; }
    const s = document.createElement('script');
    s.src = 'https://js.tosspayments.com/v2/standard';
    s.onload = async () => {
      try {
        const tp = window.TossPayments(p.clientKey);
        const widgets = tp.widgets({ customerKey: p.customerKey });
        await widgets.setAmount({ currency: 'KRW', value: p.amount });
        await widgets.renderPaymentMethods({ selector: '#toss-methods', variantKey: 'DEFAULT' });
        await widgets.renderAgreement({ selector: '#toss-agree', variantKey: 'AGREEMENT' });
        w.current = widgets; setReady(true);
      } catch (e: any) { setErr(e?.message || '결제창을 불러오지 못했어요.'); }
    };
    s.onerror = () => setErr('결제 모듈을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    document.head.appendChild(s);
  }, [p.clientKey, p.customerKey, p.amount]);
  return (
    <div className="stack">
      <div id="toss-methods" /><div id="toss-agree" />
      {err && <div className="err-box">{err}</div>}
      <button className="btn ink full" disabled={!ready} onClick={async () => {
        try {
          await w.current.requestPayment({ orderId: p.orderId, orderName: p.orderName, customerEmail: p.email, customerName: p.name,
            successUrl: `${location.origin}/api/payments/toss/success`, failUrl: `${location.origin}/pay/${p.orderId}` });
        } catch (e: any) { setErr(e?.message || '결제가 취소됐어요.'); }
      }}>{p.amount.toLocaleString('ko-KR')}원 결제하기</button>
    </div>
  );
}

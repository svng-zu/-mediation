'use client';
import { useState } from 'react';
export default function Withholding({ price }: { price: number }) {
  const [v, setV] = useState(price);
  const won = (m: number) => Math.round(m * 10000).toLocaleString('ko-KR') + '원';
  return (
    <div className="stack">
      <div><label htmlFor="wh">영업권(권리금) 해당 금액 (만원)</label><input id="wh" type="number" inputMode="numeric" value={v} onChange={(e) => setV(Number(e.target.value) || 0)} /></div>
      <div className="kv"><span>필요경비 60% 의제 후 기타소득금액</span><span className="num">{won(v * 0.4)}</span></div>
      <div className="kv"><span><b>원천징수액 (지방세 포함 22%, 지급액의 8.8%)</b></span><span className="num"><b>{won(v * 0.088)}</b></span></div>
      <p className="hint">양도인이 개인이고 영업권 대가를 받는 경우 양수인이 지급할 때 떼어 다음 달 10일까지 신고·납부해요(소득세법 제21조). 부동산과 함께 넘기면 양도소득세 대상일 수 있어요. 세무사 확인을 받으세요.</p>
    </div>
  );
}

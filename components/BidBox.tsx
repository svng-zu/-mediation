'use client';
import { useState } from 'react';
import Submit from './Submit';
const won = (v: number) => (v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? ' ' + (v % 10000).toLocaleString('ko-KR') + '만' : ''}원` : `${v.toLocaleString('ko-KR')}만원`);
export default function BidBox({ listingId, min, inc, buyNow, action }: { listingId: string; min: number; inc: number; buyNow: number | null; action: (fd: FormData) => void }) {
  const [v, setV] = useState(min);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="listingId" value={listingId} />
      <div><label htmlFor="amt">입찰 금액 (만원)</label>
        <input id="amt" name="amount" type="number" inputMode="numeric" min={min} step={inc} value={v} onChange={(e) => setV(Number(e.target.value) || 0)} />
        <p className="hint">최소 {won(min)}, {won(inc)} 단위 · 입력한 금액 {won(v)}</p></div>
      <div className="quick">{[1, 2, 5, 10].map((k) => <button type="button" key={k} className="btn" onClick={() => setV((x) => Math.max(min, x) + k * inc)}>+{won(k * inc)}</button>)}</div>
      <Submit className="btn ink full" confirm={`${won(v)}에 입찰할까요? 입찰은 취소할 수 없어요.`}>입찰하기</Submit>
      {buyNow && buyNow >= min && <Submit className="btn line full" name="buyNow" value="1" confirm={`${won(buyNow)}에 즉시 구매할까요? 경매가 바로 끝나고 거래방이 열려요.`}>{won(buyNow)}에 즉시 구매</Submit>}
    </form>
  );
}

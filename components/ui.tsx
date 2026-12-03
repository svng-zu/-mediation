import Link from 'next/link';
import { CATS, catLabel } from '@/lib/cats';
import { won, users as fmtUsers, mult, left } from '@/lib/fmt';
import Countdown from './Countdown';

export function Icon({ cat, size = 24 }: { cat: string; size?: number }) {
  const d = CATS[cat]?.icon ?? CATS.toy.icon;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ fill: 'none', stroke: 'var(--t1)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
      <path d={d} />
    </svg>
  );
}

type L = {
  id: string; tier: string; category: string; saleType: string; status: string; verified: boolean; title: string; tagline: string;
  region: string | null; price: number | null; revenue: number; profit: number; users: number; startPrice: number | null;
  currentBid: number; bidCount: number; endsAt: Date | null; files?: { id: string }[];
};
export const priceOf = (l: L) => (l.saleType === 'AUCTION' ? l.currentBid || l.startPrice || 0 : l.price || 0);
const isLive = (l: L) => l.status === 'LIVE' && (!l.endsAt || l.endsAt > new Date());

export function Badge({ l }: { l: L }) {
  if (l.status === 'SOLD') return <span className="badge d">거래완료</span>;
  if (l.status === 'IN_DEAL') return <span className="badge d">거래 진행 중</span>;
  if (l.status === 'ENDED' || (l.saleType === 'AUCTION' && !isLive(l))) return <span className="badge d">마감</span>;
  if (l.saleType === 'AUCTION') return <span className="badge">경매</span>;
  if (l.saleType === 'ADVISOR') return <span className="badge s">자문사 연결</span>;
  if (l.saleType === 'OFFER') return <span className="badge s">가격 제안</span>;
  return <span className="badge s">매매</span>;
}

export function ListingCard({ l }: { l: L }) {
  const p = priceOf(l), live = l.saleType === 'AUCTION' && isLive(l), equity = l.tier === 'EQUITY';
  const photo = l.files?.[0];
  return (
    <Link className="lc" href={`/listings/${l.id}`}>
      <div className="img ic">
        {photo && !equity ? <img src={`/api/files/${photo.id}`} alt="" loading="lazy" /> : <Icon cat={l.category} size={40} />}
        <Badge l={l} />
      </div>
      <div>
        <div className="mut">{catLabel(l.category)}{l.region ? `, ${l.region}` : ''}{l.verified ? ', 매출 확인' : ''}</div>
        <div className="tt">{l.title}</div>
        <div className="sub" style={{ fontSize: 14, marginTop: 2 }}>{l.tagline}</div>
      </div>
      <div className="mets">
        <div className="hl" style={{ gridColumn: '1/-1' }}>
          <span>{equity ? '희망 가격' : l.saleType === 'AUCTION' ? (l.currentBid ? '현재가' : '시작가') : '매매가'}</span>
          <b className="num">{p ? won(p) : '협의'}</b>
          {live && <Countdown end={l.endsAt!.toISOString()} className="num" style={{ color: 'var(--red)', fontWeight: 700, fontSize: 13 }} />}
        </div>
        <div><span>월 매출</span><b className="num">{l.revenue ? won(l.revenue) : '수익 전'}</b></div>
        <div><span>월 순이익</span><b className="num">{l.profit ? won(l.profit) : '—'}</b></div>
        <div><span>{l.profit ? '수익 배수' : '월 사용자'}</span><b className="num">{l.profit ? mult(p, l.profit) : fmtUsers(l.users)}</b></div>
      </div>
    </Link>
  );
}

export function LotRow({ l, no }: { l: L; no: number }) {
  return (
    <li>
      <Link className="lotr" href={`/listings/${l.id}`}>
        <span className="lotno">로트<b className="num">{String(no).padStart(3, '0')}</b></span>
        <span className="tile"><Icon cat={l.category} /></span>
        <span><span className="tt">{l.title}</span><br /><span className="mut">{catLabel(l.category)}, 월 매출 {l.revenue ? won(l.revenue) : '없음'}, 입찰 {l.bidCount}건</span></span>
        <span className="pr"><span className="mut">{l.currentBid ? '현재가' : '시작가'}</span><br /><b className="num">{won(priceOf(l))}</b>
          <Countdown end={l.endsAt!.toISOString()} className="cdm num" /></span>
        <Countdown end={l.endsAt!.toISOString()} className="cd cdc num" />
      </Link>
    </li>
  );
}

export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const e = typeof sp.err === 'string' ? sp.err : null, o = typeof sp.ok === 'string' ? sp.ok : null;
  return <>{e && <div className="err-box" role="alert">{e}</div>}{o && <div className="ok-box" role="status">{o}</div>}</>;
}
export { left };

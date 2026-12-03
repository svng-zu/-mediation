import Link from 'next/link';
import { db } from '@/lib/db';
import { search, cardSelect } from '@/lib/query';
import { finalizeDue } from '@/lib/deal';
import { sweepDeals } from '@/lib/paydone';
import Filters, { SortLinks } from '@/components/Filters';
import { ListingCard, LotRow } from '@/components/ui';
export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await finalizeDue(); await sweepDeals();
  const [list, live, liveCount, bids] = await Promise.all([
    search(sp),
    db.listing.findMany({ where: { saleType: 'AUCTION', status: 'LIVE', endsAt: { gt: new Date() } }, orderBy: { endsAt: 'asc' }, take: 5, select: cardSelect }),
    db.listing.count({ where: { status: 'LIVE' } }),
    db.bid.count(),
  ]);
  const auctionCount = await db.listing.count({ where: { saleType: 'AUCTION', status: 'LIVE', endsAt: { gt: new Date() } } });
  return (
    <>
      <div className="hello"><h1>스타트업과 온라인 사업,<br />오프라인 매장까지 사고팝니다</h1>
        <p className="sub">SaaS, 앱, 사이드 프로젝트부터 음식점과 매장까지. 매출, 사용자, 수익 배수로 비교하고 가격을 정하거나 경매로 거래하세요.</p></div>
      <Filters sp={sp} base="/" />
      <div className="sum"><div><b className="num">{liveCount}</b><span>거래 가능 매물</span></div><div><b className="num">{auctionCount}</b><span>진행 중 경매</span></div><div><b className="num">{bids}</b><span>누적 입찰</span></div></div>
      <section className="sec"><div className="sh"><h2>곧 마감되는 경매</h2><Link className="sub" href="/auctions" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>전체 경매 보기</Link></div>
        {live.length ? <ul className="lots">{live.map((l, i) => <LotRow key={l.id} l={l} no={i + 1} />)}</ul> : <div className="empty" style={{ borderTop: 0 }}>진행 중인 경매가 없어요. <Link href="/sell">경매 열기</Link></div>}
      </section>
      <section className="sec"><div className="sh"><h2>전체 매물 <span className="mut num">{list.length}</span></h2><SortLinks sp={sp} base="/" /></div>
        {list.length ? <div className="grid">{list.map((l) => <ListingCard key={l.id} l={l} />)}</div>
          : <div className="empty" style={{ borderTop: 0 }}>{Object.keys(sp).length ? '조건에 맞는 매물이 없어요. 검색어나 분야를 바꿔 보세요.' : <>아직 등록된 매물이 없어요. <Link href="/sell">첫 매물 올리기</Link></>}</div>}
      </section>
    </>
  );
}

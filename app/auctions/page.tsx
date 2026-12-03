import Link from 'next/link';
import { search } from '@/lib/query';
import { finalizeDue } from '@/lib/deal';
import Filters, { SortLinks } from '@/components/Filters';
import { ListingCard, LotRow } from '@/components/ui';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await finalizeDue();
  const list = await search({ ...sp, grp: 'ONLINE' }, true);
  const live = list.filter((l) => l.status === 'LIVE' && l.endsAt && l.endsAt > new Date()).sort((a, b) => +a.endsAt! - +b.endsAt!);
  const done = list.filter((l) => !live.includes(l));
  return (
    <>
      <div className="hello"><h1>경매</h1><p className="sub">경매는 온라인 사업 자산에만 열려요. 본인인증과 비밀유지 동의, 입찰보증금 예치 후 입찰할 수 있고, 마감 2분 전에 입찰이 들어오면 마감이 2분 늘어나요.</p></div>
      <section className="sec"><div className="sh"><h2>진행 중 <span className="mut num">{live.length}</span></h2><SortLinks sp={sp} base="/auctions" /></div>
        {live.length ? <ul className="lots">{live.map((l, i) => <LotRow key={l.id} l={l} no={i + 1} />)}</ul> : <div className="empty" style={{ borderTop: 0 }}>진행 중인 경매가 없어요. <Link href="/sell">경매 열기</Link></div>}
      </section>
      {done.length > 0 && <section className="sec"><div className="sh"><h2>마감된 경매 <span className="mut num">{done.length}</span></h2></div><div className="grid">{done.map((l) => <ListingCard key={l.id} l={l} />)}</div></section>}
    </>
  );
}

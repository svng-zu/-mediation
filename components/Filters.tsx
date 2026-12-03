import Link from 'next/link';
import { CATS, TIERS } from '@/lib/cats';
export default function Filters({ sp, base }: { sp: Record<string, string>; base: string }) {
  const q = (o: Record<string, string>) => { const p = new URLSearchParams({ ...sp, ...o }); for (const [k, v] of [...p]) if (!v || v === 'all') p.delete(k); const s = p.toString(); return s ? `${base}?${s}` : base; };
  const grp = sp.grp || 'all', cat = sp.cat || 'all';
  return (
    <>
      <form className="search" role="search" action={base}>
        {sp.grp && <input type="hidden" name="grp" value={sp.grp} />}
        <input name="q" type="search" placeholder="이름, 분야, 기술 스택, 지역으로 검색" defaultValue={sp.q || ''} aria-label="매물 검색" />
        <button type="submit">검색</button>
      </form>
      <div className="chips">
        {[['all', '전체'], ...Object.entries(TIERS).map(([k, v]) => [k, v.label])].map(([k, t]) => (
          <Link key={k} className="chip" href={q({ grp: k, cat: '' })} aria-pressed={grp === k} style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center' }}>{t}</Link>
        ))}
      </div>
      <div className="chips" style={{ marginTop: 0, borderBottom: 0 }}>
        {[['all', '모든 분야'], ...Object.entries(CATS).filter(([, v]) => grp === 'all' || v.tier === grp).map(([k, v]) => [k, v.label])].map(([k, t]) => (
          <Link key={k} className="chip" href={q({ cat: k })} aria-pressed={cat === k} style={{ fontSize: 14, minHeight: 40, display: 'inline-flex', alignItems: 'center' }}>{t}</Link>
        ))}
        <Link className="chip" href={q({ v: sp.v === '1' ? '' : '1' })} aria-pressed={sp.v === '1'} style={{ fontSize: 14, minHeight: 40, display: 'inline-flex', alignItems: 'center' }}>매출 확인 매물만</Link>
      </div>
    </>
  );
}
export function SortLinks({ sp, base }: { sp: Record<string, string>; base: string }) {
  const cur = sp.sort || 'new';
  return (
    <div className="row" style={{ gap: 4 }}>
      {[['new', '최신순'], ['low', '낮은 가격순'], ['end', '마감 임박순']].map(([k, t]) => {
        const p = new URLSearchParams({ ...sp, sort: k });
        return <Link key={k} href={`${base}?${p}`} className="sub" style={{ fontSize: 14, padding: '6px 6px', fontWeight: cur === k ? 700 : 400, color: cur === k ? 'var(--t1)' : undefined }}>{t}</Link>;
      })}
    </div>
  );
}

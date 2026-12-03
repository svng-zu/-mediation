import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { catLabel, TIERS } from '@/lib/cats';
import { won, users as fmtUsers, mult, payback, dt, maskName } from '@/lib/fmt';
import { finalizeAuction, amounts, DUE_DAYS, PAY_DAYS } from '@/lib/deal';
import { signNda, toggleWatch, reportListing, startThread, requestExpert, buyFixed, startDeposit, placeBid, sellerAction } from '@/lib/actions/listing';
import { Icon, Badge, Flash, priceOf } from '@/components/ui';
import Countdown from '@/components/Countdown';
import Submit from '@/components/Submit';
import BidBox from '@/components/BidBox';
export const dynamic = 'force-dynamic';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params; const sp = await searchParams;
  await finalizeAuction(id);
  const [u, l] = await Promise.all([
    currentUser(),
    db.listing.findUnique({ where: { id }, include: { seller: true, files: { select: { id: true, kind: true, name: true, mime: true, size: true } } } }),
  ]);
  if (!l) notFound();
  const isSeller = u?.id === l.sellerId, isAdmin = u?.role === 'ADMIN';
  if (!['LIVE', 'IN_DEAL', 'ENDED', 'SOLD'].includes(l.status) && !isSeller && !isAdmin) notFound();
  const nda = u ? await db.nda.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } }) : null;
  const canSee = isSeller || isAdmin || !!nda;
  const watched = u ? !!(await db.watch.findUnique({ where: { userId_listingId: { userId: u.id, listingId: id } } })) : false;
  const dep = u ? await db.auctionDeposit.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } }) : null;
  const bids = l.saleType === 'AUCTION' ? await db.bid.findMany({ where: { listingId: id }, orderBy: { amount: 'desc' }, take: 30, include: { user: { select: { name: true } } } }) : [];
  const myDeal = u ? await db.deal.findFirst({ where: { listingId: id, OR: [{ buyerId: u.id }, { sellerId: u.id }] }, orderBy: { createdAt: 'desc' } }) : null;
  const pub = l.publicInfo as any, priv = l.privateInfo as any;
  const p = priceOf(l), pb = payback(p, l.profit), live = l.status === 'LIVE' && (!l.endsAt || l.endsAt > new Date());
  const photos = l.files.filter((f) => f.kind === 'PHOTO'), proofs = l.files.filter((f) => f.kind === 'PROOF');
  const equity = l.tier === 'EQUITY', offline = l.tier === 'OFFLINE';
  const path = `/listings/${id}`;
  const verified = !!u?.phoneVerifiedAt;
  const loginHref = `/auth/login?next=${encodeURIComponent(path)}`, verifyHref = `/auth/verify?next=${encodeURIComponent(path)}`;

  const rows: [string, string][] = offline
    ? [['분야', catLabel(l.category)], ['지역', l.region || '—'], ['보증금', won(pub.deposit)], ['월세', won(pub.rent)], ['면적', pub.area ? pub.area + '평' : '—'], ['남은 임대 기간', pub.leaseLeft || '—'], ['임대인 동의', pub.landlordOk || '—'],
       ['권리금 구성', `시설 ${won(pub.keyFacility)} · 영업 ${won(pub.keyBusiness)} · 바닥 ${won(pub.keyFloor)}`], ['영업신고 승계', pub.license || '—'], ['직원 고용승계', pub.staffKeep || '—'], ['리스 장비', pub.leases || '—'], ['개업', l.since ? l.since + '년' : '—']]
    : equity
    ? [['분야', catLabel(l.category)], ['매각 지분', pub.stake || '—'], ['투자 이력', pub.invested || '—'], ['팀 규모', l.team ? l.team + '명' : '—'], ['설립', l.since ? l.since + '년' : '—']]
    : [['분야', catLabel(l.category)], ['수익 모델', pub.model || '—'], ['기술 스택', pub.stack || '—'], ['트래픽 유입', pub.traffic || '—'], ['운영 시작', l.since ? l.since + '년' : '—'], ['팀 규모', l.team ? l.team + '명' : '1인'], ['주당 운영 시간', pub.hours ? pub.hours + '시간' : '—'], ['넘기는 자산', pub.assets || '—'], ['고객 개인정보 포함', l.hasCustomerData ? '포함 (이전 시 고객 통지 필요)' : '없음']];

  const a = p ? amounts(p) : null;
  let panel: React.ReactNode;
  if (equity) {
    panel = (<>
      <p className="sub">법인 지분 거래는 넘김이 직접 중개하거나 결제하지 않아요. 제휴 M&amp;A 자문사가 비밀유지계약, 실사, 주식양수도계약을 진행해요.</p>
      {u && !isSeller ? <form action={requestExpert} className="stack"><input type="hidden" name="listingId" value={id} /><input type="hidden" name="kind" value="MNA" />
        <div><label htmlFor="note">자문사에게 남길 말</label><textarea id="note" name="note" style={{ minHeight: 90 }} placeholder="인수 목적, 예산 범위" /></div>
        <Submit className="btn ink full" disabled={!verified}>M&amp;A 자문사 연결 신청</Submit>{!verified && <p className="hint"><Link href={verifyHref}>본인인증</Link> 후 신청할 수 있어요.</p>}</form>
        : !u && <Link className="btn ink full" href={loginHref} style={{ display: 'grid', placeItems: 'center' }}>로그인하고 연결 신청</Link>}
      <p className="mut">M&amp;A 가치평가 비용은 정부 지원(중소기업 40%, 벤처 60%)을 받을 수 있는지 자문사가 확인해 드려요.</p>
    </>);
  } else if (offline) {
    panel = (<>
      <p className="sub">매장 거래는 넘김에서 정보 확인과 문의까지 하고, 계약은 제휴 전문가가 맡아요. 권리금계약서는 행정사, 임대차 계약은 공인중개사 업무예요.</p>
      {u && !isSeller && <form action={requestExpert} className="stack"><input type="hidden" name="listingId" value={id} />
        <div><label htmlFor="kind">연결할 전문가</label><select id="kind" name="kind"><option value="ADMIN_AGENT">행정사 (권리금계약서, 영업신고 승계)</option><option value="REALTOR">공인중개사 (임대차 계약)</option><option value="TAX">세무사 (포괄양수도, 세금)</option></select></div>
        <Submit className="btn full" disabled={!verified}>전문가 연결 신청</Submit></form>}
    </>);
  } else if (l.saleType === 'FIXED') {
    panel = live && !isSeller && a ? (
      <form action={buyFixed} className="stack"><input type="hidden" name="listingId" value={id} />
        <div className="kv"><span>매매가</span><span className="num">{won(p)}</span></div>
        <div className="kv"><span>에스크로 수수료 (절반 부담)</span><span className="num">{won(a.buyerEscrow)}</span></div>
        <div className="kv"><span><b>결제 금액</b></span><span className="num"><b>{won(a.buyerPays)}</b></span></div>
        <label className="check"><input type="checkbox" name="agree" /><span>구매 신청 후 {PAY_DAYS}일 안에 에스크로로 입금하고, 실사 기간 {DUE_DAYS}일 안에 공시와 다르면 해제를 요청할 수 있다는 데 동의해요</span></label>
        {!u ? <Link className="btn ink full" href={loginHref} style={{ display: 'grid', placeItems: 'center' }}>로그인하고 구매</Link>
          : !verified ? <Link className="btn ink full" href={verifyHref} style={{ display: 'grid', placeItems: 'center' }}>본인인증하고 구매</Link>
          : !nda ? <p className="hint">아래에서 비밀유지 동의 후 구매할 수 있어요.</p>
          : <Submit className="btn ink full">에스크로로 구매 신청</Submit>}
      </form>) : null;
  } else {
    panel = (
      <div id="bid" className="stack">
        {live ? (!u ? <Link className="btn ink full" href={loginHref} style={{ display: 'grid', placeItems: 'center' }}>로그인하고 입찰</Link>
          : isSeller ? <p className="mut">내가 올린 경매예요. 입찰은 다른 회원만 할 수 있어요.</p>
          : !verified ? <Link className="btn ink full" href={verifyHref} style={{ display: 'grid', placeItems: 'center' }}>본인인증하고 입찰</Link>
          : !nda ? <p className="hint">아래에서 비밀유지 동의 후 입찰할 수 있어요.</p>
          : dep?.status !== 'HELD' ? <form action={startDeposit} className="stack"><input type="hidden" name="listingId" value={id} />
              <p className="sub">입찰하려면 보증금 <b>{won(l.depositAmount || 10)}</b>을 예치해야 해요. 결제대행사가 보관하고, 낙찰받지 못하면 경매가 끝날 때 전액 환불돼요. 낙찰 후 {PAY_DAYS}일 안에 에스크로 입금을 하지 않으면 몰수돼요.</p>
              <Submit className="btn ink full">보증금 예치하기</Submit></form>
          : <BidBox listingId={id} min={l.currentBid ? l.currentBid + (l.minInc || 1) : l.startPrice || 1} inc={l.minInc || 100} buyNow={l.buyNow} action={placeBid} />)
          : <p className="note">{l.highBidderId && l.status !== 'ENDED' ? `${l.currentBid ? won(l.currentBid) : ''}에 낙찰됐어요.` : '입찰 없이, 또는 최저낙찰가에 못 미쳐 유찰됐어요.'}</p>}
        {l.highBidderId === u?.id && live && <p style={{ color: 'var(--green)', fontWeight: 700, fontSize: 14 }}>현재 최고가 입찰자예요</p>}
        <div><h3 style={{ fontSize: 15, paddingBottom: 6, borderBottom: '1px solid var(--k)' }}>입찰 기록 <span className="mut">{l.bidCount}건</span></h3>
          <ul className="hist">{bids.length ? bids.map((b) => <li key={b.id}><span>{b.userId === u?.id ? '나' : maskName(b.user.name)}</span><span className="num" style={{ fontWeight: 700 }}>{won(b.amount)}</span><span className="mut num">{dt(b.createdAt)}</span></li>) : <li><span className="mut">아직 입찰이 없어요</span></li>}</ul></div>
      </div>);
  }

  return (
    <>
      <Link className="back" href="/">← 매물 목록</Link>
      <Flash sp={sp} />
      {l.status === 'PENDING' && <div className="warn-box">관리자 검수 중이에요. 승인되면 공개되고{l.saleType === 'AUCTION' ? ', 경매는 승인 시점부터 시작돼요' : ''}.</div>}
      {l.status === 'REJECTED' && <div className="err-box">검수에서 반려됐어요: {l.rejectReason}</div>}
      {l.status === 'HIDDEN' && <div className="err-box">공개가 중단된 매물이에요.</div>}
      {myDeal && <div className="ok-box">이 매물의 거래가 진행 중이에요. <Link href={`/deals/${myDeal.id}`} style={{ textDecoration: 'underline' }}>거래방으로 가기</Link></div>}
      <div className="detail">
        <div style={{ display: 'grid', gap: 32 }}>
          <div style={{ display: 'grid', gap: 8 }}>
            <div className="mut"><Badge l={l} />{TIERS[l.tier].label}, {catLabel(l.category)}{l.region ? `, ${l.region}` : ''}{l.verified ? ', 매출 확인됨' : ', 매출 미확인'}</div>
            <h1>{l.title}</h1><p className="sub" style={{ fontSize: 17 }}>{l.tagline}</p>
          </div>
          <div className="hero">{photos.length && !equity ? photos.map((f) => <img key={f.id} src={`/api/files/${f.id}`} alt={`${l.title} 사진`} />) : <div className="ph"><Icon cat={l.category} size={84} /></div>}</div>
          {!l.verified && <div className="warn-box">관리자가 매출 증빙을 아직 확인하지 않은 매물이에요. 계약 전에 정산 내역과 부가세 신고서를 직접 확인하세요.</div>}
          <div className="kpis">
            <div><span>월 매출</span><b className="num">{l.revenue ? won(l.revenue) : '수익 전'}</b></div>
            <div><span>월 순이익</span><b className="num">{l.profit ? won(l.profit) : '—'}</b></div>
            <div><span>{offline ? '월세' : '월 사용자'}</span><b className="num">{offline ? won(pub.rent) : fmtUsers(l.users)}</b></div>
            <div><span>{l.profit ? '수익 배수' : '매출 배수'}</span><b className="num">{p ? mult(p, l.profit || l.revenue) : '—'}</b></div>
          </div>
          {pb && <div className="card"><h3>투자금 회수</h3><p className="sub">이 가격이면 월 순이익으로 <b className="num" style={{ color: 'var(--t1)' }}>{pb}개월(약 {Math.round((pb / 12) * 10) / 10}년)</b>에 회수돼요.</p>
            <div className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (pb / 60) * 100)}%` }} /></div><p className="mut">막대 끝은 60개월이에요.{offline ? ' 돌려받는 보증금은 계산에서 뺐어요.' : ''}</p></div>}
          <div className="card" style={{ gap: 0 }}><h3 style={{ marginBottom: 4 }}>사업체 정보</h3>{rows.map(([k, v]) => <div className="kv" key={k}><span style={{ flex: 'none' }}>{k}</span><span>{v}</span></div>)}</div>
          {pub.naverPersonal && <div className="warn-box">개인사업자 스마트스토어는 계정 자체를 넘길 수 없어요. 상품, 브랜드, 상표, 고객 DB, 공급처 같은 자산만 넘기고 매수자가 새 스토어를 열어요. 리뷰와 등급은 이어지지 않아요.</div>}
          <div className="card"><h3>설명</h3><p style={{ whiteSpace: 'pre-wrap', color: 'var(--t2)' }}>{l.description}</p></div>

          <div className="card" id="private"><h3>비밀유지 정보</h3>
            {canSee ? (<>
              {Object.entries({ url: '서비스 주소', address: '정확한 주소', storeName: '상호', company: '법인명', notes: '판매자 메모' }).map(([k, t]) => priv[k] ? <div className="kv" key={k}><span style={{ flex: 'none' }}>{t}</span><span style={{ whiteSpace: 'pre-wrap' }}>{k === 'url' && /^https:\/\//.test(priv[k]) ? <a href={priv[k]} rel="noopener noreferrer" target="_blank" style={{ textDecoration: 'underline' }}>{priv[k]}</a> : priv[k]}</span></div> : null)}
              <div><div className="sub" style={{ margin: '8px 0' }}>증빙 자료 (열람 기록이 남아요)</div>
                {proofs.length ? <ul style={{ margin: 0, paddingLeft: 18 }}>{proofs.map((f) => <li key={f.id}><a href={`/api/files/${f.id}`} target="_blank" style={{ textDecoration: 'underline' }}>{f.name}</a> <span className="mut">{Math.round(f.size / 1024)}KB</span></li>)}</ul> : <p className="mut">없음</p>}</div>
              {nda && <p className="mut">{dt(nda.agreedAt)}에 비밀유지에 동의했어요.</p>}
            </>) : !u ? <div className="lock">상세 주소, 서비스 URL, 증빙 자료는 <Link href={loginHref} style={{ textDecoration: 'underline' }}>로그인</Link> 후 비밀유지 동의를 하면 볼 수 있어요.</div>
              : !verified ? <div className="lock"><Link href={verifyHref} style={{ textDecoration: 'underline' }}>본인인증</Link> 후 비밀유지 동의를 할 수 있어요.</div>
              : <form action={signNda} className="stack"><input type="hidden" name="listingId" value={id} />
                  <div className="note">이 매물에서 알게 된 정보(상호, 주소, URL, 매출 자료, 고객 정보)를 인수 검토 외 목적으로 쓰거나 제3자에게 알리지 않아요. 위반하면 판매자에게 손해를 배상하고 넘김 이용이 제한될 수 있어요.</div>
                  <label className="check"><input type="checkbox" name="agree" /><span>위 비밀유지 내용에 동의해요 (동의 일시와 IP가 기록돼요)</span></label>
                  <div><Submit className="btn ink">동의하고 상세 정보 보기</Submit></div></form>}
          </div>

          {u && !isSeller && nda && ['LIVE', 'ENDED', 'IN_DEAL'].includes(l.status) && (
            <form action={startThread} className="card"><input type="hidden" name="listingId" value={id} /><h3>판매자에게 문의</h3>
              <textarea name="body" maxLength={2000} placeholder="지표 증빙, 이전 절차, 인수인계 범위 등 궁금한 점을 적어 주세요" aria-label="문의 내용" />
              <p className="mut">문의는 판매자와 나만 볼 수 있어요. 대금은 넘김 에스크로로만 주고받고, 계좌로 직접 보내라는 요청은 거절하세요.</p>
              <div><Submit className="btn ink">문의 보내기</Submit></div></form>)}
          <details><summary>매물 신고</summary>
            {u ? <form action={reportListing} className="stack"><input type="hidden" name="listingId" value={id} /><textarea name="reason" placeholder="허위 매출, 사칭, 이전 불가 자산 등 신고 사유" aria-label="신고 사유" style={{ minHeight: 90 }} /><div><Submit className="btn">신고하기</Submit></div></form>
              : <p className="sub"><Link href={loginHref}>로그인</Link> 후 신고할 수 있어요.</p>}
          </details>
        </div>

        <aside className="panel">
          <div><div className="mut">{equity ? '희망 가격' : l.saleType === 'AUCTION' ? (l.currentBid ? '현재 최고가' : '시작가') : offline ? '희망 양도가 (권리금 포함, 보증금 제외)' : '매매가' + (l.nego ? ', 협의 가능' : '')}</div>
            <div className="big num">{p ? won(p) : '협의'}</div>
            {l.saleType === 'AUCTION' && l.endsAt && (live ? <Countdown end={l.endsAt.toISOString()} className="cdbig num" style={{ display: 'block', marginTop: 6 }} /> : null)}
            {l.saleType === 'AUCTION' && <div className="mut">{l.buyNow ? `즉시 구매 ${won(l.buyNow)}, ` : ''}최소 인상폭 {won(l.minInc || 0)}, 입찰 {l.bidCount}건{l.reserve ? (l.reserveVisible ? `, 최저낙찰가 ${won(l.reserve)}` : l.currentBid >= l.reserve ? ', 최저낙찰가 넘음' : ', 최저낙찰가 미달') : ''}</div>}
          </div>
          {panel}
          <div className="note" style={{ fontSize: 13 }}>
            <b style={{ color: 'var(--t1)' }}>판매자</b> {l.seller.bizStatus === 'VERIFIED' ? `${l.seller.bizName} (사업자 ${l.seller.bizNo?.replace(/(\d{3})(\d{2})(\d{5})/, '$1-$2-$3')})` : `개인 판매자 ${maskName(l.seller.name)}, 휴대폰 본인인증 완료`}<br />
            넘김은 통신판매중개자로 거래 당사자가 아니에요. 분쟁이 생기면 판매자 신원정보와 거래내역을 제공해요.
          </div>
          <div className="acts">
            {u && <form action={toggleWatch} style={{ flex: 1 }}><input type="hidden" name="listingId" value={id} /><Submit className="btn" style={{ width: '100%' }}>{watched ? '관심 해제' : '관심 매물 담기'}</Submit></form>}
            {(isSeller || isAdmin) && <form action={sellerAction} className="row"><input type="hidden" name="listingId" value={id} />
              {!['IN_DEAL', 'SOLD'].includes(l.status) && l.tier !== 'ONLINE' && <button className="btn" name="act" value="sold">거래완료 표시</button>}
              {l.bidCount === 0 && !['IN_DEAL', 'SOLD', 'HIDDEN'].includes(l.status) && <button className="btn" name="act" value="hide" style={{ color: 'var(--red)' }}>매물 내리기</button>}</form>}
          </div>
        </aside>
      </div>
    </>
  );
}

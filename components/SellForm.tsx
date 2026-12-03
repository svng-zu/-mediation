'use client';
import { useState } from 'react';
import Submit from './Submit';
import { CATS, TIERS, catsOf, type TierKey } from '@/lib/cats';

function F({ k, t, type = 'text', ph = '', full = false, req = false }: { k: string; t: string; type?: string; ph?: string; full?: boolean; req?: boolean }) {
  return <div style={full ? { gridColumn: '1/-1' } : undefined}><label htmlFor={`f-${k}`}>{t}{req ? ' *' : ''}</label>
    <input id={`f-${k}`} name={k} type={type} placeholder={ph} required={req} {...(type === 'number' ? { inputMode: 'numeric' as const, min: 0 } : {})} /></div>;
}

export default function SellForm({ action, err }: { action: (fd: FormData) => void; err?: string }) {
  const [tier, setTier] = useState<TierKey>('ONLINE');
  const [cat, setCat] = useState('saas');
  const [sale, setSale] = useState<'FIXED' | 'AUCTION'>('FIXED');
  const pick = (t: TierKey) => { setTier(t); setCat(catsOf(t)[0][0]); };
  return (
    <form action={action} className="form" encType="multipart/form-data">
      <div><h1>매물 등록</h1><p className="sub" style={{ marginTop: 8 }}>등록하면 관리자가 증빙을 검수한 뒤 공개해요. 상호, 주소, URL은 비밀유지 동의를 한 회원에게만 보여요.</p></div>
      {err && <div className="err-box" role="alert">{err}</div>}
      <input type="hidden" name="tier" value={tier} />
      <fieldset><legend>무엇을 파나요?</legend>
        <div className="seg" role="group" aria-label="매물 종류" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
          {(Object.keys(TIERS) as TierKey[]).map((t) => <button type="button" key={t} aria-pressed={tier === t} onClick={() => pick(t)}>{TIERS[t].label}</button>)}
        </div>
        <p className="sub">{TIERS[tier].desc}</p>
        <div className="two"><div><label htmlFor="f-cat">분야</label>
          <select id="f-cat" name="category" value={cat} onChange={(e) => setCat(e.target.value)}>{catsOf(tier).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
          {tier === 'ONLINE' && <div><label>판매 방식</label><div className="seg"><button type="button" aria-pressed={sale === 'FIXED'} onClick={() => setSale('FIXED')}>가격 정해서</button><button type="button" aria-pressed={sale === 'AUCTION'} onClick={() => setSale('AUCTION')}>경매로</button></div><input type="hidden" name="saleType" value={sale} /></div>}
        </div>
      </fieldset>

      <fieldset><legend>{tier === 'OFFLINE' ? '매장 정보' : tier === 'EQUITY' ? '익명 티저 (누구나 봄)' : '서비스 정보'}</legend>
        {tier === 'EQUITY' && <p className="warn-box" style={{ margin: 0 }}>회사를 알아볼 수 있는 이름은 쓰지 마세요. 법인명은 아래 비밀유지 칸에 적어요.</p>}
        <div className="two">
          <F k="title" t={tier === 'OFFLINE' ? '매물 제목 (상호 제외)' : tier === 'EQUITY' ? '익명 제목' : '서비스 이름'} full req ph={tier === 'OFFLINE' ? '예: 망원시장 앞 18평 브런치 카페' : tier === 'EQUITY' ? '예: B2B 물류 견적 플랫폼 (시드 단계)' : '예: 리뷰모아'} />
          <F k="tagline" t="한 줄 소개" full req />
          <F k="region" t={tier === 'OFFLINE' ? '지역 (시·구까지)' : '지역 (선택)'} ph="예: 서울 마포구" />
          <F k="since" t={tier === 'OFFLINE' ? '개업 연도' : tier === 'EQUITY' ? '설립 연도' : '운영 시작 연도'} type="number" />
          <F k="revenue" t="월 평균 매출 (만원)" type="number" ph="수익 전이면 0" />
          <F k="profit" t="월 평균 순이익 (만원)" type="number" />
          {tier !== 'OFFLINE' && <F k="users" t="월 사용자 수 (MAU·방문자)" type="number" />}
          <F k="team" t={tier === 'OFFLINE' ? '직원 수' : '팀 규모 (명)'} type="number" />
          {tier === 'ONLINE' && <><F k="model" t="수익 모델" ph="예: 구독, 광고, 판매 수수료" /><F k="stack" t="기술 스택" ph="예: Next.js, Supabase" />
            <F k="hours" t="주당 운영 시간" type="number" /><F k="traffic" t="트래픽 유입 경로" ph="예: 네이버 검색 70%" />
            <F k="assets" t="넘기는 자산" full ph="예: 소스코드, 도메인, 앱 이전, 결제 계정, 고객 DB" /></>}
          {tier === 'OFFLINE' && <><F k="deposit" t="보증금 (만원)" type="number" /><F k="rent" t="월세 (만원)" type="number" /><F k="area" t="면적 (평)" type="number" />
            <F k="leaseLeft" t="남은 임대 기간" ph="예: 2년 4개월" />
            <div><label htmlFor="f-landlordOk">임대인 동의</label><select id="f-landlordOk" name="landlordOk"><option>확인 전</option><option>동의 받음</option><option>협의 중</option></select></div>
            <F k="license" t="영업신고 승계" ph="예: 일반음식점, 1개월 내 지위승계 신고" />
            <F k="keyFacility" t="시설권리금 (만원)" type="number" /><F k="keyBusiness" t="영업권리금 (만원)" type="number" /><F k="keyFloor" t="바닥권리금 (만원)" type="number" />
            <F k="staffKeep" t="직원 고용승계" ph="예: 2명 승계 희망" /><F k="leases" t="남은 리스 장비" full ph="예: 에스프레소 머신 잔여 14개월" /></>}
          {tier === 'EQUITY' && <><F k="stake" t="매각 지분" ph="예: 100%" /><F k="invested" t="투자 이력" ph="예: 시드 3억" /></>}
        </div>
        {tier === 'ONLINE' && <>
          <label className="check"><input type="checkbox" name="hasCustomerData" />고객 개인정보(회원 DB, 구독자 목록)가 포함돼요. 넘길 때 고객에게 이전 사실을 미리 알려야 해요.</label>
          {cat === 'commerce' && <label className="check"><input type="checkbox" name="naverPersonal" />개인사업자 명의 스마트스토어예요 (계정은 못 넘기고 자산만 넘겨요)</label>}
        </>}
      </fieldset>

      {tier === 'ONLINE' && sale === 'AUCTION' ? (
        <fieldset><legend>경매 조건</legend><div className="two">
          <F k="startPrice" t="시작가 (만원)" type="number" req /><F k="minInc" t="최소 인상폭 (만원)" type="number" ph="100" />
          <F k="buyNow" t="즉시 구매가 (선택)" type="number" /><F k="reserve" t="최저낙찰가 (선택)" type="number" />
          <div><label htmlFor="f-days">경매 기간</label><select id="f-days" name="days" defaultValue="7">{[1, 3, 5, 7, 14].map((d) => <option key={d} value={d}>{d}일</option>)}</select></div>
          <label className="check"><input type="checkbox" name="reserveVisible" />최저낙찰가를 공개해요</label>
        </div><p className="hint">입찰보증금은 시작가의 5%(최소 10만원, 최대 500만원)로 자동 설정돼요. 경매는 검수 승인 시점부터 시작돼요.</p></fieldset>
      ) : (
        <fieldset><legend>가격</legend>
          <F k="price" t={tier === 'OFFLINE' ? '희망 양도가 (권리금 포함, 보증금 제외, 만원)' : tier === 'EQUITY' ? '희망 가격 (선택, 만원)' : '희망 매매가 (만원)'} type="number" req={tier === 'ONLINE'} />
          <label className="check"><input type="checkbox" name="nego" />가격 협의 가능</label>
        </fieldset>
      )}

      <fieldset><legend>설명 *</legend>
        <textarea name="description" required maxLength={6000} aria-label="매물 설명" placeholder={tier === 'OFFLINE' ? '상권, 주요 고객, 매출 흐름, 넘기는 시설·재고, 인수인계 기간' : '서비스 소개, 매출 추이, 운영 방식, 성장 여지, 인수인계 범위'} />
      </fieldset>

      <fieldset><legend>비밀유지 동의자에게만 공개</legend><div className="two">
        {tier === 'ONLINE' && <F k="url" t="서비스 주소" type="url" ph="https://" full />}
        {tier === 'OFFLINE' && <><F k="storeName" t="상호" /><F k="address" t="정확한 주소" /></>}
        {tier === 'EQUITY' && <F k="company" t="법인명" full />}
        <div style={{ gridColumn: '1/-1' }}><label htmlFor="f-pn">판매자 메모</label><textarea id="f-pn" name="privateNotes" style={{ minHeight: 90 }} placeholder="상세 지표, 거래처, 협상 조건" /></div>
      </div></fieldset>

      <fieldset><legend>사진과 증빙</legend>
        {tier !== 'EQUITY' && <div><label htmlFor="f-photos">{tier === 'OFFLINE' ? '매장 사진' : '스크린샷'} (최대 6장, 장당 5MB)</label><input id="f-photos" name="photos" type="file" accept="image/png,image/jpeg,image/webp" multiple /></div>}
        <div><label htmlFor="f-proofs">매출·운영 증빙 * (PDF 또는 이미지, 최대 6개, 개당 10MB)</label><input id="f-proofs" name="proofs" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple required />
          <p className="hint">부가세 신고서, 카드매출·정산 내역, 결제 대시보드, 애널리틱스 화면. 관리자 검수와 비밀유지 동의자 열람에만 쓰여요.</p></div>
      </fieldset>
      <label className="check"><input type="checkbox" name="truth" required />등록한 매출과 정보가 사실이며, 허위일 경우 계약 해제와 손해배상 책임을 진다는 데 동의해요</label>
      <Submit className="btn ink full">{tier === 'ONLINE' && sale === 'AUCTION' ? '경매 등록 신청' : '매물 등록 신청'}</Submit>
    </form>
  );
}

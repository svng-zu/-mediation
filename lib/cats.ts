export type TierKey = 'ONLINE' | 'OFFLINE' | 'EQUITY';
export const TIERS: Record<TierKey, { label: string; desc: string }> = {
  ONLINE: { label: '온라인 사업', desc: '웹사이트, 앱, 도메인, 뉴스레터, 자사몰, 브랜드 같은 자산을 넘깁니다. 가격 판매와 경매, 에스크로 결제를 쓸 수 있어요.' },
  OFFLINE: { label: '오프라인 매장', desc: '매장 정보와 매출 검증까지 넘김에서 진행하고, 권리금계약서는 제휴 행정사, 임대차는 제휴 공인중개사가 맡아요.' },
  EQUITY: { label: '법인 지분', desc: '익명 티저만 공개하고 제휴 M&A 자문사에 연결합니다. 넘김은 지분 경매·결제·정산을 하지 않아요.' },
};
export const CATS: Record<string, { label: string; tier: TierKey; icon: string }> = {
  saas: { label: 'SaaS', tier: 'ONLINE', icon: 'M4 7l8-4 8 4-8 4ZM4 12l8 4 8-4M4 17l8 4 8-4' },
  app: { label: '앱', tier: 'ONLINE', icon: 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM11 18h2' },
  content: { label: '웹사이트·콘텐츠', tier: 'ONLINE', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18' },
  commerce: { label: '이커머스', tier: 'ONLINE', icon: 'M6 8h12l-1 12H7ZM9 8V6a3 3 0 0 1 6 0v2' },
  community: { label: '커뮤니티·뉴스레터', tier: 'ONLINE', icon: 'M3 6h18v12H3ZM3 7l9 6 9-6' },
  ai: { label: 'AI 서비스', tier: 'ONLINE', icon: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z' },
  toy: { label: '사이드·토이 프로젝트', tier: 'ONLINE', icon: 'M8 6 3 12l5 6M16 6l5 6-5 6M14 4l-4 16' },
  food: { label: '음식점·카페', tier: 'OFFLINE', icon: 'M4 11h16a8 8 0 0 1-16 0ZM8 7c0-1.5 1-2 1-3M12 7c0-1.5 1-2 1-3M16 7c0-1.5 1-2 1-3' },
  shop: { label: '소매·매장', tier: 'OFFLINE', icon: 'M3 9l2-5h14l2 5M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v8h14v-8M10 21v-5h4v5' },
  edu: { label: '서비스·교육', tier: 'OFFLINE', icon: 'M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2ZM4 20a2 2 0 0 0 2 2h13v-4' },
  make: { label: '제조·유통', tier: 'OFFLINE', icon: 'M3 21V10l6 4v-4l6 4V5h4v16Z' },
  startup: { label: '스타트업 법인', tier: 'EQUITY', icon: 'M4 21V7l8-4 8 4v14ZM9 21v-5h6v5M8 10h2M14 10h2' },
  smb: { label: '중소기업 법인', tier: 'EQUITY', icon: 'M3 21h18M5 21V9h14v12M9 9V5h6v4' },
  corpstore: { label: '법인 스마트스토어·쇼핑몰', tier: 'EQUITY', icon: 'M6 8h12l-1 12H7ZM9 8V6a3 3 0 0 1 6 0v2' },
};
export const catLabel = (k: string) => CATS[k]?.label ?? k;
export const catsOf = (t: TierKey) => Object.entries(CATS).filter(([, v]) => v.tier === t);

// 1층 온라인 자산 이전 기본 체크리스트 (자산 이전 트래커)
export const ONLINE_ASSETS = [
  ['source', '소스코드 저장소 이전'],
  ['domain', '도메인 소유자 변경'],
  ['app', '앱스토어·플레이 콘솔 앱 이전'],
  ['cloud', '서버·클라우드·API 키 이전 또는 재발급'],
  ['payment', '결제(PG) 계약 매수자 명의로 재계약'],
  ['social', 'SNS·채널 계정 이전'],
  ['brand', '상표·브랜드 권리 이전'],
  ['customer', '고객 DB 이전과 정보주체 통지'],
  ['inventory', '재고·공급처 계약 승계'],
] as const;

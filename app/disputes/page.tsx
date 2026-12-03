import Legal from '@/components/Legal';
import { SITE } from '@/lib/site';
export default function Page() {
  return (
    <Legal title="분쟁 처리 안내" updated="2026-12-03">
      <h2>접수</h2><p>거래방의 ‘분쟁 접수’에서 사유를 적어 접수합니다. 접수 즉시 대금 지급이 멈춥니다. 매물 자체의 문제는 매물 페이지의 ‘매물 신고’로 접수합니다.</p>
      <h2>처리</h2><ol><li>회사가 양측에 소명과 자료를 요청합니다(영업일 3일 안).</li><li>자료를 검토해 거래 재개, 매수자 환불, 판매자 지급 중 하나로 결정하고 사유를 거래방에 남깁니다.</li><li>필요하면 판매자의 신원정보와 거래내역을 상대방에게 제공합니다.</li></ol>
      <h2>외부 기관</h2><p>결정에 동의하지 않으면 한국소비자원(1372), 전자거래분쟁조정위원회에 조정을 신청할 수 있습니다.</p>
      <h2>문의</h2><p>{SITE.email}{SITE.phone ? ` · ${SITE.phone}` : ''}</p>
    </Legal>
  );
}

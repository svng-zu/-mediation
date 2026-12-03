// 휴대폰 본인인증 어댑터. VERIFY_MODE=mock 이면 코드를 화면에 보여 주는 테스트 모드.
// 실서비스: PASS·NICE 등 본인확인기관 계약 후 sendCode / 콜백 검증을 교체하세요.
export const verifyMode = () => (process.env.VERIFY_MODE === 'live' ? 'live' : 'mock');
export function newCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
export async function sendCode(phone: string, code: string) {
  if (verifyMode() === 'mock') return { shown: code };
  throw new Error('본인인증 연동(PASS·NICE)이 아직 설정되지 않았어요');
}

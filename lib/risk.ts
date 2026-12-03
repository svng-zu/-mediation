// 외부 송금 유도·계좌번호 감지 (대전 계약금 사기 같은 직거래 유도 차단 경고용)
const ACCOUNT = /(\d{2,6}[-\s]\d{2,6}[-\s]\d{2,8})|(\b\d{10,14}\b)/;
const WORDS = /(입금|송금|계좌|이체|직거래|선입금|계약금\s*먼저|카톡\s*아이디|텔레그램|오픈채팅)/;
export function messageRisk(body: string) {
  const hits: string[] = [];
  if (ACCOUNT.test(body)) hits.push('계좌번호로 보이는 숫자');
  if (WORDS.test(body)) hits.push('직접 송금이나 외부 연락 유도 표현');
  return hits;
}

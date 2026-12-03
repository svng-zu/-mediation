// 사업자등록번호 형식·검증번호 확인 + (설정 시) 국세청 사업자 상태조회 API
export function bizChecksum(raw: string) {
  const d = raw.replace(/\D/g, '');
  if (d.length !== 10) return false;
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let s = 0;
  for (let i = 0; i < 9; i++) s += Number(d[i]) * w[i];
  s += Math.floor((Number(d[8]) * 5) / 10);
  return (10 - (s % 10)) % 10 === Number(d[9]);
}
export async function ntsStatus(bizNo: string): Promise<'ACTIVE' | 'CLOSED' | 'UNKNOWN'> {
  const key = process.env.NTS_API_KEY;
  if (!key) return 'UNKNOWN';
  try {
    const r = await fetch(`https://api.odcloud.kr/api/nts-businessman/v1/status?serviceKey=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ b_no: [bizNo.replace(/\D/g, '')] }),
    });
    const j = await r.json();
    const code = j?.data?.[0]?.b_stt_cd;
    return code === '01' ? 'ACTIVE' : code ? 'CLOSED' : 'UNKNOWN';
  } catch { return 'UNKNOWN'; }
}

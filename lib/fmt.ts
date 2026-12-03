export const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
export function won(m: number | null | undefined) {
  const v = n(m);
  if (v >= 10000) { const e = Math.floor(v / 10000), r = v % 10000; return `${e}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''}원`; }
  return `${v.toLocaleString('ko-KR')}만원`;
}
export function users(v: number) {
  const x = n(v); if (!x) return '—';
  return (x >= 10000 ? Math.round(x / 1000) / 10 + '만' : x.toLocaleString('ko-KR')) + '명';
}
export const mult = (price: number, monthly: number) => (monthly > 0 ? (price / (monthly * 12)).toFixed(1) + '배' : '—');
export const payback = (price: number, profit: number) => (profit > 0 ? Math.round((price / profit) * 10) / 10 : null);
export function left(ms: number) {
  if (ms <= 0) return '마감';
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.floor((ms % 6e4) / 1e3);
  return d ? `${d}일 ${h}시간 남음` : h ? `${h}시간 ${m}분 남음` : `${m}분 ${String(s).padStart(2, '0')}초 남음`;
}
export const dt = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
export const maskName = (s: string) => (s.length <= 1 ? s : s[0] + '*'.repeat(Math.max(1, s.length - 1)));

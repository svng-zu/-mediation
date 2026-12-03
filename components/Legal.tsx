import { SITE } from '@/lib/site';
export default function Legal({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="legal" style={{ paddingTop: 40 }}>
      <h1>{title}</h1>
      <p className="mut" style={{ marginTop: 8 }}>시행일 {updated} · {SITE.company}</p>
      <div className="warn-box">변호사 검토 전 초안이에요. 서비스 공개 전에 법률 검토를 받아 확정하세요.</div>
      {children}
    </article>
  );
}

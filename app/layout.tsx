import './globals.css';
import Link from 'next/link';
import type { Metadata } from 'next';
import { currentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { SITE, paymentMode } from '@/lib/site';
import { verifyMode } from '@/lib/verify';
import NavLinks from '@/components/NavLinks';

export const metadata: Metadata = { title: '넘김 — 사업체 매매·경매', description: '스타트업, 온라인 사업, 오프라인 매장을 수치로 비교하고 사고파는 곳' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  const unread = u ? await db.message.count({ where: { readAt: null, senderId: { not: u.id }, thread: { OR: [{ buyerId: u.id }, { sellerId: u.id }] } } }) : 0;
  const test = paymentMode() === 'mock' || verifyMode() === 'mock';
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        {test && <div className="test-flag">테스트 모드: 본인인증과 결제가 실제로 처리되지 않아요</div>}
        <header className="top"><div className="app">
          <Link className="brand" href="/">넘김</Link>
          <NavLinks unread={unread} admin={u?.role === 'ADMIN'} loggedIn={!!u} />
          {u ? <Link className="btn ink" href="/sell" style={{ display: 'inline-flex', alignItems: 'center' }}>매물 등록</Link>
             : <Link className="btn ink" href="/auth/login" style={{ display: 'inline-flex', alignItems: 'center' }}>로그인</Link>}
        </div></header>
        <main className="app">{children}</main>
        <footer><div className="app">
          <p><b style={{ color: 'var(--t2)' }}>넘김은 통신판매중개자로서 거래 당사자가 아니며, 매물 정보와 거래에 대한 책임은 판매자에게 있어요.</b> 대금은 결제대행사(PG)가 보관하고 넘김 계좌를 거치지 않아요.</p>
          <p>법인 지분 거래와 권리금계약서 작성은 넘김이 하지 않고 제휴 M&amp;A 자문사·행정사에게 연결해요.</p>
          <p>{SITE.company} · 대표 {SITE.ceo} · 사업자등록번호 {SITE.bizNo} · 통신판매업 신고 {SITE.mailOrder} · {SITE.address} · {SITE.email}{SITE.phone ? ` · ${SITE.phone}` : ''}</p>
          <p className="row" style={{ gap: 16 }}><Link href="/terms">이용약관</Link><Link href="/privacy"><b>개인정보처리방침</b></Link><Link href="/auction-terms">경매 약관</Link><Link href="/disputes">분쟁 처리 안내</Link></p>
        </div></footer>
      </body>
    </html>
  );
}

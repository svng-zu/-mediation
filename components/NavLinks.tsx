'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export default function NavLinks({ unread, admin, loggedIn }: { unread: number; admin: boolean; loggedIn: boolean }) {
  const p = usePathname();
  const cur = (h: string): 'page' | undefined => ((h === '/' ? p === '/' : p.startsWith(h)) ? 'page' : undefined);
  return (
    <nav aria-label="주요 메뉴">
      <Link className="tab" href="/" aria-current={cur('/')}>매물</Link>
      <Link className="tab" href="/auctions" aria-current={cur('/auctions')}>경매</Link>
      {loggedIn && <Link className="tab" href="/messages" aria-current={cur('/messages')}>메시지{unread > 0 && <span className="pill-n">{unread}</span>}</Link>}
      {loggedIn && <Link className="tab" href="/me" aria-current={cur('/me')}>내 거래</Link>}
      {admin && <Link className="tab" href="/admin" aria-current={cur('/admin')}>관리자</Link>}
    </nav>
  );
}

'use server';
import { redirect } from 'next/navigation';
import { db } from '../db';
import { requireAdmin } from '../auth';
import { audit } from '../audit';

const go = (tab: string, msg: string) => redirect(`/admin?tab=${tab}&ok=${encodeURIComponent(msg)}`);

export async function reviewListing(fd: FormData) {
  const a = await requireAdmin();
  const id = String(fd.get('id')), act = String(fd.get('act'));
  const l = await db.listing.findUnique({ where: { id } });
  if (!l) return go('review', '매물이 없어요.');
  if (act === 'approve') {
    const days = Number((l.publicInfo as any)?.auctionDays || 7);
    await db.listing.update({ where: { id }, data: { status: 'LIVE', rejectReason: null, verified: !!fd.get('verified'), ...(l.saleType === 'AUCTION' ? { endsAt: new Date(Date.now() + days * 864e5) } : {}) } });
  } else if (act === 'reject') {
    await db.listing.update({ where: { id }, data: { status: 'REJECTED', rejectReason: String(fd.get('reason') || '검수 기준 미충족').slice(0, 300) } });
  } else if (act === 'hide') {
    await db.listing.update({ where: { id }, data: { status: 'HIDDEN' } });
  } else if (act === 'verify') {
    await db.listing.update({ where: { id }, data: { verified: !l.verified } });
  }
  await audit(a.id, 'ADMIN_LISTING_' + act.toUpperCase(), id);
  go(String(fd.get('tab') || 'review'), '처리했어요.');
}

export async function resolveReport(fd: FormData) {
  const a = await requireAdmin();
  const id = String(fd.get('id'));
  const r = await db.report.update({ where: { id }, data: { status: 'CLOSED' } });
  if (fd.get('hide')) await db.listing.update({ where: { id: r.listingId }, data: { status: 'HIDDEN' } });
  await audit(a.id, 'ADMIN_REPORT_CLOSED', id, { hidden: !!fd.get('hide') });
  go('reports', '신고를 처리했어요.');
}

export async function adminUser(fd: FormData) {
  const a = await requireAdmin();
  const id = String(fd.get('id')), act = String(fd.get('act'));
  if (id === a.id) return go('users', '내 계정은 바꿀 수 없어요.');
  if (act === 'suspend') await db.user.update({ where: { id }, data: { suspended: true } });
  if (act === 'unsuspend') await db.user.update({ where: { id }, data: { suspended: false } });
  if (act === 'bizok') await db.user.update({ where: { id }, data: { bizStatus: 'VERIFIED' } });
  if (act === 'bizno') await db.user.update({ where: { id }, data: { bizStatus: 'REJECTED' } });
  await audit(a.id, 'ADMIN_USER_' + act.toUpperCase(), id);
  go('users', '처리했어요.');
}

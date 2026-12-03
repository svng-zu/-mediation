import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { db } from './db';
import { readSession } from './session';

export async function currentUser() {
  const id = await readSession();
  if (!id) return null;
  const u = await db.user.findUnique({ where: { id } });
  if (!u || u.suspended) return null;
  return u;
}
export type U = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export async function requireUser(next = '/') {
  const u = await currentUser();
  if (!u) redirect(`/auth/login?next=${encodeURIComponent(next)}`);
  return u;
}
/** 본인인증까지 마친 회원만 (판매·입찰·메시지·거래) */
export async function requireVerified(next = '/') {
  const u = await requireUser(next);
  if (!u.phoneVerifiedAt) redirect(`/auth/verify?next=${encodeURIComponent(next)}`);
  return u;
}
export async function requireAdmin() {
  const u = await requireUser('/admin');
  if (u.role !== 'ADMIN') redirect('/');
  return u;
}
export async function clientIp() {
  const h = await headers();
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || null;
}

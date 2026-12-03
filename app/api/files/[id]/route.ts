import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await db.fileAsset.findUnique({ where: { id }, include: { listing: { select: { id: true, sellerId: true, status: true, tier: true } } } });
  if (!f || !f.listing) return new Response('없는 파일이에요', { status: 404 });
  const u = await currentUser();
  const staff = u && (u.role === 'ADMIN' || u.id === f.listing.sellerId);
  const publicOk = ['LIVE', 'IN_DEAL', 'ENDED', 'SOLD'].includes(f.listing.status);
  if (f.kind === 'PHOTO') {
    if (!publicOk && !staff) return new Response('볼 수 없어요', { status: 403 });
  } else {
    const nda = u ? await db.nda.findUnique({ where: { listingId_userId: { listingId: f.listing.id, userId: u.id } } }) : null;
    if (!staff && !nda) return new Response('비밀유지 동의 후 볼 수 있어요', { status: 403 });
    await audit(u!.id, 'PROOF_VIEW', f.listing.id, { file: f.id });
  }
  return new Response(new Uint8Array(f.data), {
    headers: { 'Content-Type': f.mime, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': f.kind === 'PHOTO' ? 'public, max-age=86400' : 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

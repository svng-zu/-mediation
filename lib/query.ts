import { db } from './db';
import { Prisma } from '@/generated/prisma/client';
export const cardSelect = {
  id: true, tier: true, category: true, saleType: true, status: true, verified: true, title: true, tagline: true, region: true, price: true,
  revenue: true, profit: true, users: true, startPrice: true, currentBid: true, bidCount: true, endsAt: true, createdAt: true,
  files: { where: { kind: 'PHOTO' }, select: { id: true }, take: 1 },
} satisfies Prisma.ListingSelect;

export async function search(sp: Record<string, string>, auctionsOnly = false) {
  const where: Prisma.ListingWhereInput = { status: { in: ['LIVE', 'IN_DEAL', 'ENDED', 'SOLD'] } };
  if (auctionsOnly) where.saleType = 'AUCTION';
  if (sp.grp && ['ONLINE', 'OFFLINE', 'EQUITY'].includes(sp.grp)) where.tier = sp.grp as any;
  if (sp.cat && sp.cat !== 'all') where.category = sp.cat;
  if (sp.v === '1') where.verified = true;
  if (sp.q) { const q = sp.q.slice(0, 60); where.OR = [{ title: { contains: q, mode: 'insensitive' } }, { tagline: { contains: q, mode: 'insensitive' } }, { region: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }]; }
  const orderBy: Prisma.ListingOrderByWithRelationInput[] = sp.sort === 'low' ? [{ price: 'asc' }, { currentBid: 'asc' }] : sp.sort === 'end' ? [{ endsAt: 'asc' }] : [{ createdAt: 'desc' }];
  const rows = await db.listing.findMany({ where, orderBy, take: 200, select: cardSelect });
  // 진행 중인 매물을 먼저
  const rank = (s: string) => (s === 'LIVE' ? 0 : s === 'IN_DEAL' ? 1 : 2);
  return rows.sort((a, b) => rank(a.status) - rank(b.status));
}

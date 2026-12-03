'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '../db';
import { requireVerified, requireUser, clientIp } from '../auth';
import { CATS } from '../cats';
import { n } from '../fmt';
import { audit } from '../audit';
import { messageRisk } from '../risk';
import { createDeal, finalizeAuction, orderId } from '../deal';

const back = (path: string, err: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}err=${encodeURIComponent(err)}`);
const s = (fd: FormData, k: string, max = 200) => String(fd.get(k) || '').trim().slice(0, max);

const MAX_PHOTO = 5 * 1024 * 1024, MAX_PROOF = 10 * 1024 * 1024;
async function readFiles(fd: FormData, key: string, max: number, limit: number, okMime: (m: string) => boolean) {
  const files = fd.getAll(key).filter((f): f is File => typeof f === 'object' && 'size' in f && (f as File).size > 0).slice(0, limit);
  const out: { name: string; mime: string; size: number; data: Buffer }[] = [];
  for (const f of files) {
    if (f.size > max) throw new Error(`${f.name} 파일이 너무 커요 (최대 ${max / 1024 / 1024}MB)`);
    if (!okMime(f.type)) throw new Error(`${f.name} 형식은 올릴 수 없어요`);
    out.push({ name: f.name.slice(0, 120), mime: f.type, size: f.size, data: Buffer.from(await f.arrayBuffer()) });
  }
  return out;
}

export async function createListing(fd: FormData) {
  const u = await requireVerified('/sell');
  const tier = s(fd, 'tier') as 'ONLINE' | 'OFFLINE' | 'EQUITY';
  const category = s(fd, 'category');
  if (!CATS[category] || CATS[category].tier !== tier) return back('/sell', '분야를 다시 골라 주세요.');
  const saleType = tier === 'ONLINE' ? (s(fd, 'saleType') === 'AUCTION' ? 'AUCTION' : 'FIXED') : tier === 'OFFLINE' ? 'OFFER' : 'ADVISOR';
  const title = s(fd, 'title', 80), tagline = s(fd, 'tagline', 120), description = s(fd, 'description', 6000);
  if (!title || !tagline || !description) return back('/sell', '이름, 한 줄 소개, 설명은 꼭 써 주세요.');
  if (!fd.get('truth')) return back('/sell', '등록 내용이 사실이라는 확인에 체크해 주세요.');

  const price = n(fd.get('price')) || null;
  const data: any = {
    sellerId: u.id, tier, category, saleType, title, tagline, description,
    region: s(fd, 'region', 40) || null, price, nego: !!fd.get('nego'),
    revenue: n(fd.get('revenue')), profit: n(fd.get('profit')), users: n(fd.get('users')),
    since: n(fd.get('since')) || null, team: n(fd.get('team')) || null,
    hasCustomerData: !!fd.get('hasCustomerData'),
    publicInfo: {}, privateInfo: {},
  };
  if (tier === 'ONLINE') {
    data.publicInfo = { model: s(fd, 'model', 80), stack: s(fd, 'stack', 120), hours: n(fd.get('hours')), assets: s(fd, 'assets', 300), traffic: s(fd, 'traffic', 200) };
    data.privateInfo = { url: /^https:\/\//.test(s(fd, 'url')) ? s(fd, 'url') : '', notes: s(fd, 'privateNotes', 3000) };
    if (category === 'commerce' && fd.get('naverPersonal')) data.publicInfo.naverPersonal = true;
    if (saleType === 'AUCTION') {
      const start = n(fd.get('startPrice')), inc = Math.max(1, n(fd.get('minInc')) || 100), buyNow = n(fd.get('buyNow')) || null, reserve = n(fd.get('reserve')) || null;
      const days = Math.min(14, Math.max(1, n(fd.get('days')) || 7));
      if (!start) return back('/sell', '경매 시작가를 입력해 주세요.');
      if (buyNow && buyNow <= start) return back('/sell', '즉시 구매가는 시작가보다 높아야 해요.');
      if (reserve && reserve < start) return back('/sell', '최저낙찰가는 시작가 이상이어야 해요.');
      Object.assign(data, { startPrice: start, minInc: inc, buyNow, reserve, reserveVisible: !!fd.get('reserveVisible'), depositAmount: Math.min(500, Math.max(10, Math.round(start * 0.05))), price: null });
      data.publicInfo.auctionDays = days;
    } else if (!price) return back('/sell', '희망 매매가를 입력해 주세요.');
  } else if (tier === 'OFFLINE') {
    data.publicInfo = { deposit: n(fd.get('deposit')), rent: n(fd.get('rent')), area: n(fd.get('area')), leaseLeft: s(fd, 'leaseLeft', 40), landlordOk: s(fd, 'landlordOk', 20), keyFacility: n(fd.get('keyFacility')), keyBusiness: n(fd.get('keyBusiness')), keyFloor: n(fd.get('keyFloor')), license: s(fd, 'license', 60), staffKeep: s(fd, 'staffKeep', 40), leases: s(fd, 'leases', 200) };
    data.privateInfo = { address: s(fd, 'address', 120), storeName: s(fd, 'storeName', 60), notes: s(fd, 'privateNotes', 3000) };
  } else {
    data.price = price;
    data.publicInfo = { invested: s(fd, 'invested', 40), stake: s(fd, 'stake', 40) };
    data.privateInfo = { company: s(fd, 'company', 80), notes: s(fd, 'privateNotes', 3000) };
  }
  let photos, proofs;
  try {
    photos = await readFiles(fd, 'photos', MAX_PHOTO, 6, (m) => m.startsWith('image/') && m !== 'image/svg+xml');
    proofs = await readFiles(fd, 'proofs', MAX_PROOF, 6, (m) => m === 'application/pdf' || (m.startsWith('image/') && m !== 'image/svg+xml'));
  } catch (e: any) { return back('/sell', e.message); }
  if (!proofs.length) return back('/sell', '매출이나 운영을 증빙할 자료를 1개 이상 올려 주세요. 수익 전이면 사용자 지표 화면을 올리면 돼요.');

  const l = await db.listing.create({
    data: { ...data, files: { create: [...photos.map((f) => ({ ...f, ownerId: u.id, kind: 'PHOTO' })), ...proofs.map((f) => ({ ...f, ownerId: u.id, kind: 'PROOF' }))] } },
  });
  await audit(u.id, 'LISTING_CREATED', l.id, { tier, saleType }, await clientIp());
  redirect(`/listings/${l.id}?ok=${encodeURIComponent('등록했어요. 관리자 검수가 끝나면 공개돼요.')}`);
}

export async function signNda(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireVerified(`/listings/${id}`);
  if (!fd.get('agree')) return back(`/listings/${id}`, '비밀유지 내용에 동의해 주세요.');
  const ip = await clientIp();
  await db.nda.upsert({ where: { listingId_userId: { listingId: id, userId: u.id } }, create: { listingId: id, userId: u.id, ip }, update: {} });
  await audit(u.id, 'NDA_SIGNED', id, {}, ip);
  redirect(`/listings/${id}?ok=${encodeURIComponent('비밀유지에 동의했어요. 상세 정보를 볼 수 있어요.')}#private`);
}

export async function toggleWatch(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireUser(`/listings/${id}`);
  const key = { userId_listingId: { userId: u.id, listingId: id } };
  if (await db.watch.findUnique({ where: key })) await db.watch.delete({ where: key });
  else await db.watch.create({ data: { userId: u.id, listingId: id } });
  revalidatePath(`/listings/${id}`);
}

export async function reportListing(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireUser(`/listings/${id}`);
  const reason = s(fd, 'reason', 1000);
  if (!reason) return back(`/listings/${id}`, '신고 사유를 적어 주세요.');
  await db.report.create({ data: { listingId: id, reporterId: u.id, reason } });
  redirect(`/listings/${id}?ok=${encodeURIComponent('신고를 접수했어요. 관리자가 확인할게요.')}`);
}

export async function startThread(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireVerified(`/listings/${id}`);
  const l = await db.listing.findUnique({ where: { id } });
  if (!l || l.status !== 'LIVE' && l.status !== 'ENDED' && l.status !== 'IN_DEAL') return back(`/listings/${id}`, '문의할 수 없는 매물이에요.');
  if (l.sellerId === u.id) return back(`/listings/${id}`, '내 매물에는 문의할 수 없어요.');
  if (!(await db.nda.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } }))) return back(`/listings/${id}`, '비밀유지 동의 후 문의할 수 있어요.');
  const body = s(fd, 'body', 2000);
  if (!body) return back(`/listings/${id}`, '문의 내용을 적어 주세요.');
  const t = await db.thread.upsert({ where: { listingId_buyerId: { listingId: id, buyerId: u.id } }, create: { listingId: id, buyerId: u.id, sellerId: l.sellerId }, update: {} });
  await db.message.create({ data: { threadId: t.id, senderId: u.id, body, flagged: messageRisk(body).length > 0 } });
  redirect(`/messages/${t.id}`);
}

export async function sendMessage(fd: FormData) {
  const tid = s(fd, 'threadId');
  const u = await requireVerified(`/messages/${tid}`);
  const t = await db.thread.findUnique({ where: { id: tid } });
  if (!t || (t.buyerId !== u.id && t.sellerId !== u.id)) return back('/messages', '대화를 찾을 수 없어요.');
  const body = s(fd, 'body', 2000);
  if (!body) return redirect(`/messages/${tid}`);
  const risk = messageRisk(body);
  await db.message.create({ data: { threadId: t.id, senderId: u.id, body, flagged: risk.length > 0 } });
  await db.thread.update({ where: { id: t.id }, data: { updatedAt: new Date() } });
  redirect(`/messages/${tid}${risk.length ? '?warn=1' : ''}`);
}

export async function requestExpert(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireVerified(`/listings/${id}`);
  const kind = s(fd, 'kind', 20);
  const note = s(fd, 'note', 1000);
  await audit(u.id, 'EXPERT_REQUEST', id, { kind, note });
  redirect(`/listings/${id}?ok=${encodeURIComponent('연결 신청을 받았어요. 제휴 전문가가 영업일 기준 2일 안에 연락드려요.')}`);
}

/** 1층 가격 판매: 에스크로 구매 신청 → 거래방 생성 */
export async function buyFixed(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireVerified(`/listings/${id}`);
  if (!fd.get('agree')) return back(`/listings/${id}`, '구매 조건에 동의해 주세요.');
  const l = await db.listing.findUnique({ where: { id } });
  if (!l || l.tier !== 'ONLINE' || l.saleType !== 'FIXED' || l.status !== 'LIVE' || !l.price) return back(`/listings/${id}`, '지금은 구매할 수 없는 매물이에요.');
  if (l.sellerId === u.id) return back(`/listings/${id}`, '내 매물은 살 수 없어요.');
  if (!(await db.nda.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } }))) return back(`/listings/${id}`, '비밀유지 동의 후 구매할 수 있어요.');
  const deal = await db.$transaction(async (tx) => {
    const r = await tx.listing.updateMany({ where: { id, status: 'LIVE' }, data: { status: 'IN_DEAL' } });
    if (!r.count) return null;
    return createDeal(tx, l, u.id, l.price!, 'FIXED');
  });
  if (!deal) return back(`/listings/${id}`, '방금 다른 회원이 구매를 시작했어요.');
  await audit(u.id, 'DEAL_CREATED', deal.id, { listingId: id, source: 'FIXED' }, await clientIp());
  redirect(`/deals/${deal.id}`);
}

/** 입찰보증금 결제 시작 */
export async function startDeposit(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireVerified(`/listings/${id}`);
  const l = await db.listing.findUnique({ where: { id } });
  if (!l || l.saleType !== 'AUCTION' || l.status !== 'LIVE' || !l.endsAt || l.endsAt < new Date()) return back(`/listings/${id}`, '진행 중인 경매가 아니에요.');
  if (l.sellerId === u.id) return back(`/listings/${id}`, '내 경매에는 입찰할 수 없어요.');
  const ex = await db.auctionDeposit.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } });
  if (ex?.status === 'HELD') return redirect(`/listings/${id}#bid`);
  const dep = ex
    ? await db.auctionDeposit.update({ where: { id: ex.id }, data: { status: 'PENDING', orderId: orderId('dep') } })
    : await db.auctionDeposit.create({ data: { listingId: id, userId: u.id, amount: l.depositAmount || 10, status: 'PENDING', orderId: orderId('dep') } });
  redirect(`/pay/${dep.orderId}`);
}

export async function placeBid(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireVerified(`/listings/${id}`);
  const amount = n(fd.get('amount'));
  const buyNow = !!fd.get('buyNow');
  const go = (e: string) => back(`/listings/${id}#bid`, e);
  const l = await db.listing.findUnique({ where: { id } });
  if (!l || l.tier !== 'ONLINE' || l.saleType !== 'AUCTION') return go('경매 매물이 아니에요.');
  if (l.status !== 'LIVE' || !l.endsAt || l.endsAt <= new Date()) { await finalizeAuction(id); return go('이미 마감된 경매예요.'); }
  if (l.sellerId === u.id) return go('내 경매에는 입찰할 수 없어요.');
  const related = await db.relatedParty.findFirst({ where: { sellerId: l.sellerId, email: u.email } });
  if (related) return go('판매자가 특수관계인으로 신고한 회원은 입찰할 수 없어요.');
  if (!(await db.nda.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } }))) return go('비밀유지 동의 후 입찰할 수 있어요.');
  const dep = await db.auctionDeposit.findUnique({ where: { listingId_userId: { listingId: id, userId: u.id } } });
  if (dep?.status !== 'HELD') return go('입찰보증금을 먼저 예치해 주세요.');
  const min = l.currentBid ? l.currentBid + (l.minInc || 1) : l.startPrice || 1;
  const price = buyNow && l.buyNow ? l.buyNow : amount;
  if (!buyNow && price < min) return go(`최소 ${min.toLocaleString('ko-KR')}만원 이상 입찰해야 해요.`);
  if (!buyNow && l.buyNow && price >= l.buyNow) return go('즉시 구매가 이상이면 즉시 구매 버튼을 눌러 주세요.');
  const now = new Date(), ip = await clientIp();
  const ok = await db.$transaction(async (tx) => {
    // 낙관적 잠금: 읽은 현재가가 그대로일 때만 갱신
    const data: any = { currentBid: price, bidCount: { increment: 1 }, highBidderId: u.id };
    if (buyNow) Object.assign(data, { endsAt: now, finalizedAt: now, status: 'IN_DEAL' });
    else if (l.endsAt!.getTime() - now.getTime() < 120_000) data.endsAt = new Date(now.getTime() + 120_000);
    const r = await tx.listing.updateMany({ where: { id, currentBid: l.currentBid, status: 'LIVE', endsAt: { gt: now } }, data });
    if (!r.count) return null;
    await tx.bid.create({ data: { listingId: id, userId: u.id, amount: price, ip } });
    if (buyNow) return createDeal(tx, l, u.id, price, 'BUY_NOW');
    return true;
  });
  if (!ok) return go('그사이 다른 입찰이 들어왔어요. 현재가를 확인하고 다시 입찰해 주세요.');
  await audit(u.id, buyNow ? 'BUY_NOW' : 'BID', id, { price }, ip);
  if (buyNow && typeof ok === 'object') {
    const others = await db.auctionDeposit.findMany({ where: { listingId: id, status: 'HELD', userId: { not: u.id } } });
    const { refundPayment } = await import('../payments');
    for (const d of others) { const r = await refundPayment(d.paymentKey, '즉시 구매로 경매 종료'); if (r.ok) await db.auctionDeposit.update({ where: { id: d.id }, data: { status: 'REFUNDED', settledAt: new Date() } }); }
    redirect(`/deals/${(ok as any).id}`);
  }
  redirect(`/listings/${id}?ok=${encodeURIComponent('입찰했어요.')}#bid`);
}

export async function sellerAction(fd: FormData) {
  const id = s(fd, 'listingId');
  const u = await requireUser(`/listings/${id}`);
  const l = await db.listing.findUnique({ where: { id } });
  if (!l || (l.sellerId !== u.id && u.role !== 'ADMIN')) return back(`/listings/${id}`, '권한이 없어요.');
  const act = s(fd, 'act');
  if (act === 'sold' && l.tier !== 'ONLINE') await db.listing.update({ where: { id }, data: { status: 'SOLD' } });
  else if (act === 'hide' && ['LIVE', 'PENDING', 'REJECTED', 'ENDED'].includes(l.status) && l.bidCount === 0) await db.listing.update({ where: { id }, data: { status: 'HIDDEN' } });
  else return back(`/listings/${id}`, '지금 상태에서는 할 수 없어요. 입찰이 있는 경매는 내릴 수 없어요.');
  await audit(u.id, 'SELLER_' + act.toUpperCase(), id);
  redirect(`/listings/${id}?ok=${encodeURIComponent('반영했어요.')}`);
}

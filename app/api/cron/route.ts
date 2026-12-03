import { NextRequest, NextResponse } from 'next/server';
import { finalizeDue } from '@/lib/deal';
import { sweepDeals } from '@/lib/paydone';
// 외부 스케줄러(예: Railway cron)가 5분마다 호출: /api/cron?key=CRON_SECRET
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.nextUrl.searchParams.get('key') !== process.env.CRON_SECRET) return new NextResponse('forbidden', { status: 403 });
  return NextResponse.json({ auctions: await finalizeDue(), expiredDeals: await sweepDeals() });
}

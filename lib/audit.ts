import { db } from './db';
export async function audit(userId: string | null, action: string, target?: string, meta: Record<string, unknown> = {}, ip?: string | null) {
  try { await db.auditLog.create({ data: { userId, action, target, meta: meta as any, ip: ip ?? null } }); } catch {}
}

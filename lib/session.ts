import { cookies, headers } from 'next/headers';
import crypto from 'crypto';

const NAME = 'nmg_session';
const MAX_AGE = 60 * 60 * 24 * 14;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET(32자 이상)를 설정하세요');
  return s;
}
function sign(v: string) {
  return crypto.createHmac('sha256', secret()).update(v).digest('base64url');
}
export async function setSession(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const v = `${userId}.${exp}`;
  const secure = (await headers()).get('x-forwarded-proto') === 'https';
  (await cookies()).set(NAME, `${v}.${sign(v)}`, {
    httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: MAX_AGE,
  });
}
export async function clearSession() {
  (await cookies()).delete(NAME);
}
export async function readSession(): Promise<string | null> {
  const raw = (await cookies()).get(NAME)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split('.');
  if (!id || !exp || !sig) return null;
  const expect = sign(`${id}.${exp}`);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return id;
}

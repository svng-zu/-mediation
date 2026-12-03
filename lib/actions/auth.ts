'use server';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { db } from '../db';
import { setSession, clearSession } from '../session';
import { requireUser, clientIp } from '../auth';
import { newCode, sendCode, verifyMode } from '../verify';
import { bizChecksum, ntsStatus } from '../biz';
import { audit } from '../audit';

const back = (path: string, err: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}err=${encodeURIComponent(err)}`);
const safeNext = (v: FormDataEntryValue | null) => { const s = String(v || '/'); return s.startsWith('/') && !s.startsWith('//') ? s : '/'; };

export async function signup(fd: FormData) {
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const password = String(fd.get('password') || '');
  const name = String(fd.get('name') || '').trim();
  const next = safeNext(fd.get('next'));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return back('/auth/signup', '이메일 주소를 확인해 주세요.');
  if (password.length < 8) return back('/auth/signup', '비밀번호는 8자 이상이어야 해요.');
  if (!name) return back('/auth/signup', '이름을 입력해 주세요.');
  if (!fd.get('terms') || !fd.get('privacy') || !fd.get('adult')) return back('/auth/signup', '필수 약관에 모두 동의해 주세요.');
  if (await db.user.findUnique({ where: { email } })) return back('/auth/signup', '이미 가입된 이메일이에요. 로그인해 주세요.');
  const admin = process.env.ADMIN_EMAIL && email === process.env.ADMIN_EMAIL.toLowerCase();
  const u = await db.user.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 10), role: admin ? 'ADMIN' : 'USER', agreedTermsAt: new Date() } });
  await audit(u.id, 'SIGNUP', u.id, {}, await clientIp());
  await setSession(u.id);
  redirect(`/auth/verify?next=${encodeURIComponent(next)}`);
}

export async function login(fd: FormData) {
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const next = safeNext(fd.get('next'));
  const u = await db.user.findUnique({ where: { email } });
  if (!u || !(await bcrypt.compare(String(fd.get('password') || ''), u.passwordHash))) return back(`/auth/login?next=${encodeURIComponent(next)}`, '이메일 또는 비밀번호가 맞지 않아요.');
  if (u.suspended) return back('/auth/login', '이용이 정지된 계정이에요. 고객센터로 문의해 주세요.');
  await setSession(u.id);
  redirect(next);
}

export async function logout() {
  await clearSession();
  redirect('/');
}

export async function sendPhoneCode(fd: FormData) {
  const u = await requireUser('/auth/verify');
  const next = safeNext(fd.get('next'));
  const phone = String(fd.get('phone') || '').replace(/\D/g, '');
  if (!/^01[016789]\d{7,8}$/.test(phone)) return back(`/auth/verify?next=${encodeURIComponent(next)}`, '휴대폰 번호를 확인해 주세요.');
  if (u.phoneCodeAt && Date.now() - u.phoneCodeAt.getTime() < 30_000) return back(`/auth/verify?next=${encodeURIComponent(next)}`, '30초 뒤에 다시 요청해 주세요.');
  const code = newCode();
  await sendCode(phone, code);
  await db.user.update({ where: { id: u.id }, data: { phone, phoneCode: code, phoneCodeAt: new Date() } });
  redirect(`/auth/verify?sent=1&next=${encodeURIComponent(next)}`);
}

export async function confirmPhoneCode(fd: FormData) {
  const u = await requireUser('/auth/verify');
  const next = safeNext(fd.get('next'));
  const code = String(fd.get('code') || '').trim();
  const fresh = u.phoneCodeAt && Date.now() - u.phoneCodeAt.getTime() < 5 * 60_000;
  if (!u.phoneCode || !fresh || code !== u.phoneCode) return back(`/auth/verify?sent=1&next=${encodeURIComponent(next)}`, '인증번호가 맞지 않거나 5분이 지났어요.');
  await db.user.update({ where: { id: u.id }, data: { phoneVerifiedAt: new Date(), phoneCode: null } });
  await audit(u.id, 'PHONE_VERIFIED', u.id, { mode: verifyMode() }, await clientIp());
  redirect(next);
}

export async function submitBusiness(fd: FormData) {
  const u = await requireUser('/me/profile');
  const bizNo = String(fd.get('bizNo') || '').replace(/\D/g, '');
  const bizName = String(fd.get('bizName') || '').trim();
  if (!bizChecksum(bizNo)) return back('/me/profile', '사업자등록번호 형식이 올바르지 않아요.');
  if (!bizName) return back('/me/profile', '상호를 입력해 주세요.');
  const st = await ntsStatus(bizNo);
  if (st === 'CLOSED') return back('/me/profile', '국세청 조회 결과 계속사업자가 아니에요. 휴·폐업 상태를 확인해 주세요.');
  await db.user.update({ where: { id: u.id }, data: { bizNo, bizName, bizStatus: st === 'ACTIVE' ? 'VERIFIED' : 'PENDING' } });
  await audit(u.id, 'BIZ_SUBMITTED', u.id, { nts: st });
  redirect(`/me/profile?ok=${encodeURIComponent(st === 'ACTIVE' ? '사업자 확인이 끝났어요.' : '사업자 정보를 접수했어요. 관리자가 확인한 뒤 배지가 붙어요.')}`);
}

export async function addRelated(fd: FormData) {
  const u = await requireUser('/me/profile');
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const relation = String(fd.get('relation') || '').trim().slice(0, 40) || '관계 미기재';
  if (!email.includes('@')) return back('/me/profile', '이메일을 확인해 주세요.');
  await db.relatedParty.upsert({ where: { sellerId_email: { sellerId: u.id, email } }, create: { sellerId: u.id, email, relation }, update: { relation } });
  redirect('/me/profile?ok=' + encodeURIComponent('특수관계인을 등록했어요. 이 회원은 내 경매에 입찰할 수 없어요.'));
}
export async function removeRelated(fd: FormData) {
  const u = await requireUser('/me/profile');
  await db.relatedParty.deleteMany({ where: { id: String(fd.get('id')), sellerId: u.id } });
  redirect('/me/profile');
}

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import process from 'node:process';
import { pinScreen } from './server/pinScreen.js';

export const config = { runtime: 'nodejs', matcher: '/:path*' };

const cookie = '__Host-demo_session';
const loginPath = '/demo-login';
const headers = { 'Cache-Control': 'private, no-store' };

function matches(a, b) {
  const hash = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function loginPage(failed = false) {
  return new Response(pinScreen(failed), { status: failed ? 401 : 200, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}

export default async function middleware(request) {
  return checkLogin(request, process.env);
}

export async function checkLogin(request, env) {
  const pin = env.DEMO_PIN;
  const secret = env.DEMO_SESSION_SECRET;
  if (!/^\d{4}$/.test(pin || '') || !secret) {
    return new Response('로그인 설정이 필요합니다.', { status: 503, headers });
  }
  const url = new URL(request.url);
  const sign = payload => createHmac('sha256', secret).update(pin + ':' + payload).digest('hex');
  if (url.pathname === loginPath && request.method === 'POST') {
    if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403, headers });
    const data = new URLSearchParams(await request.text());
    if (!matches(data.get('pin') || '', pin)) return loginPage(true);
    const payload = 'pin-session.' + (Date.now() + 8 * 3600000);
    return new Response(null, { status: 303, headers: { ...headers, Location: '/', 'Set-Cookie': `${cookie}=${payload}.${sign(payload)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800` } });
  }
  const token = (request.headers.get('cookie') || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1) || '';
  const [user, expires, signature] = token.split('.');
  // Honor already-issued, signed sessions until their original expiration.
  const legacyUsers = (env.DEMO_GITHUB_USERS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if ((user === 'pin-session' || legacyUsers.includes(user)) && Number(expires) > Date.now() && matches(signature || '', sign(user + '.' + expires))) return;
  if (url.pathname.startsWith('/api/')) return Response.json({ error: '로그인이 필요합니다.' }, { status: 401, headers });
  return loginPage();
}

// ชั้นเชื่อมกับ Neon Auth (Better Auth) ผ่าน REST
// คุกกี้ session อยู่คนละโดเมน จึงต้องส่ง credentials:'include' ทุกคำขอ
import { CONFIG, MOCK } from './config.js';

const base = CONFIG.AUTH_URL;
let tokenCache = { jwt: null, exp: 0 };

class AuthError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}
export { AuthError };

// แปลงข้อความผิดพลาดของ Better Auth เป็นภาษาไทยที่ผู้ใช้อ่านรู้เรื่อง
const TH_ERRORS = {
  INVALID_EMAIL_OR_PASSWORD: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  USER_ALREADY_EXISTS: 'อีเมลนี้ถูกใช้สมัครแล้ว',
  PASSWORD_TOO_SHORT: 'รหัสผ่านสั้นเกินไป',
  INVALID_EMAIL: 'รูปแบบอีเมลไม่ถูกต้อง',
};

async function call(path, { method = 'POST', body } = {}) {
  let res;
  try {
    res = await fetch(base + path, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new AuthError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต', 0, 'NETWORK');
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* ไม่ใช่ JSON */ }
  if (!res.ok) {
    const code = data?.code || data?.error?.code;
    throw new AuthError(TH_ERRORS[code] || data?.message || `ผิดพลาด (${res.status})`, res.status, code);
  }
  return { data, res };
}

export async function signUpEmail({ email, password, name }) {
  await call('/sign-up/email', { body: { email, password, name, callbackURL: location.origin + location.pathname } });
  tokenCache = { jwt: null, exp: 0 };
}

export async function signInEmail({ email, password }) {
  await call('/sign-in/email', { body: { email, password } });
  tokenCache = { jwt: null, exp: 0 };
}

// Google: เซิร์ฟเวอร์ตอบ url มาให้ redirect ไป
export async function signInGoogle() {
  const callbackURL = location.origin + location.pathname;
  const { data } = await call('/sign-in/social', { body: { provider: 'google', callbackURL } });
  if (!data?.url) throw new AuthError('เปิดหน้าเข้าสู่ระบบ Google ไม่ได้', 0, 'NO_URL');
  location.href = data.url;
}

export async function signOut() {
  try { await call('/sign-out', { body: {} }); } catch { /* ออกจากระบบฝั่งเครื่องอยู่ดี */ }
  tokenCache = { jwt: null, exp: 0 };
}

export async function getSession() {
  try {
    const { data } = await call('/get-session', { method: 'GET' });
    return data?.user ? { user: data.user, session: data.session } : null;
  } catch (e) {
    if (e.status === 401 || e.status === 404) return null;
    throw e;
  }
}

function decodeJwt(jwt) {
  try {
    const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(p))));
  } catch { return null; }
}

// JWT คือสิ่งที่ Data API ใช้ตัดสินสิทธิ์ อายุราว 15 นาที จึงขอใหม่ก่อนหมดอายุ 60 วินาที
export async function getToken({ force = false } = {}) {
  if (MOCK) return 'mock-token';
  if (!force && tokenCache.jwt && Date.now() < tokenCache.exp - 60_000) return tokenCache.jwt;

  let jwt = null;
  try {
    const { data } = await call('/token', { method: 'GET' });
    jwt = data?.token || null;
  } catch { /* ลองทางสำรองด้านล่าง */ }

  if (!jwt) {
    // ทางสำรอง: JWT มากับ header ของ get-session
    const { res } = await call('/get-session', { method: 'GET' });
    jwt = res.headers.get('set-auth-jwt');
  }
  if (!jwt) throw new AuthError('ไม่ได้รับ token จากเซิร์ฟเวอร์ กรุณาเข้าสู่ระบบใหม่', 401, 'NO_TOKEN');

  const claims = decodeJwt(jwt);
  tokenCache = { jwt, exp: claims?.exp ? claims.exp * 1000 : Date.now() + 10 * 60_000 };
  return jwt;
}

export async function currentUserId() {
  const jwt = await getToken();
  return decodeJwt(jwt)?.sub || null;
}

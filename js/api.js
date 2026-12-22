// ชั้นเรียกข้อมูลผ่าน Neon Data API (PostgREST)
// ไม่มีการเช็คสิทธิ์ที่นี่ — สิทธิ์ทั้งหมดตัดสินโดย RLS ในฐานข้อมูล
import { CONFIG, MOCK } from './config.js';
import { getToken, AuthError } from './auth.js';
import { mockQuery } from './mock.js';

export class ApiError extends Error {
  constructor(message, status, detail) { super(message); this.status = status; this.detail = detail; }
}

async function request(path, { method = 'GET', body, prefer, retry = true } = {}) {
  if (MOCK) return mockQuery(method, path, body);

  const jwt = await getToken();
  const headers = { Authorization: `Bearer ${jwt}` };
  if (body) headers['Content-Type'] = 'application/json';
  if (prefer) headers['Prefer'] = prefer;

  let res;
  try {
    res = await fetch(CONFIG.DATA_API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต', 0);
  }

  // token หมดอายุระหว่างใช้งาน — ขอใหม่แล้วลองอีกครั้งเดียว
  if (res.status === 401 && retry) {
    await getToken({ force: true });
    return request(path, { method, body, prefer, retry: false });
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* ว่าง */ }

  if (!res.ok) {
    // 42501 = RLS ปฏิเสธ, 23505 = ค่าซ้ำ, 23514 = ผิดกติกา CHECK
    const code = data?.code;
    const msg = code === '42501' ? 'ไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้'
              : code === '23505' ? 'ข้อมูลนี้มีอยู่แล้ว'
              : data?.message || `ฐานข้อมูลตอบกลับผิดพลาด (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }
  return data;
}

const qs = (params = {}) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) u.append(k, v);
  const s = u.toString();
  return s ? '?' + s : '';
};

export const api = {
  select: (table, params) => request(`/${table}${qs(params)}`),
  insert: (table, rows, { returning = true } = {}) =>
    request(`/${table}`, { method: 'POST', body: rows,
      prefer: returning ? 'return=representation' : 'return=minimal' }),
  update: (table, params, patch) =>
    request(`/${table}${qs(params)}`, { method: 'PATCH', body: patch, prefer: 'return=representation' }),
  rpc: (fn, args = {}) => request(`/rpc/${fn}`, { method: 'POST', body: args }),
};

export { AuthError };

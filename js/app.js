import { CONFIG, MOCK } from './config.js';
import { LOGO } from './logo.js';
import * as auth from './auth.js';
import { api } from './api.js';
import { MOCK_USER } from './mock.js';
import { esc, THB, fmtD, fmtDT, toast, confirmSheet, busy, scenery, topBar, bottomNav,
         emptyState, errorState, skeletons, GOOGLE_G,
         passwordField, togglePassword, openSheet, closeSheet } from './ui.js';

const S = {
  user: null,       // บัญชีจาก Neon Auth
  profile: null,    // แถวใน profiles
  shop: null,       // ร้านของผู้ใช้ (ถ้าเป็นร้านค้า)
  tab: 'home',
  authTab: 'login',
  reg: {},
  draft: {},
  viewAs: 'super',
  err: '',
};
const $ = id => document.getElementById(id);
const el = { top: null, screen: null, nav: null };

/* ===================== boot ===================== */
async function boot() {
  el.top = $('topSlot'); el.screen = $('screen'); el.nav = $('navSlot');
  wireDelegates();
  showSplash();
  try {
    const qp = new URLSearchParams(location.search);
    if (MOCK && !qp.has('guest')) {
      S.user = MOCK_USER;
      S.profile = { ...(await api.select('profiles'))[0] };
      const as = qp.get('as');                       // ?as=shop | ?as=super สำหรับตรวจหน้าจอ
      if (as === 'shop' || as === 'super') {        // ทั้งสองบทบาทแก้ไขร้านได้
        S.profile.role = as;
        S.shop = (await api.select('shops'))[0];
      }
    }
    else {
      const sess = await auth.getSession();
      if (sess) { S.user = sess.user; await loadProfile(); }
    }
  } catch (e) {
    S.err = e.message;
  }
  render();
}

function showSplash() {
  el.top.innerHTML = ''; el.nav.innerHTML = '';
  el.screen.className = 'authmode';
  el.screen.innerHTML = `<div class="authwrap">${scenery()}
    <div class="authinner">
      <div class="applogo"><img src="${LOGO}" alt=""></div>
      <h1 class="appname">${esc(CONFIG.APP_NAME)}</h1>
      <p class="apptag">กำลังเปิดแอพ…</p>
    </div></div>`;
}

async function loadProfile() {
  const uid = await auth.currentUserId();
  const rows = await api.select('profiles', { id: `eq.${uid}`, select: '*', limit: 1 });
  S.profile = rows?.[0] || null;
  S.shop = null;
  // ร้านมีร้านเดียว เจ้าของร้านและเจ้าของแอพแก้ไขได้ทั้งคู่ (RLS บังคับซ้ำอีกชั้น)
  if (S.profile?.role === 'shop') {
    S.shop = (await api.select('shops', { owner_id: `eq.${uid}`, select: '*', limit: 1 }))?.[0] || null;
  } else if (S.profile?.role === 'super') {
    S.shop = (await api.select('shops', { select: '*', limit: 1 }))?.[0] || null;
  }
}

/* ===================== router ===================== */
// เจ้าของแอพสลับไปดูมุมมองร้านค้าได้ (อ่านอย่างเดียว — RLS ไม่ให้เขียน)
const isSuper   = () => S.profile?.role === 'super';
const shopView  = () => isSuper() && S.viewAs === 'shop';

function render() {
  if (!S.user) return renderAuth();
  if (!S.profile) return renderCompleteProfile();
  el.screen.className = '';
  const r = S.profile.role;
  if (r === 'customer') return renderCustomer();
  if (r === 'shop' || shopView()) return renderShop();
  return renderSuper();
}

function setViewAs(v) {
  S.viewAs = v; S.tab = 'home'; render();
  toast(v === 'shop' ? 'กำลังดูในมุมมองร้านค้า' : 'กลับสู่มุมมองเจ้าของแอพ');
}

const superBar = () => shopView()
  ? `<div class="notice" style="display:flex;align-items:center;gap:10px">
       <span class="grow">👁️ คุณกำลังดูในมุมมอง <b>ร้านค้า</b> — ดูได้อย่างเดียว แก้ไขไม่ได้</span>
       <button class="btn sm ghost nowrap" data-act="exitShopView">กลับ</button></div>` : '';

/* ===================== auth ===================== */
function authShell(cardHtml) {
  el.top.innerHTML = ''; el.nav.innerHTML = '';
  el.screen.className = 'authmode';
  el.screen.innerHTML = `<div class="authwrap">${scenery()}
    <div class="authinner">
      <div class="applogo"><img src="${LOGO}" alt="โลโก้เปี๊ยะอิ่มสุข"></div>
      <h1 class="appname">${esc(CONFIG.APP_NAME)}</h1>
      <p class="apptag">${esc(CONFIG.TAGLINE)}<br>ส่งตรงความอร่อยถึงบ้านคุณ</p>
      <div class="authcard">${cardHtml}</div>
      <div class="authver">${esc(CONFIG.VERSION)}</div>
    </div></div>`;
  el.screen.scrollTop = 0;
}

const googleBtn = (label) =>
  `<button class="btn google" data-act="google">${GOOGLE_G}${esc(label)}</button>`;

function renderAuth() {
  const errHtml = S.err ? `<div class="err">${esc(S.err)}</div>` : '';
  if (S.authTab === 'register') return renderRegister(errHtml);
  authShell(`
    <h2 class="authh">เข้าสู่ระบบ</h2>${errHtml}
    ${googleBtn('เข้าสู่ระบบด้วย Google')}
    <div class="orline">หรือใช้อีเมล</div>
    <div class="field"><label class="fl">อีเมล</label>
      <input id="lgEmail" inputmode="email" autocomplete="username" placeholder="you@mail.com" value="${esc(S.lgEmail || '')}"></div>
    ${passwordField('lgPass', 'รหัสผ่าน', '••••••••', 'current-password')}
    <button class="btn" data-act="login">เข้าสู่ระบบ</button>
    <div class="authrow"><button data-act="forgot">ลืมรหัสผ่าน?</button>
      <button data-act="toRegister">สมัครสมาชิก</button></div>`);
}

function renderRegister(errHtml) {
  const v = k => esc(S.reg[k] || '');
  authShell(`
    <h2 class="authh">สมัครสมาชิก</h2>${errHtml}
    <div class="field"><label class="fl">ชื่อ-นามสกุล *</label>
      <input id="rgName" value="${v('rgName')}" placeholder="เช่น สมหญิง ใจดี"></div>
    <div class="field"><label class="fl">เบอร์โทรศัพท์ *</label>
      <input id="rgPhone" inputmode="tel" value="${v('rgPhone')}" placeholder="08x-xxx-xxxx"></div>
    <div class="field"><label class="fl">อีเมล *</label>
      <input id="rgEmail" inputmode="email" value="${v('rgEmail')}" placeholder="you@mail.com"></div>
    <div class="field"><label class="fl">ที่อยู่สำหรับจัดส่ง *</label>
      <textarea id="rgAddr" placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์">${v('rgAddr')}</textarea></div>
    ${passwordField('rgPass', 'รหัสผ่าน *', 'อย่างน้อย 8 ตัวอักษร', 'new-password')}
    ${passwordField('rgPass2', 'ยืนยันรหัสผ่าน *', 'พิมพ์รหัสผ่านอีกครั้ง', 'new-password')}
    <button class="btn green" data-act="register">ลงทะเบียน</button>
    <div class="orline">หรือ</div>
    ${googleBtn('สมัครด้วย Google')}
    <div class="adminhint">แอพนี้มีร้านเดียวคือ <b>เปี๊ยะอิ่มสุข</b> สิทธิ์เจ้าของร้านและเจ้าของแอพกำหนดจากหลังบ้าน ไม่เปิดให้สมัครเอง</div>
    <div class="authback"><button data-act="toLogin">‹ กลับไปหน้าเข้าสู่ระบบ</button></div>`);
}

function captureReg() {
  ['rgName','rgPhone','rgEmail','rgAddr'].forEach(id => {
    const n = $(id); if (n) S.reg[id] = n.value;
  });
}

async function doLogin(btn) {
  const email = ($('lgEmail')?.value || '').trim();
  const pass  = ($('lgPass')?.value || '');
  if (!email) return toast('กรุณากรอกอีเมล');
  if (!pass)  return toast('กรุณากรอกรหัสผ่าน');
  busy(btn, true, 'กำลังเข้าสู่ระบบ…');
  try {
    await auth.signInEmail({ email, password: pass });
    const sess = await auth.getSession();
    S.user = sess?.user; S.err = '';
    await loadProfile();
    render();
  } catch (e) { S.err = e.message; renderAuth(); }
  finally { busy(btn, false); }
}

async function doGoogle(btn) {
  busy(btn, true, 'กำลังเปิด Google…');
  try { await auth.signInGoogle(); }
  catch (e) { S.err = e.message; busy(btn, false); renderAuth(); }
}

async function doRegister(btn) {
  captureReg();
  const g = k => (S.reg[k] || '').trim();
  const name = g('rgName'), phone = g('rgPhone'), email = g('rgEmail'), addr = g('rgAddr');
  const pass = $('rgPass')?.value || '', pass2 = $('rgPass2')?.value || '';
  if (!name)  return toast('กรุณากรอกชื่อ-นามสกุล');
  if (!/^[0-9+\-\s]{9,15}$/.test(phone)) return toast('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('รูปแบบอีเมลไม่ถูกต้อง');
  if (!addr) return toast('กรุณากรอกที่อยู่');
  if (pass.length < 8) return toast('รหัสผ่านอย่างน้อย 8 ตัวอักษร');
  if (pass !== pass2)  return toast('รหัสผ่านทั้งสองช่องไม่ตรงกัน');

  busy(btn, true, 'กำลังลงทะเบียน…');
  try {
    await auth.signUpEmail({ email, password: pass, name });
    const sess = await auth.getSession();
    S.user = sess?.user;
    try {
      await createProfile({ role: 'customer', full_name: name, email, phone, address: addr });
      S.err = ''; S.reg = {};
      toast('ลงทะเบียนสำเร็จ ยินดีต้อนรับค่ะ 💗');
    } catch (e) {
      // บัญชีสร้างแล้วแต่โปรไฟล์ไม่ผ่าน — ให้กรอกต่อหน้าถัดไป ไม่ต้องสมัครใหม่
      S.err = e.message + ' — กรอกข้อมูลอีกครั้งเพื่อเริ่มใช้งานได้เลย';
    }
    render();
  } catch (e) {
    // บัญชีถูกสร้างก่อนโปรไฟล์เสมอ ถ้าคนเดิมเคยสมัครค้างไว้ อย่าปล่อยให้ตัน
    // พาไปหน้าเข้าสู่ระบบพร้อมเติมอีเมลให้ แล้วระบบจะพาไปกรอกโปรไฟล์ต่อเอง
    if (e.code === 'USER_ALREADY_EXISTS') {
      S.lgEmail = email; S.authTab = 'login';
      S.err = 'อีเมลนี้เคยสมัครไว้แล้ว ลองเข้าสู่ระบบด้วยรหัสผ่านเดิมดูค่ะ — ถ้าครั้งก่อนกรอกข้อมูลไม่ครบ ระบบจะพาไปกรอกต่อให้เอง';
      return renderAuth();
    }
    S.err = e.message; renderRegister(`<div class="err">${esc(e.message)}</div>`);
  }
  finally { busy(btn, false); }
}

function roleFor(email, picked) {
  // สิทธิ์เจ้าของแอพผูกกับอีเมลเดียว ไม่มีให้เลือกในหน้าจอ และฐานข้อมูลบังคับซ้ำอีกชั้น
  return (email || '').trim().toLowerCase() === CONFIG.SUPER_EMAIL ? 'super' : picked;
}

// แอพนี้มีร้านเดียว ร้านถูกตั้งไว้แล้วในฐานข้อมูล ผู้สมัครจึงเป็นลูกค้าเสมอ
// สิทธิ์เจ้าของร้านตั้งจากหน้าเจ้าของแอพ (set_shop_owner) ไม่ใช่จากการสมัคร
async function createProfile({ role, full_name, email, phone, address }) {
  const uid = await auth.currentUserId();
  const [p] = await api.insert('profiles', { id: uid, role: roleFor(email, role), full_name, email, phone, address });
  S.profile = p;
}

/* ---- ผู้ใช้ที่เข้าด้วย Google ครั้งแรกยังไม่มีโปรไฟล์ ต้องกรอกเพิ่ม ---- */
function renderCompleteProfile() {
  const isSuper = (S.user?.email || '').toLowerCase() === CONFIG.SUPER_EMAIL;
  authShell(`
    <h2 class="authh">อีกนิดเดียว</h2>
    <p class="muted" style="margin-top:-8px">เข้าสู่ระบบด้วย <b>${esc(S.user?.email || '')}</b> แล้ว กรอกข้อมูลเพิ่มเพื่อเริ่มใช้งาน</p>
    ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
    ${isSuper ? `<div class="adminhint" style="margin:0 0 14px">🛡️ บัญชีนี้คือ <b>เจ้าของแอพ</b> ระบบตั้งสิทธิ์ให้อัตโนมัติ</div>` : ''}
    <div class="field"><label class="fl">ชื่อ-นามสกุล *</label>
      <input id="rgName" value="${esc(S.reg.rgName || S.user?.name || '')}"></div>
    <div class="field"><label class="fl">เบอร์โทรศัพท์ *</label>
      <input id="rgPhone" inputmode="tel" value="${esc(S.reg.rgPhone || '')}" placeholder="08x-xxx-xxxx"></div>
    <div class="field"><label class="fl">ที่อยู่สำหรับจัดส่ง *</label>
      <textarea id="rgAddr">${esc(S.reg.rgAddr || '')}</textarea></div>
    <button class="btn" data-act="completeProfile">เริ่มใช้งาน</button>
    <div class="authback"><button data-act="logout">ออกจากระบบ</button></div>`);
}

async function doCompleteProfile(btn) {
  captureReg();
  const g = k => (S.reg[k] || '').trim();
  if (!g('rgName')) return toast('กรุณากรอกชื่อ-นามสกุล');
  if (!/^[0-9+\-\s]{9,15}$/.test(g('rgPhone'))) return toast('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง');
  if (!g('rgAddr')) return toast('กรุณากรอกที่อยู่');
  busy(btn, true, 'กำลังบันทึก…');
  try {
    await createProfile({ role: 'customer', full_name: g('rgName'), email: S.user.email,
      phone: g('rgPhone'), address: g('rgAddr') });
    S.err = ''; S.reg = {}; render();
  } catch (e) { S.err = e.message; renderCompleteProfile(); }
  finally { busy(btn, false); }
}

/* ===================== ลูกค้า ===================== */
const CUST_TABS = [
  { k: 'home',   i: '🏠', t: 'หน้าแรก' },
  { k: 'orders', i: '🧾', t: 'ออเดอร์' },
  { k: 'cart',   i: '🛒', t: 'ตะกร้า' },
  { k: 'chat',   i: '💬', t: 'แชท' },
  { k: 'more',   i: '⋯',  t: 'เพิ่มเติม' },
];

function shell(title, sub, opts, body, tabs) {
  el.screen.className = '';
  el.top.innerHTML = topBar(title, sub, opts);
  el.screen.innerHTML = body;
  el.nav.innerHTML = bottomNav(tabs, S.tab);
  el.screen.scrollTop = 0;
}

async function renderCustomer() {
  const firstName = (S.profile.full_name || '').replace(/^คุณ/, '');
  if (S.tab === 'more')  return renderMore(CUST_TABS);
  if (S.tab !== 'home')  return shell(CUST_TABS.find(t => t.k === S.tab).t, '', {},
      emptyState('🚧', 'หน้านี้กำลังต่อเข้ากับฐานข้อมูล จะเปิดใช้ในรอบถัดไป'), CUST_TABS);

  shell(CONFIG.APP_NAME, `สวัสดีค่ะ คุณ${firstName}`, { logo: LOGO }, skeletons(3), CUST_TABS);
  try {
    const [banners, products] = await Promise.all([
      api.select('banners', { is_active: 'eq.true', select: '*', order: 'sort_order' }),
      api.select('products', { is_active: 'eq.true', select: '*,shops(name,slug)', order: 'sort_order' }),
    ]);
    const cats = [...new Set(products.map(p => p.category))];
    el.screen.innerHTML = `
      ${banners.length ? `<div class="bannerWrap">${banners.map(b => `
        <div class="banner" style="background:${esc(b.bg)}"><span class="ic">${b.icon}</span>
          <div class="grow"><b>${esc(b.title)}</b><span>${esc(b.subtitle)}</span></div></div>`).join('')}</div>` : ''}
      ${products.length ? cats.map(c => `
        <div class="ttl">${esc(c)}</div>
        <div class="pgrid">${products.filter(p => p.category === c).map(pCard).join('')}</div>`).join('')
        : emptyState('📦', 'ยังไม่มีสินค้าในระบบ')}`;
  } catch (e) {
    el.screen.innerHTML = errorState(e.message);
  }
}

const pCard = p => `
  <div class="pcard">
    <div class="img" style="background:var(--pink-s)">${p.icon}</div>
    <div class="bd">
      <div class="nm">${esc(p.name)}</div>
      <div class="muted">${esc(p.shops?.name || '')}</div>
      <div class="grow"></div>
      <div class="pr">${THB(p.price)} <span class="muted" style="font-weight:400">/ ${esc(p.unit)}</span></div>
      <div class="add">+ ใส่ตะกร้า</div>
    </div>
  </div>`;

/* ===================== ร้านค้า ===================== */
const SHOP_TABS = [
  { k: 'home',     i: '🏠', t: 'หน้าแรก' },
  { k: 'orders',   i: '🧾', t: 'ออเดอร์' },
  { k: 'sum',      i: '📊', t: 'สรุปยอด' },
  { k: 'products', i: '🥮', t: 'สินค้า' },
  { k: 'chat',     i: '💬', t: 'แชท' },
  { k: 'more',     i: '⋯',  t: 'เพิ่มเติม' },
];

async function renderShop() {
  if (S.tab === 'more') return renderMore(SHOP_TABS);
  if (!S.shop) return shell('ร้านค้า', '', {},
    errorState('ยังไม่พบร้านของคุณในระบบ หากเพิ่งสมัคร ลองออกจากระบบแล้วเข้าใหม่'), SHOP_TABS);

  if (S.tab === 'products') {
    shell('สินค้าและราคา', S.shop.name, {}, skeletons(3), SHOP_TABS);
    try {
      const ps = await api.select('products', { shop_id: `eq.${S.shop.id}`, select: '*', order: 'sort_order' });
      el.screen.innerHTML = superBar() + (ps.length ? ps.map(p => `
        <div class="card"><div class="plist">
          <div class="img" style="background:var(--pink-s)">${p.icon}</div>
          <div class="grow"><div style="font-weight:600;font-size:13.5px;line-height:1.4">${esc(p.name)}</div>
            <div class="muted">${esc(p.category)} · คงเหลือ ${p.stock} ${esc(p.unit)}</div></div></div>
          <div class="between" style="margin-top:9px">
            <div class="row" style="gap:12px;font-size:12.5px">
              <span>ขาย <b>${THB(p.price)}</b></span>
              <span class="muted">ทุน ${THB(p.cost)}</span>
              <span class="chip g">กำไร ${THB(p.price - p.cost)}</span>
            </div></div></div>`).join('') : emptyState('📦', 'ยังไม่มีสินค้า'));
    } catch (e) { el.screen.innerHTML = errorState(e.message); }
    return;
  }

  if (S.tab === 'orders') return renderShopOrders();
  if (S.tab === 'sum')    return renderShopSummary();

  if (S.tab !== 'home') return shell(SHOP_TABS.find(t => t.k === S.tab).t, S.shop.name, {},
    superBar() + emptyState('🚧', 'หน้านี้กำลังต่อเข้ากับฐานข้อมูล จะเปิดใช้ในรอบถัดไป'), SHOP_TABS);

  shell(S.shop.name, 'แดชบอร์ดร้านค้า', { logo: S.shop.logo_url || LOGO }, skeletons(2), SHOP_TABS);
  try {
    const orders = await api.select('orders', { shop_id: `eq.${S.shop.id}`,
      select: 'id,status,total,delivered_at,placed_at', order: 'placed_at.desc' });
    const pending   = orders.filter(o => o.status === 'pending');
    const delivered = orders.filter(o => o.status === 'delivered');
    const sales     = delivered.reduce((s, o) => s + Number(o.total), 0);
    const mKey      = new Date().toISOString().slice(0, 7);
    const mSales    = delivered.filter(o => (o.delivered_at || '').slice(0, 7) === mKey)
                               .reduce((s, o) => s + Number(o.total), 0);
    el.screen.innerHTML = superBar() + `
      <div class="hero" style="background:${esc(S.shop.cover)}">
        <div class="row"><div class="av" style="width:52px;height:52px;border-radius:14px;background:#fff">🏪</div>
        <div class="grow"><h3>${esc(S.shop.name)}</h3><p>ยอดขายเดือนนี้ ${THB(mSales)}</p></div></div></div>
      ${pending.length ? `<div class="notice">🔔 มี <b>${pending.length} ออเดอร์</b> รอคุณกดรับ</div>` : ''}
      <div class="kpis">
        <div class="kpi"><div class="lb">🧾 คำสั่งซื้อทั้งหมด</div><div class="vl">${orders.length} <small>ออเดอร์</small></div></div>
        <div class="kpi"><div class="lb">🚚 จัดส่งแล้ว</div><div class="vl">${delivered.length} <small>ออเดอร์</small></div></div>
        <div class="kpi"><div class="lb">💰 ยอดขายสะสม</div><div class="vl">${THB(sales)}</div></div>
        <div class="kpi"><div class="lb">⏳ รอรับออเดอร์</div><div class="vl">${pending.length} <small>ออเดอร์</small></div></div>
      </div>
      ${orders.length ? '' : emptyState('📭', 'ยังไม่มีออเดอร์เข้ามา')}`;
  } catch (e) { el.screen.innerHTML = errorState(e.message); }
}

const ORDER_ST = {
  pending:   { t: 'รอร้านรับออเดอร์', c: 'y' },
  accepted:  { t: 'รับแล้ว รอจัดส่ง', c: 'b' },
  delivered: { t: 'จัดส่งแล้ว',       c: 'g' },
  rejected:  { t: 'ร้านปฏิเสธ',       c: 'grey' },
  cancelled: { t: 'ลูกค้ายกเลิก',     c: 'grey' },
};

async function renderShopOrders() {
  shell('ออเดอร์', 'เรียงตามเวลาที่ลูกค้ากดสั่ง', {}, superBar() + skeletons(3), SHOP_TABS);
  try {
    const rows = await api.select('orders', {
      shop_id: `eq.${S.shop.id}`,
      select: '*,profiles(full_name,phone,address),order_items(name,icon,qty,unit_price,line_total)',
      order: 'placed_at.asc',
    });
    S.orders = rows || [];
    paintShopOrders();
  } catch (e) { el.screen.innerHTML = superBar() + errorState(e.message); }
}

function paintShopOrders() {
  const all = S.orders || [];
  const f = S.ordFilter || 'pending';
  const counts = Object.fromEntries(Object.keys(ORDER_ST).map(k => [k, all.filter(o => o.status === k).length]));
  const list = all.filter(o => o.status === f);

  el.screen.innerHTML = superBar() + `
    <div class="scroll-x" style="margin-bottom:12px">
      ${Object.entries(ORDER_ST).map(([k, v]) =>
        `<button class="chip ${f === k ? '' : 'grey'}" data-ordfilter="${k}">${esc(v.t)} (${counts[k]})</button>`).join('')}
    </div>
    ${f === 'pending' && list.length ? `<div class="notice">คิวเรียงตาม<b>เวลาที่ลูกค้ากดสั่งสำเร็จ</b> จากเก่าไปใหม่</div>` : ''}
    ${list.length ? list.map((o, i) => orderCard(o, f === 'pending' ? i + 1 : null)).join('')
      : all.length ? emptyState('📭', 'ไม่มีออเดอร์ในสถานะนี้')
      : emptyState('📭', 'ยังไม่มีออเดอร์เข้ามาเลย เพราะหน้าตะกร้าและการสั่งซื้อของลูกค้ายังไม่เปิดใช้งาน')}`;
}

function orderCard(o, queue) {
  const st = ORDER_ST[o.status] || { t: o.status, c: 'grey' };
  const cust = o.profiles || {};
  const items = o.order_items || [];
  return `<div class="ordcard">
    <div class="hd">
      <div class="row grow">${queue ? `<span class="chip y">คิว ${queue}</span>` : ''}
        <div class="grow"><div class="code">${esc(o.code)}</div>
          <div class="muted">${esc(cust.full_name || 'ลูกค้า')} · ${fmtDT(o.placed_at)}</div></div>
      </div>
      <span class="chip ${st.c}">${esc(st.t)}</span>
    </div>
    <div class="olines">${items.map(i => `${i.icon} ${esc(i.name)} ×${i.qty}`).join('<br>') || '—'}</div>
    ${cust.phone ? `<div class="muted" style="margin-top:7px">📞 ${esc(cust.phone)}</div>` : ''}
    ${cust.address ? `<div class="muted" style="line-height:1.6">📍 ${esc(cust.address)}</div>` : ''}
    <div class="between" style="margin-top:9px">
      <span class="muted">ขอรับ ${fmtD(o.requested_date)}${
        o.confirmed_date && o.confirmed_date !== o.requested_date ? ` → ส่ง ${fmtD(o.confirmed_date)}` : ''}</span>
      <b>${THB(o.total)}</b>
    </div>
    ${o.note ? `<div class="muted" style="margin-top:7px">“${esc(o.note)}”</div>` : ''}
  </div>`;
}

async function renderShopSummary() {
  shell('สรุปยอดรายสินค้า', S.shop.name, {}, superBar() + skeletons(2), SHOP_TABS);
  try {
    const rows = await api.select('orders', {
      shop_id: `eq.${S.shop.id}`, status: 'eq.delivered',
      select: 'total,delivered_at,order_items(name,icon,qty,unit_price,unit_cost,line_total)',
    });
    const map = {};
    let tS = 0, tC = 0, tQ = 0;
    (rows || []).forEach(o => (o.order_items || []).forEach(i => {
      const r = map[i.name] ||= { name: i.name, icon: i.icon, qty: 0, sales: 0, cost: 0 };
      r.qty += i.qty; r.sales += Number(i.line_total); r.cost += Number(i.unit_cost) * i.qty;
      tQ += i.qty; tS += Number(i.line_total); tC += Number(i.unit_cost) * i.qty;
    }));
    const list = Object.values(map).sort((a, b) => b.sales - a.sales);
    el.screen.innerHTML = superBar() + (list.length ? `
      <div class="kpis">
        <div class="kpi"><div class="lb">📦 จำนวนที่ขาย</div><div class="vl">${tQ} <small>ชิ้น</small></div></div>
        <div class="kpi"><div class="lb">💰 ยอดขาย</div><div class="vl">${THB(tS)}</div></div>
        <div class="kpi"><div class="lb">🏷️ ต้นทุน</div><div class="vl">${THB(tC)}</div></div>
        <div class="kpi"><div class="lb">📈 กำไร</div><div class="vl">${THB(tS - tC)}</div></div>
      </div>
      <div class="card"><b>สรุปรายสินค้า</b><div class="tbwrap" style="margin-top:8px">
        <table class="tb"><thead><tr><th>สินค้า</th><th>จำนวน</th><th>ยอดขาย</th><th>ต้นทุน</th><th>กำไร</th></tr></thead>
        <tbody>${list.map(r => `<tr>
          <td style="max-width:168px;overflow:hidden;text-overflow:ellipsis">${r.icon} ${esc(r.name)}</td>
          <td>${r.qty}</td><td>${THB(r.sales)}</td><td>${THB(r.cost)}</td>
          <td style="color:#2E8C62;font-weight:600">${THB(r.sales - r.cost)}</td></tr>`).join('')}
        <tr style="font-weight:700"><td>รวม</td><td>${tQ}</td><td>${THB(tS)}</td><td>${THB(tC)}</td>
          <td style="color:#2E8C62">${THB(tS - tC)}</td></tr></tbody></table></div></div>`
      : emptyState('📊', 'ยังไม่มียอดขาย เพราะยังไม่มีออเดอร์ที่จัดส่งสำเร็จ'));
  } catch (e) { el.screen.innerHTML = superBar() + errorState(e.message); }
}

/* ===================== เจ้าของแอพ ===================== */
const SUPER_TABS = [
  { k: 'home',    i: '📈', t: 'ภาพรวม' },
  { k: 'members', i: '👥', t: 'สมาชิก' },
  { k: 'ban',     i: '📢', t: 'แบนเนอร์' },
  { k: 'shops',   i: '🏪', t: 'ร้านค้า' },
  { k: 'more',    i: '⋯',  t: 'เพิ่มเติม' },
];

async function renderSuper() {
  if (S.tab === 'more') return renderMore(SUPER_TABS);
  if (S.tab === 'shops') return renderSuperShop();
  if (S.tab === 'members') return renderMembers();
  if (S.tab !== 'home') return shell(SUPER_TABS.find(t => t.k === S.tab).t, 'Superadmin', {},
    emptyState('🚧', 'หน้านี้กำลังต่อเข้ากับฐานข้อมูล จะเปิดใช้ในรอบถัดไป'), SUPER_TABS);

  shell('ภาพรวมแอพ', 'Superadmin', {}, skeletons(2), SUPER_TABS);
  try {
    const st = await api.rpc('platform_stats');
    el.screen.innerHTML = `
      <div class="hero" style="background:linear-gradient(135deg,#84C1EE,#B3A2E6)">
        <h3>ภาพรวมการใช้งานแอพ</h3><p>ข้อมูลรวมทุกร้านในระบบ</p></div>
      <div class="notice">สิทธิ์ของเจ้าของแอพ: ดูยอดใช้งานและตั้งค่าแบนเนอร์เท่านั้น — ฐานข้อมูลไม่เปิดให้อ่านรายละเอียดออเดอร์หรือข้อมูลลูกค้า</div>
      <div class="kpis">
        <div class="kpi"><div class="lb">🏪 ร้านค้าในระบบ</div><div class="vl">${st.shops} <small>ร้าน</small></div></div>
        <div class="kpi"><div class="lb">👥 ผู้ใช้ลงทะเบียน</div><div class="vl">${st.customers} <small>คน</small></div></div>
        <div class="kpi"><div class="lb">🧾 ออเดอร์ทั้งหมด</div><div class="vl">${st.orders_total}</div></div>
        <div class="kpi"><div class="lb">📅 ออเดอร์เดือนนี้</div><div class="vl">${st.orders_this_month}</div></div>
      </div>
      <div class="card"><b>มูลค่ารวมที่เกิดขึ้นในแอพ (GMV)</b>
        <div style="font-size:27px;font-weight:700;margin-top:4px">${THB(st.gmv)}</div>
        <div class="muted">จากออเดอร์ที่จัดส่งสำเร็จทั้งหมด</div></div>
      <div class="card"><b>การใช้งานรายร้าน</b>
        ${(st.per_shop || []).map(p => `
          <div style="margin-top:11px"><div class="between" style="font-size:13px">
            <span>${esc(p.name)}</span><span class="muted">${p.delivered} ออเดอร์ · ${THB(p.revenue)}</span></div></div>`).join('')
          || '<div class="muted" style="margin-top:8px">ยังไม่มีข้อมูล</div>'}</div>`;
  } catch (e) { el.screen.innerHTML = errorState(e.message); }
}

/* ---------- รายชื่อสมาชิกทั้งหมด (เจ้าของแอพ) ---------- */
const ROLE_TH = { customer: 'ลูกค้า', shop: 'เจ้าของร้าน', super: 'เจ้าของแอพ' };
const ROLE_CHIP = { customer: '', shop: 'g', super: 'b' };

async function renderMembers() {
  shell('สมาชิก', 'Superadmin', {}, skeletons(3), SUPER_TABS);
  try {
    S.members = await api.rpc('platform_members') || [];
    el.screen.innerHTML = `
      <div class="field" style="margin-bottom:10px">
        <input id="memQ" placeholder="ค้นหาชื่อ อีเมล หรือเบอร์โทร" value="${esc(S.memQ || '')}"></div>
      <div class="scroll-x" style="margin-bottom:12px" id="memChips"></div>
      <div id="memList"></div>`;
    document.getElementById('memQ').addEventListener('input', e => {
      S.memQ = e.target.value; paintMembers();          // วาดเฉพาะรายการ ช่องค้นหาจึงไม่เสียโฟกัส
    });
    paintMembers();
  } catch (e) { el.screen.innerHTML = errorState(e.message); }
}

function paintMembers() {
  const all = S.members || [];
  const counts = {
    all: all.length,
    customer: all.filter(m => m.role === 'customer').length,
    shop: all.filter(m => m.role === 'shop').length,
    incomplete: all.filter(m => !m.has_profile).length,
  };
  const f = S.memFilter || 'all';
  const chips = [['all', `ทั้งหมด (${counts.all})`], ['customer', `ลูกค้า (${counts.customer})`],
                 ['shop', `เจ้าของร้าน (${counts.shop})`], ['incomplete', `ยังไม่สมบูรณ์ (${counts.incomplete})`]];
  const box = document.getElementById('memChips');
  if (box) box.innerHTML = chips.map(c =>
    `<button class="chip ${f === c[0] ? '' : 'grey'}" data-memfilter="${c[0]}">${esc(c[1])}</button>`).join('');

  const q = (S.memQ || '').trim().toLowerCase();
  const rows = all
    .filter(m => f === 'all' || (f === 'incomplete' ? !m.has_profile : m.role === f))
    .filter(m => !q || [m.full_name, m.email, m.phone].some(v => (v || '').toLowerCase().includes(q)));

  const list = document.getElementById('memList');
  if (!list) return;
  list.innerHTML = rows.length ? rows.map(m => `
    <div class="card">
      <div class="row">
        <div class="av" style="background:var(--pink-s)">${m.photo_url
          ? `<img src="${esc(m.photo_url)}" style="width:100%;height:100%;object-fit:cover">`
          : roleIcon(m.role)}</div>
        <div class="grow">
          <b style="font-size:14px">${esc(m.full_name || '(ยังไม่ได้ใส่ชื่อ)')}</b>
          <div class="muted" style="word-break:break-all">${esc(m.email)}</div>
          <div class="muted">${esc(m.phone || 'ยังไม่ได้ใส่เบอร์โทร')}</div>
        </div>
        ${m.has_profile
          ? `<span class="chip ${ROLE_CHIP[m.role] || ''}">${ROLE_TH[m.role] || m.role}</span>`
          : `<span class="chip y">ยังไม่สมบูรณ์</span>`}
      </div>
      ${m.address ? `<div class="muted" style="margin-top:7px;line-height:1.6">📍 ${esc(m.address)}</div>` : ''}
      <div class="between" style="margin-top:9px">
        <span class="muted">${m.provider === 'google' ? 'เข้าด้วย Google'
          : m.provider === 'system' ? 'บัญชีระบบ' : 'อีเมล + รหัสผ่าน'}</span>
        <span class="muted">${m.orders > 0 ? `${m.orders} ออเดอร์ · ` : ''}สมัคร ${fmtDT(m.created_at)}</span>
      </div>
    </div>`).join('')
    : emptyState('🔍', q ? 'ไม่พบสมาชิกที่ตรงกับคำค้น' : 'ยังไม่มีสมาชิกในกลุ่มนี้');

  if (counts.incomplete && f !== 'customer' && f !== 'shop') {
    list.insertAdjacentHTML('afterbegin',
      `<div class="notice">มี <b>${counts.incomplete} บัญชี</b> ที่สมัครแล้วแต่ยังไม่ได้กรอกโปรไฟล์ให้ครบ
       ยังสั่งซื้อไม่ได้จนกว่าจะเข้าสู่ระบบแล้วกรอกต่อ</div>`);
  }
}

async function renderSuperShop() {
  shell('ร้านค้า', 'Superadmin', {}, skeletons(2), SUPER_TABS);
  try {
    const info = await api.rpc('shop_owner_info');
    el.screen.innerHTML = `
      <div class="notice">แอพนี้มีร้านเดียวคือ <b>${esc(info.shop_name)}</b> สร้างร้านเพิ่มไม่ได้ —
        หน้านี้ใช้กำหนดว่าใครคือเจ้าของร้าน</div>
      <div class="card">
        <div class="muted">เจ้าของร้านปัจจุบัน</div>
        ${info.is_placeholder
          ? `<div class="row" style="margin-top:7px"><span class="chip y">ยังไม่ได้กำหนด</span></div>
             <div class="muted" style="margin-top:7px;line-height:1.6">ตอนนี้ร้านยังอยู่ใต้เจ้าของชั่วคราวที่ระบบตั้งไว้ ยังไม่มีคนจริงเข้าถึงหลังร้านได้</div>`
          : `<b style="font-size:15px">${esc(info.owner_name || '-')}</b>
             <div class="muted">${esc(info.owner_email || '')}</div>`}
      </div>
      <div class="card">
        <b>กำหนดเจ้าของร้าน</b>
        <p class="muted" style="margin:6px 0 10px;line-height:1.6">
          เจ้าของร้านต้องสมัครสมาชิกในแอพก่อน แล้วค่อยใส่อีเมลที่นี่ —
          บัญชีนั้นจะเปลี่ยนจากลูกค้าเป็นเจ้าของร้านทันที และคนเดิม (ถ้ามี) จะกลับเป็นลูกค้า</p>
        <div class="field"><label class="fl">อีเมลของเจ้าของร้าน</label>
          <input id="ownerEmail" inputmode="email" placeholder="owner@mail.com"></div>
        <button class="btn" data-act="setOwner">ตั้งเป็นเจ้าของร้าน</button>
      </div>`;
  } catch (e) { el.screen.innerHTML = errorState(e.message); }
}

async function doSetOwner(btn) {
  const email = ($('ownerEmail')?.value || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('รูปแบบอีเมลไม่ถูกต้อง');
  confirmSheet({
    title: 'กำหนดเจ้าของร้าน',
    message: `ให้ ${email} เป็นเจ้าของร้านเปี๊ยะอิ่มสุข และเข้าถึงออเดอร์ สินค้า และยอดขายทั้งหมดของร้าน ยืนยันไหมคะ`,
    confirmText: 'ยืนยัน', cancelText: 'ยกเลิก',
    onConfirm: async () => {
      busy(btn, true, 'กำลังตั้งค่า…');
      try {
        const r = await api.rpc('set_shop_owner', { p_email: email });
        toast(`ตั้ง ${r.owner_name || email} เป็นเจ้าของร้านแล้ว`);
        renderSuperShop();
      } catch (e) { toast(e.message); }
      finally { busy(btn, false); }
    },
  });
}

/* ===================== ปรับแต่งหน้าร้าน (เจ้าของร้าน) ===================== */
const COVERS = [
  'linear-gradient(135deg,#F49BBB,#B3A2E6)', 'linear-gradient(135deg,#84C1EE,#7FCFA8)',
  'linear-gradient(135deg,#F3CF6B,#F49BBB)', 'linear-gradient(135deg,#B3A2E6,#84C1EE)',
  'linear-gradient(135deg,#7FCFA8,#F3CF6B)', 'linear-gradient(135deg,#FFB8D0,#FFE6EE)',
];
const THEMES = [['pink','#F49BBB'], ['green','#7FCFA8'], ['blue','#84C1EE'], ['purple','#B3A2E6'], ['yellow','#F3CF6B']];

function openShopEditor() {
  const sh = S.shop; if (!sh) return;
  S.draft = { cover: sh.cover, theme: sh.theme, logo_url: sh.logo_url || null };
  openSheet('ปรับแต่งหน้าร้าน', `
    <div class="field"><label class="fl">โลโก้ร้าน</label>
      <div class="row">
        <div id="logoPrev" class="av" style="width:64px;height:64px;border-radius:18px;background:var(--pink-s)">
          ${sh.logo_url ? `<img src="${esc(sh.logo_url)}" style="width:100%;height:100%;object-fit:cover">` : '🏪'}</div>
        <div class="grow"><div class="muted">ไฟล์ .jpg หรือ .png ย่อให้อัตโนมัติ</div>
          <input type="file" accept="image/*" id="logoFile" style="margin-top:7px;padding:7px;font-size:12px"></div>
      </div></div>
    <div class="field"><label class="fl">ชื่อร้าน *</label><input id="shName" value="${esc(sh.name)}"></div>
    <div class="field"><label class="fl">คำโปรย</label><textarea id="shTag">${esc(sh.tagline || '')}</textarea></div>
    <div class="field"><label class="fl">เบอร์โทรศัพท์</label><input id="shPhone" value="${esc(sh.phone || '')}"></div>
    <div class="field"><label class="fl">ที่อยู่ร้าน</label><textarea id="shAddr">${esc(sh.address || '')}</textarea></div>
    <div class="field"><label class="fl">เวลาเปิด-ปิด</label><input id="shOpen" value="${esc(sh.open_hours || '')}"></div>
    <div class="field"><label class="fl">ภาพหน้าปก</label>
      <div id="coverPrev" style="height:56px;border-radius:13px;background:${esc(sh.cover)}"></div>
      <div class="swatches" style="margin-top:9px">${COVERS.map(c => `
        <button class="swatch${sh.cover === c ? ' on' : ''}" data-cover="${esc(c)}" style="background:${esc(c)};width:52px"></button>`).join('')}</div></div>
    <div class="field"><label class="fl">สีธีมร้าน</label>
      <div class="swatches">${THEMES.map(t => `
        <button class="swatch${sh.theme === t[0] ? ' on' : ''}" data-theme="${t[0]}" style="background:${t[1]}"></button>`).join('')}</div></div>
    <div class="row">
      <button class="btn ghost" data-act="closeSheet">ยกเลิก</button>
      <button class="btn" data-act="saveShop">บันทึก</button>
    </div>`);

  // อัปโหลดโลโก้: ย่อเป็น 256px ก่อน จะได้ไม่แบกไฟล์ใหญ่ไว้ในฐานข้อมูล
  $('logoFile')?.addEventListener('change', async ev => {
    const f = ev.target.files?.[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('กรุณาเลือกไฟล์รูปภาพ');
    if (f.size > 5 * 1024 * 1024) return toast('ไฟล์ใหญ่เกิน 5 MB');
    try {
      const url = await shrinkImage(f, 256);
      S.draft.logo_url = url;
      $('logoPrev').innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover">`;
    } catch { toast('อ่านไฟล์รูปไม่สำเร็จ'); }
  });
}

function shrinkImage(file, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      const side = Math.min(img.width, img.height);           // ครอบตรงกลางเป็นสี่เหลี่ยมจัตุรัส
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

async function saveShop(btn) {
  const name = ($('shName')?.value || '').trim();
  if (!name) return toast('กรุณากรอกชื่อร้าน');
  busy(btn, true, 'กำลังบันทึก…');
  try {
    const patch = {
      name, tagline: ($('shTag')?.value || '').trim(),
      phone: ($('shPhone')?.value || '').trim(), address: ($('shAddr')?.value || '').trim(),
      open_hours: ($('shOpen')?.value || '').trim(),
      cover: S.draft.cover, theme: S.draft.theme, logo_url: S.draft.logo_url,
    };
    const [sh] = await api.update('shops', { id: `eq.${S.shop.id}` }, patch);
    S.shop = sh || { ...S.shop, ...patch };
    closeSheet(); toast('บันทึกหน้าร้านแล้ว'); render();
  } catch (e) { toast(e.message); }
  finally { busy(btn, false); }
}

/* ===================== แก้ไขโปรไฟล์ตัวเอง (ทุกบทบาท) ===================== */
function openProfileEditor() {
  const p = S.profile; if (!p) return;
  S.draft = { photo_url: p.photo_url || null };
  const isShopSide = p.role === 'shop' || p.role === 'super';
  openSheet('แก้ไขโปรไฟล์', `
    <div class="field"><label class="fl">รูปโปรไฟล์</label>
      <div class="row">
        <div id="avPrev" class="av" style="width:64px;height:64px;background:var(--pink-s)">
          ${p.photo_url ? `<img src="${esc(p.photo_url)}" style="width:100%;height:100%;object-fit:cover">` : roleIcon(p.role)}</div>
        <div class="grow"><div class="muted">ไฟล์ .jpg หรือ .png ย่อให้อัตโนมัติ</div>
          <input type="file" accept="image/*" id="avFile" style="margin-top:7px;padding:7px;font-size:12px">
          ${p.photo_url ? `<button class="btn sm ghost" style="margin-top:7px" data-act="dropPhoto">ลบรูปออก</button>` : ''}
        </div></div></div>
    <div class="field"><label class="fl">ชื่อ-นามสกุล *</label><input id="pfName" value="${esc(p.full_name || '')}"></div>
    <div class="field"><label class="fl">เบอร์โทรศัพท์ *</label>
      <input id="pfPhone" inputmode="tel" value="${esc(p.phone || '')}" placeholder="08x-xxx-xxxx"></div>
    <div class="field"><label class="fl">ที่อยู่${isShopSide ? '' : 'สำหรับจัดส่ง'}</label>
      <textarea id="pfAddr" placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์">${esc(p.address || '')}</textarea></div>
    <div class="field"><label class="fl">อีเมล</label>
      <input value="${esc(p.email || '')}" disabled style="background:#F8F2F5;color:var(--muted)">
      <div class="muted" style="margin-top:5px">อีเมลเป็นตัวระบุบัญชี เปลี่ยนที่นี่ไม่ได้</div></div>
    <div class="row">
      <button class="btn ghost" data-act="closeSheet">ยกเลิก</button>
      <button class="btn" data-act="saveProfile">บันทึก</button>
    </div>`);

  document.getElementById('avFile')?.addEventListener('change', async ev => {
    const f = ev.target.files?.[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('กรุณาเลือกไฟล์รูปภาพ');
    if (f.size > 5 * 1024 * 1024) return toast('ไฟล์ใหญ่เกิน 5 MB');
    try {
      const url = await shrinkImage(f, 256);
      S.draft.photo_url = url;
      document.getElementById('avPrev').innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover">`;
    } catch { toast('อ่านไฟล์รูปไม่สำเร็จ'); }
  });
}

const roleIcon = r => r === 'shop' ? '🏪' : r === 'super' ? '🛡️' : '🙂';

// บอกเฉพาะสิ่งที่ขาดจริง ไม่ไล่ให้กรอกของที่กรอกแล้ว
const missingProfile = p => [
  !p.photo_url && 'รูปโปรไฟล์',
  !p.phone     && 'เบอร์โทร',
  !p.address   && 'ที่อยู่',
].filter(Boolean);

async function saveProfile(btn) {
  const name  = (document.getElementById('pfName')?.value || '').trim();
  const phone = (document.getElementById('pfPhone')?.value || '').trim();
  const addr  = (document.getElementById('pfAddr')?.value || '').trim();
  if (!name) return toast('กรุณากรอกชื่อ-นามสกุล');
  if (!/^[0-9+\-\s]{9,15}$/.test(phone)) return toast('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง');
  busy(btn, true, 'กำลังบันทึก…');
  try {
    const patch = { full_name: name, phone, address: addr, photo_url: S.draft.photo_url };
    const [row] = await api.update('profiles', { id: `eq.${S.profile.id}` }, patch);
    S.profile = row || { ...S.profile, ...patch };
    closeSheet(); toast('บันทึกโปรไฟล์แล้ว'); render();
  } catch (e) { toast(e.message); }
  finally { busy(btn, false); }
}

function dropPhoto() {
  S.draft.photo_url = null;
  const prev = document.getElementById('avPrev');
  if (prev) prev.innerHTML = roleIcon(S.profile.role);
  document.querySelector('[data-act="dropPhoto"]')?.remove();
  toast('จะลบรูปเมื่อกดบันทึก');
}

/* ===================== เพิ่มเติม ===================== */
async function renderMore(tabs) {
  const p = S.profile;
  const roleTh = { customer: 'ลูกค้า', shop: 'ร้านค้า', super: 'เจ้าของแอพ' }[p.role];

  shell('เพิ่มเติม', '', {}, `
    <div class="card"><div class="row">
      <div class="av" style="background:var(--pink-s)">${p.photo_url
        ? `<img src="${esc(p.photo_url)}" style="width:100%;height:100%;object-fit:cover">` : roleIcon(p.role)}</div>
      <div class="grow"><b>${esc(p.full_name)}</b>
        <div class="muted">${esc(p.email)}</div>
        <div class="muted">${esc(p.phone || 'ยังไม่ได้ใส่เบอร์โทร')}</div></div>
      <span class="chip">${roleTh}</span></div>
      <div class="muted" style="line-height:1.7;margin-top:8px">📍 ${esc(p.address || 'ยังไม่ได้ใส่ที่อยู่')}</div>
      <button class="btn ghost sm" style="width:100%;margin-top:11px" data-act="editProfile">แก้ไขโปรไฟล์ของฉัน</button>
    </div>
    ${missingProfile(p).length
      ? `<div class="notice">โปรไฟล์ยังไม่ครบ — ยังขาด<b>${missingProfile(p).join(' · ')}</b>
         แตะปุ่มด้านบนเพื่อเติมให้ครบ</div>` : ''}
    <div id="extraSlot"></div>
    <div class="notice">กำลังต่อหน้าจอเข้ากับฐานข้อมูลทีละส่วน ตอนนี้ใช้ได้แล้ว: เข้าสู่ระบบ สมัครสมาชิก โปรไฟล์ รายการสินค้า และยอดรวม</div>
    <button class="btn ghost" data-act="logoutAsk">ออกจากระบบ</button>
    <div class="muted" style="text-align:center;margin-top:12px;font-family:ui-monospace,monospace;font-size:11px">${esc(CONFIG.VERSION)}</div>`,
    tabs);

  if (!S.shop || (p.role !== 'shop' && p.role !== 'super')) return;
  const slot = document.getElementById('extraSlot');
  if (!slot) return;
  const shopIncomplete = !S.shop.logo_url || !S.shop.phone || !S.shop.address;
  slot.innerHTML = `${p.role === 'super' ? `<div class="card" style="border-left:4px solid var(--blue)">
      <b>👁️ ดูในมุมมองร้านค้า</b>
      <div class="muted" style="margin-top:4px;line-height:1.6">เห็นออเดอร์ ยอดขาย และสินค้าแบบเดียวกับเจ้าของร้าน (อ่านอย่างเดียว)</div>
      <button class="btn blue sm" style="width:100%;margin-top:10px" data-act="enterShopView">เปิดมุมมองร้านค้า</button>
    </div>` : ''}
    <div class="card">
    <div class="between"><b>🏪 ${p.role === 'super' ? 'หน้าร้านในแอพ' : 'หน้าร้านของคุณ'}</b>
      <button class="btn sm ghost" data-act="editShop">ปรับแต่ง</button></div>
    ${shopIncomplete ? `<div class="notice" style="margin:9px 0 0">ข้อมูลร้านยังไม่ครบ — ยังขาด${
      [!S.shop.logo_url && 'โลโก้', !S.shop.phone && 'เบอร์โทร', !S.shop.address && 'ที่อยู่']
        .filter(Boolean).join(' · ')}</div>` : ''}
    <div class="muted" style="margin-top:6px;line-height:1.7">
      ${esc(S.shop.name)}<br>${esc(S.shop.tagline || '')}</div>
    <div style="height:46px;border-radius:12px;margin-top:10px;background:${esc(S.shop.cover)}"></div>
  </div>`;
}

/* ===================== events ===================== */
function wireDelegates() {
  document.body.addEventListener('click', async ev => {
    const tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn) { S.tab = tabBtn.dataset.tab; return render(); }

    const of_ = ev.target.closest('[data-ordfilter]');
    if (of_) { S.ordFilter = of_.dataset.ordfilter; return paintShopOrders(); }

    const mf = ev.target.closest('[data-memfilter]');
    if (mf) { S.memFilter = mf.dataset.memfilter; return paintMembers(); }

    const cov = ev.target.closest('[data-cover]');
    if (cov) {
      S.draft.cover = cov.dataset.cover;
      document.getElementById('coverPrev').style.background = S.draft.cover;
      cov.parentNode.querySelectorAll('.swatch').forEach(x => x.classList.remove('on'));
      cov.classList.add('on');
      return;
    }
    const th = ev.target.closest('[data-theme]');
    if (th) {
      S.draft.theme = th.dataset.theme;
      th.parentNode.querySelectorAll('.swatch').forEach(x => x.classList.remove('on'));
      th.classList.add('on');
      return;
    }
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'togglePw')   return togglePassword(b);
    if (act === 'enterShopView') return setViewAs('shop');
    if (act === 'exitShopView')  return setViewAs('super');
    if (act === 'editShop')    return openShopEditor();
    if (act === 'editProfile') return openProfileEditor();
    if (act === 'saveProfile') return saveProfile(b);
    if (act === 'dropPhoto')   return dropPhoto();
    if (act === 'saveShop')   return saveShop(b);
    if (act === 'closeSheet') return closeSheet();
    if (act === 'setOwner')   return doSetOwner(b);
    if (act === 'login')      return doLogin(b);
    if (act === 'google')     return doGoogle(b);
    if (act === 'register')   return doRegister(b);
    if (act === 'completeProfile') return doCompleteProfile(b);
    if (act === 'toRegister') { S.authTab = 'register'; S.err = ''; return renderAuth(); }
    if (act === 'toLogin')    { S.authTab = 'login';    S.err = ''; return renderAuth(); }
    if (act === 'forgot')     return toast('ยังไม่เปิดใช้ — รอบถัดไปจะส่งลิงก์ตั้งรหัสใหม่ทางอีเมล');
    if (act === 'retry')      return render();
    if (act === 'logout')     return doLogout();
    if (act === 'logoutAsk')  return confirmSheet({
      title: 'ออกจากระบบ', message: 'ต้องการออกจากระบบใช่ไหมคะ',
      confirmText: 'ออกจากระบบ', cancelText: 'ยกเลิก', onConfirm: doLogout });
  });
}
async function doLogout() {
  await auth.signOut();
  Object.assign(S, { user: null, profile: null, shop: null, tab: 'home', authTab: 'login', reg: {}, err: '' });
  render();
}

boot();

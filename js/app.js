import { CONFIG, MOCK } from './config.js';
import { LOGO } from './logo.js';
import * as auth from './auth.js';
import { api } from './api.js';
import { MOCK_USER } from './mock.js';
import { esc, THB, toast, confirmSheet, busy, scenery, topBar, bottomNav,
         emptyState, errorState, skeletons, GOOGLE_G } from './ui.js';

const S = {
  user: null,       // บัญชีจาก Neon Auth
  profile: null,    // แถวใน profiles
  shop: null,       // ร้านของผู้ใช้ (ถ้าเป็นร้านค้า)
  tab: 'home',
  authTab: 'login',
  regRole: 'customer',
  reg: {},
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
    const guest = new URLSearchParams(location.search).has('guest');
    if (MOCK && !guest) { S.user = MOCK_USER; S.profile = (await api.select('profiles'))[0]; }
    else if (MOCK) { /* ?mock=1&guest : ดูหน้า login */ }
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
  if (S.profile?.role === 'shop') {
    const shops = await api.select('shops', { owner_id: `eq.${uid}`, select: '*', limit: 1 });
    S.shop = shops?.[0] || null;
  }
}

/* ===================== router ===================== */
function render() {
  if (!S.user) return renderAuth();
  if (!S.profile) return renderCompleteProfile();
  el.screen.className = '';
  const r = S.profile.role;
  if (r === 'customer') return renderCustomer();
  if (r === 'shop') return renderShop();
  return renderSuper();
}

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
      <input id="lgEmail" inputmode="email" autocomplete="username" placeholder="you@mail.com"></div>
    <div class="field"><label class="fl">รหัสผ่าน</label>
      <input id="lgPass" type="password" autocomplete="current-password" placeholder="••••••••"></div>
    <button class="btn" data-act="login">เข้าสู่ระบบ</button>
    <div class="authrow"><button data-act="forgot">ลืมรหัสผ่าน?</button>
      <button data-act="toRegister">สมัครสมาชิก</button></div>`);
}

function renderRegister(errHtml) {
  const isShop = S.regRole === 'shop';
  const v = k => esc(S.reg[k] || '');
  const roles = [['customer','🛍️','ลูกค้า','สั่งซื้อสินค้า'], ['shop','🏪','ร้านค้า','เปิดร้านขายของ']];
  authShell(`
    <h2 class="authh">สมัครสมาชิก</h2>${errHtml}
    <label class="fl">สมัครในฐานะ</label>
    <div class="rolepick">${roles.map(r => `
      <button class="${S.regRole === r[0] ? 'on' : ''}" data-role="${r[0]}">
        <span class="ic">${r[1]}</span>${r[2]}<small>${r[3]}</small></button>`).join('')}</div>
    ${isShop ? `
      <div class="field"><label class="fl">ชื่อร้าน *</label><input id="rgShop" value="${v('rgShop')}" placeholder="เช่น เปี๊ยะอิ่มสุข สาขา 2"></div>
      <div class="field"><label class="fl">ชื่อเจ้าของร้าน / ผู้ติดต่อ *</label><input id="rgName" value="${v('rgName')}" placeholder="ชื่อ-นามสกุล"></div>
      <div class="field"><label class="fl">เวลาเปิด-ปิดร้าน</label><input id="rgOpen" value="${v('rgOpen')}" placeholder="เช่น 08:00 - 18:00 ทุกวัน"></div>`
    : `<div class="field"><label class="fl">ชื่อ-นามสกุล *</label><input id="rgName" value="${v('rgName')}" placeholder="เช่น สมหญิง ใจดี"></div>`}
    <div class="field"><label class="fl">เบอร์โทรศัพท์${isShop ? 'ร้าน' : ''} *</label>
      <input id="rgPhone" inputmode="tel" value="${v('rgPhone')}" placeholder="08x-xxx-xxxx"></div>
    <div class="field"><label class="fl">อีเมล *</label>
      <input id="rgEmail" inputmode="email" value="${v('rgEmail')}" placeholder="you@mail.com"></div>
    <div class="field"><label class="fl">ที่อยู่${isShop ? 'ร้าน' : 'สำหรับจัดส่ง'} *</label>
      <textarea id="rgAddr" placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์">${v('rgAddr')}</textarea></div>
    <div class="field"><label class="fl">รหัสผ่าน *</label><input id="rgPass" type="password" placeholder="อย่างน้อย 8 ตัวอักษร"></div>
    <div class="field"><label class="fl">ยืนยันรหัสผ่าน *</label><input id="rgPass2" type="password" placeholder="พิมพ์รหัสผ่านอีกครั้ง"></div>
    <button class="btn green" data-act="register">ลงทะเบียน</button>
    <div class="orline">หรือ</div>
    ${googleBtn('สมัครด้วย Google')}
    <div class="adminhint">🛡️ สิทธิ์เจ้าของแอพ (Superadmin) สงวนไว้สำหรับบัญชี <b>${esc(CONFIG.SUPER_EMAIL)}</b> เท่านั้น ไม่เปิดให้สมัครใหม่</div>
    <div class="authback"><button data-act="toLogin">‹ กลับไปหน้าเข้าสู่ระบบ</button></div>`);
}

function captureReg() {
  ['rgShop','rgName','rgOpen','rgPhone','rgEmail','rgAddr'].forEach(id => {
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
  const isShop = S.regRole === 'shop';
  const name = g('rgName'), phone = g('rgPhone'), email = g('rgEmail'), addr = g('rgAddr');
  const pass = $('rgPass')?.value || '', pass2 = $('rgPass2')?.value || '';
  if (isShop && !g('rgShop')) return toast('กรุณากรอกชื่อร้าน');
  if (!name)  return toast(isShop ? 'กรุณากรอกชื่อเจ้าของร้าน' : 'กรุณากรอกชื่อ-นามสกุล');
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
    await createProfile({ role: S.regRole, full_name: name, email, phone, address: addr,
                          shopName: g('rgShop'), openHours: g('rgOpen') });
    S.err = ''; S.reg = {};
    toast(isShop ? 'เปิดร้านสำเร็จ ยินดีต้อนรับค่ะ 🏪' : 'ลงทะเบียนสำเร็จ ยินดีต้อนรับค่ะ 💗');
    render();
  } catch (e) { S.err = e.message; renderRegister(`<div class="err">${esc(e.message)}</div>`); }
  finally { busy(btn, false); }
}

function roleFor(email, picked) {
  // สิทธิ์เจ้าของแอพผูกกับอีเมลเดียว ไม่มีให้เลือกในหน้าจอ และฐานข้อมูลบังคับซ้ำอีกชั้น
  return (email || '').trim().toLowerCase() === CONFIG.SUPER_EMAIL ? 'super' : picked;
}

async function createProfile({ role, full_name, email, phone, address, shopName, openHours }) {
  const uid = await auth.currentUserId();
  role = roleFor(email, role);
  const [p] = await api.insert('profiles', { id: uid, role, full_name, email, phone, address });
  S.profile = p;
  if (role === 'shop' && shopName) {
    const slug = 'shop-' + uid.slice(0, 8).toLowerCase().replace(/[^a-z0-9]/g, '0');
    const [sh] = await api.insert('shops', { owner_id: uid, name: shopName, slug,
      tagline: 'ยินดีต้อนรับสู่ร้านของเรา', theme: 'green',
      cover: 'linear-gradient(135deg,#7FCFA8,#84C1EE)', phone, address,
      open_hours: openHours || '09:00 - 18:00' });
    S.shop = sh;
  }
}

/* ---- ผู้ใช้ที่เข้าด้วย Google ครั้งแรกยังไม่มีโปรไฟล์ ต้องกรอกเพิ่ม ---- */
function renderCompleteProfile() {
  const roles = [['customer','🛍️','ลูกค้า','สั่งซื้อสินค้า'], ['shop','🏪','ร้านค้า','เปิดร้านขายของ']];
  const isSuper = (S.user?.email || '').toLowerCase() === CONFIG.SUPER_EMAIL;
  const isShop = !isSuper && S.regRole === 'shop';
  authShell(`
    <h2 class="authh">อีกนิดเดียว</h2>
    <p class="muted" style="margin-top:-8px">เข้าสู่ระบบด้วย <b>${esc(S.user?.email || '')}</b> แล้ว กรอกข้อมูลเพิ่มเพื่อเริ่มใช้งาน</p>
    ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
    ${isSuper ? `<div class="adminhint" style="margin:0 0 14px">🛡️ บัญชีนี้คือ <b>เจ้าของแอพ</b> ระบบตั้งสิทธิ์ให้อัตโนมัติ</div>` : `
    <label class="fl">ใช้งานในฐานะ</label>
    <div class="rolepick">${roles.map(r => `
      <button class="${S.regRole === r[0] ? 'on' : ''}" data-role="${r[0]}">
        <span class="ic">${r[1]}</span>${r[2]}<small>${r[3]}</small></button>`).join('')}</div>`}
    ${isShop ? `<div class="field"><label class="fl">ชื่อร้าน *</label><input id="rgShop" value="${esc(S.reg.rgShop || '')}"></div>` : ''}
    <div class="field"><label class="fl">ชื่อ-นามสกุล *</label>
      <input id="rgName" value="${esc(S.reg.rgName || S.user?.name || '')}"></div>
    <div class="field"><label class="fl">เบอร์โทรศัพท์ *</label>
      <input id="rgPhone" inputmode="tel" value="${esc(S.reg.rgPhone || '')}" placeholder="08x-xxx-xxxx"></div>
    <div class="field"><label class="fl">ที่อยู่${isShop ? 'ร้าน' : 'สำหรับจัดส่ง'} *</label>
      <textarea id="rgAddr">${esc(S.reg.rgAddr || '')}</textarea></div>
    <button class="btn" data-act="completeProfile">เริ่มใช้งาน</button>
    <div class="authback"><button data-act="logout">ออกจากระบบ</button></div>`);
}

async function doCompleteProfile(btn) {
  captureReg();
  const g = k => (S.reg[k] || '').trim();
  const isSuper = (S.user?.email || '').toLowerCase() === CONFIG.SUPER_EMAIL;
  const isShop = !isSuper && S.regRole === 'shop';
  if (isShop && !g('rgShop')) return toast('กรุณากรอกชื่อร้าน');
  if (!g('rgName')) return toast('กรุณากรอกชื่อ-นามสกุล');
  if (!/^[0-9+\-\s]{9,15}$/.test(g('rgPhone'))) return toast('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง');
  if (!g('rgAddr')) return toast('กรุณากรอกที่อยู่');
  busy(btn, true, 'กำลังบันทึก…');
  try {
    await createProfile({ role: isShop ? 'shop' : 'customer', full_name: g('rgName'), email: S.user.email,
      phone: g('rgPhone'), address: g('rgAddr'), shopName: g('rgShop'), openHours: '' });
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
      el.screen.innerHTML = ps.length ? ps.map(p => `
        <div class="card"><div class="plist">
          <div class="img" style="background:var(--pink-s)">${p.icon}</div>
          <div class="grow"><div style="font-weight:600;font-size:13.5px;line-height:1.4">${esc(p.name)}</div>
            <div class="muted">${esc(p.category)} · คงเหลือ ${p.stock} ${esc(p.unit)}</div></div></div>
          <div class="between" style="margin-top:9px">
            <div class="row" style="gap:12px;font-size:12.5px">
              <span>ขาย <b>${THB(p.price)}</b></span>
              <span class="muted">ทุน ${THB(p.cost)}</span>
              <span class="chip g">กำไร ${THB(p.price - p.cost)}</span>
            </div></div></div>`).join('') : emptyState('📦', 'ยังไม่มีสินค้า');
    } catch (e) { el.screen.innerHTML = errorState(e.message); }
    return;
  }

  if (S.tab !== 'home') return shell(SHOP_TABS.find(t => t.k === S.tab).t, S.shop.name, {},
    emptyState('🚧', 'หน้านี้กำลังต่อเข้ากับฐานข้อมูล จะเปิดใช้ในรอบถัดไป'), SHOP_TABS);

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
    el.screen.innerHTML = `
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

/* ===================== เจ้าของแอพ ===================== */
const SUPER_TABS = [
  { k: 'home',  i: '📈', t: 'ภาพรวม' },
  { k: 'ban',   i: '📢', t: 'แบนเนอร์' },
  { k: 'shops', i: '🏪', t: 'ร้านค้า' },
  { k: 'more',  i: '⋯',  t: 'เพิ่มเติม' },
];

async function renderSuper() {
  if (S.tab === 'more') return renderMore(SUPER_TABS);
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

/* ===================== เพิ่มเติม ===================== */
async function renderMore(tabs) {
  const p = S.profile;
  const roleTh = { customer: 'ลูกค้า', shop: 'ร้านค้า', super: 'เจ้าของแอพ' }[p.role];

  shell('เพิ่มเติม', '', {}, `
    <div class="card"><div class="row">
      <div class="av" style="background:var(--pink-s)">${p.role === 'shop' ? '🏪' : p.role === 'super' ? '🛡️' : '🙂'}</div>
      <div class="grow"><b>${esc(p.full_name)}</b>
        <div class="muted">${esc(p.email)}</div>
        <div class="muted">${esc(p.phone)}</div></div>
      <span class="chip">${roleTh}</span></div>
      ${p.address ? `<div class="sep"></div><div class="muted" style="line-height:1.7">📍 ${esc(p.address)}</div>` : ''}
    </div>
    <div id="claimSlot"></div>
    <div class="notice">กำลังต่อหน้าจอเข้ากับฐานข้อมูลทีละส่วน ตอนนี้ใช้ได้แล้ว: เข้าสู่ระบบ สมัครสมาชิก โปรไฟล์ รายการสินค้า และยอดรวม</div>
    <button class="btn ghost" data-act="logoutAsk">ออกจากระบบ</button>
    <div class="muted" style="text-align:center;margin-top:12px;font-family:ui-monospace,monospace;font-size:11px">${esc(CONFIG.VERSION)}</div>`,
    tabs);

  if (p.role !== 'shop') return;
  try {
    const rows = await api.select('shops', { slug: 'eq.piah-imsuk', select: 'id,name,slug,owner_id', limit: 1 });
    const c = rows?.[0];
    if (!c?.owner_id?.startsWith('seed_')) return;
    const slot = document.getElementById('claimSlot');
    if (!slot) return;
    slot.innerHTML = `<div class="card" style="border-left:4px solid var(--green)">
      <b>🏪 รับโอนร้าน ${esc(c.name)}</b>
      <div class="muted" style="margin-top:4px;line-height:1.6">ร้านนี้ถูกตั้งไว้ล่วงหน้าพร้อมสินค้า 6 รายการ โปรโมชัน และแคมเปญ ยังรอเจ้าของตัวจริงมารับ</div>
      <button class="btn green sm" style="width:100%;margin-top:10px" data-act="claimAsk">รับโอนร้านนี้มาเป็นของฉัน</button></div>`;
  } catch { /* ไม่สำคัญพอจะทำให้หน้าพัง */ }
}

/* ===================== events ===================== */
function wireDelegates() {
  document.body.addEventListener('click', async ev => {
    const tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn) { S.tab = tabBtn.dataset.tab; return render(); }

    const roleBtn = ev.target.closest('[data-role]');
    if (roleBtn) { captureReg(); S.regRole = roleBtn.dataset.role; return render2(); }

    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'login')      return doLogin(b);
    if (act === 'google')     return doGoogle(b);
    if (act === 'register')   return doRegister(b);
    if (act === 'completeProfile') return doCompleteProfile(b);
    if (act === 'toRegister') { S.authTab = 'register'; S.err = ''; return renderAuth(); }
    if (act === 'toLogin')    { S.authTab = 'login';    S.err = ''; return renderAuth(); }
    if (act === 'forgot')     return toast('ยังไม่เปิดใช้ — รอบถัดไปจะส่งลิงก์ตั้งรหัสใหม่ทางอีเมล');
    if (act === 'retry')      return render();
    if (act === 'logout')     return doLogout();
    if (act === 'claimAsk')   return confirmSheet({
      title: 'รับโอนร้านเปี๊ยะอิ่มสุข',
      message: 'ร้านนี้พร้อมสินค้าและโปรโมชันจะย้ายมาอยู่ใต้บัญชีของคุณ ทำครั้งเดียวและย้อนกลับเองไม่ได้ ยืนยันไหมคะ',
      confirmText: 'รับโอนร้าน', cancelText: 'ยกเลิก', tone: 'green', onConfirm: doClaim });
    if (act === 'logoutAsk')  return confirmSheet({
      title: 'ออกจากระบบ', message: 'ต้องการออกจากระบบใช่ไหมคะ',
      confirmText: 'ออกจากระบบ', cancelText: 'ยกเลิก', onConfirm: doLogout });
  });
}
// เลือกบทบาทตอนสมัคร / ตอนกรอกโปรไฟล์เพิ่ม ใช้ตัวเรนเดอร์คนละตัว
function render2() { S.user && !S.profile ? renderCompleteProfile() : renderAuth(); }

async function doClaim() {
  try {
    await api.rpc('claim_shop', { p_slug: 'piah-imsuk' });
    await loadProfile();
    S.tab = 'home';
    toast('รับโอนร้านเรียบร้อยแล้วค่ะ 🏪');
    render();
  } catch (e) { toast(e.message); }
}

async function doLogout() {
  await auth.signOut();
  Object.assign(S, { user: null, profile: null, shop: null, tab: 'home', authTab: 'login', reg: {}, err: '' });
  render();
}

boot();

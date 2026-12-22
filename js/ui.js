// ชิ้นส่วนหน้าจอที่ใช้ร่วมกัน — ยกรูปแบบมาจาก prototype Rev.1.01.01
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const THB = n => '฿' + Math.round(Number(n) || 0).toLocaleString('th-TH');

const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
export const fmtD = s => { if (!s) return '-'; const d = new Date(s + 'T00:00:00');
  return `${d.getDate()} ${TH_M[d.getMonth()]} ${String(d.getFullYear() + 543).slice(-2)}`; };
export const fmtDT = t => { if (!t) return '-'; const d = new Date(t);
  return `${d.getDate()} ${TH_M[d.getMonth()]} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; };

export function toast(text) {
  const slot = document.getElementById('toastSlot');
  slot.innerHTML = `<div class="toast">${esc(text)}</div>`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { slot.innerHTML = ''; }, 2600);
}

export function closeSheet() { document.getElementById('modalSlot').innerHTML = ''; }

export function openSheet(title, html) {
  const slot = document.getElementById('modalSlot');
  slot.innerHTML = `<div class="mask"><div class="sheet"><div class="grab"></div>
    <h3>${esc(title)}</h3>${html}</div></div>`;
  slot.querySelector('.mask').onclick = e => { if (e.target.classList.contains('mask')) closeSheet(); };
}
// ทุกแผ่นยืนยันต้องมีปุ่มยกเลิกคู่เสมอ เผื่อกดพลาดหรือเปลี่ยนใจ
export function confirmSheet({ title, message, confirmText = 'ยืนยัน', cancelText = 'ยกเลิก', tone = '', onConfirm }) {
  const slot = document.getElementById('modalSlot');
  slot.innerHTML = `<div class="mask"><div class="sheet"><div class="grab"></div>
    <h3>${esc(title)}</h3>
    <p class="muted" style="margin-top:0">${esc(message)}</p>
    <div class="row">
      <button class="btn ghost" id="cfCancel">${esc(cancelText)}</button>
      <button class="btn ${tone}" id="cfOk">${esc(confirmText)}</button>
    </div></div></div>`;
  slot.querySelector('.mask').onclick = e => { if (e.target.classList.contains('mask')) closeSheet(); };
  slot.querySelector('#cfCancel').onclick = closeSheet;
  slot.querySelector('#cfOk').onclick = () => { closeSheet(); onConfirm?.(); };
}

export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.html = btn.innerHTML; btn.innerHTML = `<span class="spin"></span>${esc(label || 'กำลังทำงาน…')}`; btn.disabled = true; }
  else { if (btn.dataset.html) btn.innerHTML = btn.dataset.html; btn.disabled = false; }
}

export const GOOGLE_G = `<svg viewBox="0 0 48 48" aria-hidden="true">
<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.6 9.5 24 9.5z"/>
<path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9.1h12.4c-.5 2.9-2.1 5.3-4.6 7l7.6 5.9c4.4-4.1 6.7-10.1 6.7-17.4z"/>
<path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.3 0 20 0 24s.9 7.7 2.6 10.8l7.8-6.1z"/>
<path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.4-5.6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.8 2.3-6.4 0-11.7-3.7-13.6-9.1l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/>
</svg>`;

// ฉากหลังหน้า login: ท้องฟ้าตรึงบน + เนินเขาตรึงล่าง แยกกันเพื่อไม่ให้ยืดผิดสัดส่วนในหน้าสมัครที่ยาวกว่า
export function scenery() {
  const spark = (x, y, sc, c, o) =>
    `<path transform="translate(${x},${y}) scale(${sc})" fill="${c}" opacity="${o}" d="M0,-8 Q1.2,-1.2 8,0 Q1.2,1.2 0,8 Q-1.2,1.2 -8,0 Q-1.2,-1.2 0,-8Z"/>`;
  return `<svg class="sky" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <defs><radialGradient id="sunGlow"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".95"/>
    <stop offset="100%" stop-color="#FFE9A8" stop-opacity="0"/></radialGradient></defs>
    <circle cx="322" cy="74" r="74" fill="url(#sunGlow)"/>
    <circle cx="322" cy="74" r="27" fill="#F7D774" opacity=".7"/>
    <g fill="#fff" opacity=".8">
      <ellipse cx="72" cy="118" rx="42" ry="16"/><ellipse cx="102" cy="109" rx="26" ry="19"/>
      <ellipse cx="300" cy="196" rx="33" ry="13"/><ellipse cx="322" cy="189" rx="21" ry="15"/>
    </g>
    ${spark(52,186,1.05,'#F49BBB',.5)}${spark(252,132,.7,'#fff',.9)}${spark(356,222,.85,'#F3CF6B',.55)}
  </svg>
  <svg class="hills" viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CEBFEE"/><stop offset="100%" stop-color="#D5DFF6"/></linearGradient>
      <linearGradient id="mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#AED8F4"/><stop offset="100%" stop-color="#CDE9F8"/></linearGradient>
      <linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A6DEBD"/><stop offset="100%" stop-color="#C6EBD6"/></linearGradient>
    </defs>
    <path fill="url(#far)" opacity=".9" d="M0,118 L58,44 L112,118 L176,28 L250,118 L312,62 L390,120 L390,230 L0,230Z"/>
    <path fill="#fff" opacity=".5" d="M176,28 L204,62 L148,62Z"/>
    <path fill="url(#mid)" d="M0,150 Q92,96 186,146 Q272,192 390,132 L390,230 L0,230Z"/>
    <path fill="url(#near)" d="M0,190 Q106,138 216,184 Q312,222 390,174 L390,230 L0,230Z"/>
  </svg>`;
}

export function topBar(title, sub, opts = {}) {
  const left = opts.back ? `<button class="iconbtn" data-act="back">‹</button>`
    : opts.logo ? `<img src="${opts.logo}" alt="" style="width:36px;height:36px;border-radius:11px;object-fit:cover;flex:none">` : '';
  return `<div class="top">${left}<h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</h1>${opts.right || ''}</div>`;
}

export function bottomNav(items, active) {
  return `<div class="nav">${items.map(it => `
    <button class="${it.k === active ? 'on' : ''}" data-tab="${it.k}">
      <span class="ic">${it.i}</span>${esc(it.t)}
      ${it.b ? `<span class="badge">${it.b}</span>` : ''}
    </button>`).join('')}</div>`;
}

export const emptyState = (icon, text) =>
  `<div class="empty"><span class="ic">${icon}</span>${esc(text)}</div>`;
export const errorState = (text, retry = true) =>
  `<div class="err">${esc(text)}</div>${retry ? `<button class="btn ghost" data-act="retry">ลองใหม่อีกครั้ง</button>` : ''}`;
export const skeletons = n =>
  Array.from({ length: n }, () => `<div class="skel card"></div>`).join('');

/* ---------- ช่องรหัสผ่านพร้อมปุ่มดูรหัส ---------- */
export const EYE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.6 10-6.6S22 12 22 12s-3.6 6.6-10 6.6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.9"/></svg>`;
export const EYE_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 3.5l17 17"/><path d="M10.6 6.1A9.9 9.9 0 0 1 12 6c6.4 0 10 6 10 6a18 18 0 0 1-3.2 3.9"/><path d="M6.4 7.6A17.6 17.6 0 0 0 2 12s3.6 6.6 10 6.6a10.4 10.4 0 0 0 4-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`;

// ค่าในช่องไม่หายตอนสลับ เพราะเปลี่ยนแค่ attribute type ไม่ได้วาดใหม่
export function passwordField(id, label, placeholder, autocomplete = 'current-password') {
  return `<div class="field"><label class="fl" for="${id}">${esc(label)}</label>
    <div class="pwwrap">
      <input id="${id}" type="password" autocomplete="${autocomplete}" placeholder="${esc(placeholder)}">
      <button type="button" class="pweye" data-act="togglePw" data-target="${id}"
        aria-label="แสดงรหัสผ่าน" aria-pressed="false" title="แสดงรหัสผ่าน">${EYE}</button>
    </div></div>`;
}

export function togglePassword(btn) {
  const input = document.getElementById(btn.dataset.target);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.innerHTML = show ? EYE_OFF : EYE;
  btn.classList.toggle('on', show);
  const label = show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน';
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', label);
  btn.setAttribute('aria-pressed', String(show));
  // คืนเคอร์เซอร์ให้ช่องเดิม จะได้พิมพ์ต่อได้ทันที
  const pos = input.value.length;
  input.focus();
  try { input.setSelectionRange(pos, pos); } catch { /* บางเบราว์เซอร์ไม่รองรับกับ type=password */ }
}

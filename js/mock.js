// ข้อมูลจำลองสำหรับโหมด ?mock=1 — ใช้ตรวจเลย์เอาต์โดยไม่ต้องต่อเซิร์ฟเวอร์
// ชื่อและอีเมลทั้งหมดในไฟล์นี้เป็นของสมมติ ห้ามใส่ข้อมูลผู้ใช้จริงลงไป (ไฟล์นี้อยู่ใน repo สาธารณะ)
const SHOP = { id: 'mock-shop', name: 'เปี๊ยะอิ่มสุข', slug: 'piah-imsuk',
  tagline: 'สูตรดั้งเดิม หอมอร่อย...ขนมเปี๊ยะแป้งนุ่ม ไส้แน่น อบสดใหม่ทุกวัน',
  theme: 'pink', cover: 'linear-gradient(135deg,#F49BBB,#B3A2E6)', logo_url: null,
  phone: '081-234-5678', address: '123 ถ.สุขใจ จ.นครปฐม', open_hours: '08:00 - 18:00 ทุกวัน', is_active: true };
const PRODUCTS = [
  ['ขนมเปี๊ยะไส้ถั่วไข่เค็ม (กล่อง 6 ชิ้น)', 'กล่องของฝาก', 'กล่อง', 180, 48, '🥮'],
  ['ขนมเปี๊ยะไส้เผือก (กล่อง 6 ชิ้น)',      'กล่องของฝาก', 'กล่อง', 170, 36, '🍠'],
  ['ขนมเปี๊ยะไส้ทุเรียน (กล่อง 6 ชิ้น)',    'กล่องของฝาก', 'กล่อง', 220, 18, '🥮'],
  ['ขนมเปี๊ยะชิ้นเดี่ยว ไส้ถั่ว',            'ชิ้นเดี่ยว',  'ชิ้น',   32, 200, '🥠'],
  ['เปี๊ยะโมจิ ไส้ชาเขียว (กล่อง 4)',        'ของใหม่',    'กล่อง', 150, 24, '🍵'],
  ['ชุดของขวัญ 12 ชิ้น คละไส้',              'กล่องของฝาก', 'ชุด',   390, 12, '🎁'],
].map(([name, category, unit, price, stock, icon], i) => ({
  id: 'p' + i, shop_id: SHOP.id, name, category, unit, price, stock, icon,
  description: 'อบสดใหม่ทุกวัน', cost: 0, is_active: true, sort_order: i, shops: SHOP }));
const BANNERS = [
  { id: 'b1', title: 'ปีใหม่นี้ ส่งความอร่อยให้คนที่คุณรัก', subtitle: 'ชุดของขวัญเริ่มต้น 390.-',
    icon: '🎁', bg: 'linear-gradient(135deg,#F49BBB,#B3A2E6)', is_active: true, sort_order: 1 },
  { id: 'b2', title: 'สมัครใหม่วันนี้ รับคูปองส่วนลดทันที', subtitle: 'ใส่โค้ด IMSUK50',
    icon: '🎟️', bg: 'linear-gradient(135deg,#84C1EE,#7FCFA8)', is_active: true, sort_order: 2 },
];
const PROFILE = { id: 'mock-user', role: 'customer', full_name: 'คุณพลอย (ตัวอย่าง)',
  email: 'ploy@mail.com', phone: '086-111-2222', address: '88/9 เขตบางนา กทม. 10260', photo_url: null };

const ORDERS = [
  { id:'o1', code:'IMS1001', shop_id:SHOP.id, customer_id:'c1', status:'pending',
    requested_date:'2026-12-24', confirmed_date:null, subtotal:530, discount:0, delivery_fee:0, total:530,
    note:'ขอไม่หวานมากนะคะ', placed_at:'2026-12-22T09:12:00Z', delivered_at:null,
    profiles:{ full_name:'สมหญิง ใจดี', phone:'081-111-2222', address:'88/9 เขตบางนา กทม.' },
    order_items:[{name:'ขนมเปี๊ยะไส้ถั่วไข่เค็ม (กล่อง 6 ชิ้น)',icon:'🥮',qty:2,unit_price:180,unit_cost:95,line_total:360},
                 {name:'ขนมเปี๊ยะไส้เผือก (กล่อง 6 ชิ้น)',icon:'🍠',qty:1,unit_price:170,unit_cost:88,line_total:170}] },
  { id:'o2', code:'IMS1002', shop_id:SHOP.id, customer_id:'c2', status:'accepted',
    requested_date:'2026-12-25', confirmed_date:'2026-12-26', subtotal:390, discount:0, delivery_fee:0, total:390,
    note:'', placed_at:'2026-12-22T10:30:00Z', delivered_at:null,
    profiles:{ full_name:'ปิติ ชูใจ', phone:'087-333-4444', address:'12 ถ.พระราม 2 กทม.' },
    order_items:[{name:'ชุดของขวัญ 12 ชิ้น คละไส้',icon:'🎁',qty:1,unit_price:390,unit_cost:210,line_total:390}] },
  { id:'o3', code:'IMS1000', shop_id:SHOP.id, customer_id:'c1', status:'delivered',
    requested_date:'2026-12-20', confirmed_date:'2026-12-20', subtotal:360, discount:0, delivery_fee:0, total:360,
    note:'', placed_at:'2026-12-19T08:00:00Z', delivered_at:'2026-12-20T11:00:00Z',
    profiles:{ full_name:'สมหญิง ใจดี', phone:'081-111-2222', address:'88/9 เขตบางนา กทม.' },
    order_items:[{name:'ขนมเปี๊ยะไส้ถั่วไข่เค็ม (กล่อง 6 ชิ้น)',icon:'🥮',qty:2,unit_price:180,unit_cost:95,line_total:360}] },
];

export function mockQuery(method, path, body) {
  const table = path.slice(1).split('?')[0];
  if (table === 'rpc/platform_stats') return { shops: 1, customers: 3, orders_total: 0,
    orders_this_month: 0, gmv: 0, per_shop: [{ id: SHOP.id, name: SHOP.name, delivered: 0, revenue: 0 }] };
  if (table === 'rpc/place_order') {
    const sub = (body.p_items || []).reduce((n, it) => {
      const pr = PRODUCTS.find(p => p.id === it.product_id); return n + (pr ? pr.price * it.qty : 0); }, 0);
    const disc = (body.p_promo || '').toUpperCase() === 'IMSUK50' && sub >= 500 ? 50 : 0;
    const o = { id:'oNew', code:'IMS9001', shop_id:SHOP.id, customer_id:'mock-user', status:'pending',
      requested_date:body.p_requested_date, confirmed_date:null, subtotal:sub, discount:disc,
      delivery_fee:0, total:sub-disc, note:body.p_note||'', placed_at:new Date().toISOString(),
      profiles:{ full_name:'คุณพลอย (ตัวอย่าง)', phone:'086-111-2222', address:'88/9 กทม.' },
      order_items:(body.p_items||[]).map(it => { const pr = PRODUCTS.find(p=>p.id===it.product_id);
        return { name:pr.name, icon:pr.icon, qty:it.qty, unit_price:pr.price, unit_cost:0, line_total:pr.price*it.qty }; }),
      reviews:[] };
    ORDERS.unshift(o);
    return { id:o.id, code:o.code, total:o.total, discount:o.discount, requested_date:o.requested_date };
  }
  if (method === 'PATCH' && table === 'orders') {
    const id = (path.match(/id=eq\.([^&]+)/) || [])[1];
    const o = ORDERS.find(x => x.id === id); if (o) Object.assign(o, body);
    return o ? [o] : [];
  }
  if (method === 'POST' && table === 'reviews') {
    const o = ORDERS.find(x => x.id === body.order_id);
    if (o) o.reviews = [{ rating: body.rating, comment: body.comment }];
    return [body];
  }
  if (table === 'rpc/platform_members') return [
    { id:'u1', full_name:'สมหญิง ใจดี', email:'somying@example.com', phone:'081-111-2222', address:'1 ถ.ทดสอบ กทม.',
      photo_url:null, role:'shop', has_profile:true, provider:'credential', orders:0, created_at:'2026-12-22T05:15:56Z' },
    { id:'u2', full_name:'มานี มีนา', email:'manee@example.com', phone:'', address:'',
      photo_url:null, role:null, has_profile:false, provider:'credential', orders:0, created_at:'2026-12-22T04:57:07Z' },
    { id:'u3', full_name:'เจ้าของแอพ (ตัวอย่าง)', email:'admin@example.com', phone:'080-000-0000', address:'กทม.',
      photo_url:null, role:'super', has_profile:true, provider:'credential', orders:0, created_at:'2026-12-22T04:28:16Z' },
    { id:'u4', full_name:'ปิติ ชูใจ', email:'piti@example.com', phone:'', address:'',
      photo_url:null, role:null, has_profile:false, provider:'google', orders:0, created_at:'2026-12-22T03:09:10Z' },
    { id:'u5', full_name:'เจ้าของร้านเปี๊ยะอิ่มสุข', email:'owner@imsuk.local', phone:'081-234-5678', address:'นครปฐม',
      photo_url:null, role:'customer', has_profile:true, provider:'system', orders:2, created_at:'2026-12-22T01:48:49Z' },
  ];
  if (table === 'rpc/shop_owner_info') return { shop_name: SHOP.name, owner_id: 'seed_owner_imsuk',
    is_placeholder: true, owner_name: null, owner_email: null };
  if (method === 'PATCH' && table === 'shops')    { Object.assign(SHOP, body);    return [SHOP]; }
  if (method === 'PATCH' && table === 'profiles') { Object.assign(PROFILE, body); return [PROFILE]; }
  if (method !== 'GET') return [];
  if (table === 'orders') {
    return path.includes('status=eq.delivered') ? ORDERS.filter(o => o.status === 'delivered') : ORDERS;
  }
  if (table === 'products') return PRODUCTS;
  if (table === 'banners')  return BANNERS;
  if (table === 'shops')    return [SHOP];
  if (table === 'profiles') return [PROFILE];
  return [];
}
export const MOCK_USER = { id: 'mock-user', email: PROFILE.email, name: PROFILE.full_name };

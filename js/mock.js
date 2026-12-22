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

export function mockQuery(method, path, body) {
  const table = path.slice(1).split('?')[0];
  if (table === 'rpc/platform_stats') return { shops: 1, customers: 3, orders_total: 0,
    orders_this_month: 0, gmv: 0, per_shop: [{ id: SHOP.id, name: SHOP.name, delivered: 0, revenue: 0 }] };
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
  if (table === 'products') return PRODUCTS;
  if (table === 'banners')  return BANNERS;
  if (table === 'shops')    return [SHOP];
  if (table === 'profiles') return [PROFILE];
  return [];
}
export const MOCK_USER = { id: 'mock-user', email: PROFILE.email, name: PROFILE.full_name };

// ค่าเชื่อมต่อ — เป็นค่าสาธารณะทั้งหมด ความปลอดภัยอยู่ที่ RLS ในฐานข้อมูล
export const CONFIG = {
  AUTH_URL: 'https://ep-aged-violet-bi24lx90.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth',
  DATA_API: 'https://ep-aged-violet-bi24lx90.apirest.c-5.ap-southeast-1.aws.neon.tech/neondb/rest/v1',
  SUPER_EMAIL: 'monte.ai789@gmail.com',
  APP_NAME: 'เปี๊ยะอิ่มสุข',
  TAGLINE: 'สูตรดั้งเดิม · หอมอร่อย · อบสดใหม่ทุกวัน',
  VERSION: 'Rev.2.01.02',
};
// เปิดด้วย ?mock=1 เพื่อดูหน้าจอโดยไม่ต่อเซิร์ฟเวอร์ (ใช้ตอนตรวจเลย์เอาต์)
export const MOCK = new URLSearchParams(location.search).get('mock') === '1';

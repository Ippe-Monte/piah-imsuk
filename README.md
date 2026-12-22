# เปี๊ยะอิ่มสุข (Piah Im Suk)

แอพสั่งสินค้าแบบหลายร้านค้า — *สูตรดั้งเดิม หอมอร่อย...ขนมเปี๊ยะแป้งนุ่ม ไส้แน่น อบสดใหม่ทุกวัน ส่งตรงความอร่อยถึงบ้านคุณ*

| | |
|---|---|
| ฐานข้อมูล | Neon Postgres 17 — project `green-breeze-58428472` (ap-southeast-1) |
| เข้าสู่ระบบ | Neon Auth (Better Auth) |
| เข้าถึงข้อมูล | Neon Data API (REST เหนือ Postgres) ยิงตรงจากเบราว์เซอร์ |
| ความปลอดภัย | Row Level Security ทุกตาราง |
| หน้าจอตัวอย่าง | `prototype/index.html` — เปิดด้วยเบราว์เซอร์ได้เลย ไม่ต้องติดตั้ง |

## 3 บทบาท

| บทบาท | เห็นอะไร |
|---|---|
| **ลูกค้า** | สินค้าทุกร้าน ตะกร้า ออเดอร์ของตัวเอง ปฏิทินวันส่ง แชท รีวิว |
| **ร้านค้า** | ออเดอร์ของร้านตัวเอง (เรียงตามเวลาที่ลูกค้ากดสั่ง) แดชบอร์ดยอดขาย/กำไร สินค้า โปรโมชัน อีเวนต์ ฐานข้อมูลลูกค้าของร้าน |
| **เจ้าของแอพ** | ยอดใช้งานรวมและแบนเนอร์โฆษณา **เท่านั้น** — อ่านตาราง `orders` ไม่ได้ ต้องผ่านฟังก์ชัน `platform_stats()` |

สิทธิ์เจ้าของแอพผูกกับอีเมล `monte.ai789@gmail.com` อย่างเดียว บังคับ 2 ชั้น: `CHECK` constraint บนตาราง และ RLS policy ที่เทียบกับอีเมลจริงจากผู้ให้บริการ auth (ไม่ใช่ค่าที่ผู้ใช้พิมพ์)

## ขั้นตอนของออเดอร์

```
ลูกค้าสั่ง (เลือกวันที่ต้องการ)
   └→ pending ──────► ร้านกดรับ + กำหนดวันส่ง
                        ├─ ส่งได้ตามที่ขอ  → date_mode = as_requested
                        └─ เสนอวันใหม่     → date_mode = proposed → ลูกค้ากดยอมรับ → confirmed
                      accepted ──────► ร้านกดจัดส่ง → delivered → ลูกค้ารีวิวได้
                      rejected  (ร้านปฏิเสธ)
                      cancelled (ลูกค้ายกเลิกได้เฉพาะตอนยัง pending)
```

วันที่ `confirmed_date` คือวันที่ขึ้นบนปฏิทินของทั้งสองฝั่ง

## โครงไฟล์

```
index.html                    ตัวแอพจริง (static PWA ไม่ต้อง build)
js/config.js                  URL ของ Data API และ Auth
js/auth.js                    เข้าสู่ระบบ สมัคร Google ออก JWT ต่ออายุ token เอง
js/api.js                     เรียก Data API พร้อมแนบ token และแปล error เป็นภาษาไทย
js/ui.js  js/app.js           ชิ้นส่วนหน้าจอ และตัวจัดเส้นทางตามบทบาท
js/mock.js                    ข้อมูลจำลองสำหรับโหมด ?mock=1
css/app.css                   ธีมพาสเทล ยกมาจาก prototype
db/migrations/0001_init.sql   ตาราง enum index constraint trigger
db/migrations/0002_rls.sql    RLS policy, ฟังก์ชันสิทธิ์, trigger กันแก้ข้ามสิทธิ์
db/seed/0003_seed.sql         ร้านเปี๊ยะอิ่มสุข + สินค้า 6 รายการ + โปรโมชัน + แบนเนอร์
docs/SCHEMA.md                คำอธิบายทุกตารางและทุก policy
prototype/index.html          หน้าจอตัวอย่างเดิม Rev.1.01.01 (mock data ล้วน เก็บไว้อ้างอิง)
```

## เปิดใช้งาน

เปิด GitHub Pages ที่ **Settings → Pages → Source: Deploy from a branch → main / (root)**
แล้วแอพจะอยู่ที่ `https://ippe-monte.github.io/piah-imsuk/`

ดูหน้าจอโดยไม่ต่อเซิร์ฟเวอร์: ต่อท้าย URL ด้วย `?mock=1` (เพิ่ม `&guest=1` เพื่อดูหน้า login)

## ติดตั้ง

```bash
cp .env.example .env            # ใส่ค่าจาก Neon Console
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0001_init.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0002_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/seed/0003_seed.sql
```

หลังแก้ schema ทุกครั้ง ต้องกด **Refresh schema cache** ที่หน้า Data API ใน Neon Console ไม่งั้น API จะยังเห็นโครงเดิม

เจ้าของร้านตัวจริง: สมัครสมาชิกในแอพ แล้วรัน `SELECT claim_shop('piah-imsuk');` เพื่อรับโอนร้านจากเจ้าของชั่วคราว

## สถานะการต่อหน้าจอเข้ากับฐานข้อมูล

| ส่วน | สถานะ |
|---|---|
| เข้าสู่ระบบ / สมัครสมาชิก / Google | ต่อแล้ว |
| โปรไฟล์ และการสร้างร้านตอนสมัคร | ต่อแล้ว |
| ลูกค้า: แบนเนอร์ + รายการสินค้า | ต่อแล้ว |
| ร้านค้า: แดชบอร์ดยอดรวม + รายการสินค้า | ต่อแล้ว |
| เจ้าของแอพ: ยอดใช้งานรวม | ต่อแล้ว |
| ตะกร้า สั่งซื้อ ปฏิทิน แชท รีวิว โปรโมชัน รายงาน | ยังไม่ต่อ |

## สิ่งที่ยังไม่ได้ทำ

- ยังไม่มีการชำระเงินออนไลน์ (มีคอลัมน์ `payment_method` / `payment_status` รองรับไว้แล้ว ค่าเริ่มต้นคือเก็บปลายทาง)
- ค่าจัดส่งมีคอลัมน์ `delivery_fee` แต่ค่าเริ่มต้น 0
- ค่าธรรมเนียมแพลตฟอร์มมีคอลัมน์ `shops.platform_fee_percent` ค่าเริ่มต้น 0
- RLS ตรวจด้วยการอ่าน policy และทดสอบ trigger/constraint แล้ว แต่ยังไม่ได้ทดสอบแบบ end-to-end ด้วย token จริง (ต้องรอหน้าจอต่อกับ auth ก่อน)

# โครงสร้างฐานข้อมูล

Neon project `green-breeze-58428472` · branch `main` · database `neondb` · Postgres 17

## ตาราง

| ตาราง | เก็บอะไร | คีย์สำคัญ |
|---|---|---|
| `profiles` | ผู้ใช้ทุกคน: ชื่อ อีเมล เบอร์ ที่อยู่ บทบาท | `id` = JWT `sub` จาก Neon Auth |
| `shops` | ร้านเดียวของแอพ ชื่อ โลโก้ ธีม ที่อยู่ เวลาเปิด | `owner_id` → `profiles`, มีได้แถวเดียว (`shops_only_one`) |
| `products` | สินค้าพร้อมราคาขายและต้นทุน | `shop_id` → `shops` |
| `promotions` | โค้ดส่วนลด แบบ % หรือบาท ขั้นต่ำ วันหมดอายุ | unique `(shop_id, upper(code))` |
| `shop_events` | แคมเปญ/เทศกาล ที่เปลี่ยนธีมหน้าร้าน | `shop_id` → `shops` |
| `banners` | แบนเนอร์โฆษณาทั้งแอพ (เจ้าของแอพคุม) | — |
| `orders` | ออเดอร์ สถานะ วันที่ขอ/วันที่ยืนยัน ยอดเงิน | `code` auto `IMS1001`, `IMS1002`, … |
| `order_items` | รายการในออเดอร์ **พร้อมสำเนาชื่อ/ราคา/ต้นทุน ณ วันสั่ง** | `line_total` เป็นคอลัมน์คำนวณ |
| `messages` | แชทระหว่างลูกค้ากับร้าน อ้างออเดอร์ได้ | `(shop_id, customer_id)` คือหนึ่งห้องแชท |
| `reviews` | คะแนนและรีวิว หนึ่งออเดอร์ต่อหนึ่งรีวิว | unique `order_id` |
| `app_settings` | ค่าตั้งระดับแอพ เก็บเป็น jsonb | `key` |

เก็บราคาและต้นทุนซ้ำไว้ใน `order_items` โดยตั้งใจ เพราะรายงานกำไรย้อนหลังต้องใช้ราคา ณ วันที่ขาย ไม่ใช่ราคาปัจจุบัน

## กติกาที่ฐานข้อมูลบังคับเอง

ทดสอบแล้วทุกข้อ — ทั้งหมดถูกปฏิเสธที่ชั้นฐานข้อมูล ไม่ใช่แค่ที่หน้าจอ

| กติกา | บังคับด้วย |
|---|---|
| `total` ต้องเท่ากับ `subtotal − discount + delivery_fee` | `orders_total_chk` |
| ส่วนลดห้ามเกินยอดสินค้า | `orders_discount_chk` |
| รับออเดอร์แล้วต้องมีวันจัดส่งเสมอ | `orders_accepted_chk` |
| ยอดรวมต้องตรงกับผลรวมรายการสินค้า ตอนออกจาก `pending` | trigger `orders_check_totals` |
| รับออเดอร์เปล่า (ไม่มีสินค้า) ไม่ได้ | trigger `orders_check_totals` |
| บทบาท `super` ต้องเป็นอีเมล `monte.ai789@gmail.com` | `profiles_super_email_chk` + policy `profiles_insert` |
| ส่วนลดเปอร์เซ็นต์ห้ามเกิน 90% | `promotions_percent_chk` |
| จำนวนสินค้าต้องมากกว่า 0 | `order_items` CHECK |
| คะแนนรีวิว 1–5 เท่านั้น | `reviews` CHECK |
| ร้านค้าแก้ยอดเงินของออเดอร์ไม่ได้ | trigger `orders_guard_update` |
| ลูกค้ายกเลิกได้เฉพาะตอนร้านยังไม่รับ | trigger `orders_guard_update` |
| ผู้ใช้เปลี่ยนบทบาทตัวเองไม่ได้ | trigger `profiles_guard` |
| มีร้านได้แถวเดียว สร้างร้านที่สองไม่ได้ | unique index `shops_only_one` |
| ฝั่งแอพสร้างร้านไม่ได้เลย | ไม่มี policy INSERT บน `shops` |
| เจ้าของแอพตั้งตัวเองเป็นเจ้าของร้านไม่ได้ | `set_shop_owner()` |

## ผลข้างเคียงอัตโนมัติ

- กดสั่งซื้อพร้อมโค้ดส่วนลด → `promotions.used_count` +1
- เปลี่ยนสถานะเป็น `delivered` → ตัดสต็อกสินค้าตามจำนวนที่สั่ง
- แก้แถวไหนก็ตาม → `updated_at` อัปเดตเอง

## RLS โดยสรุป

| ตาราง | ลูกค้า | ร้านค้า | เจ้าของแอพ |
|---|---|---|---|
| `profiles` | ของตัวเอง | ลูกค้าที่เคยสั่งกับร้านตัวเอง | ทุกคน |
| `shops` | ร้านที่เปิดอยู่ | ร้านตัวเอง (แก้ได้) | ทุกร้าน |
| `products` `promotions` `shop_events` | ที่เปิดใช้งาน | ของร้านตัวเอง (แก้ได้) | อ่านได้ทั้งหมด (แก้ไม่ได้) |
| `banners` | ที่เปิดใช้งาน | ที่เปิดใช้งาน | แก้ได้ทั้งหมด |
| `orders` `order_items` | ของตัวเอง | ของร้านตัวเอง | อ่านได้ (แก้ไม่ได้) |
| `messages` | ห้องแชทของตัวเอง | ห้องแชทของร้านตัวเอง | **อ่านไม่ได้** (บทสนทนาส่วนตัว) |
| `reviews` | อ่านได้ทุกอัน เขียนได้เฉพาะออเดอร์ที่ส่งแล้วของตัวเอง | อ่านได้ | ลบได้ |
| `app_settings` | อ่านได้ | อ่านได้ | แก้ได้ |

เจ้าของแอพกำหนดเจ้าของร้านด้วย `SELECT set_shop_owner('อีเมล');` และดูสถานะด้วย `SELECT shop_owner_info();`

เจ้าของแอพดูยอดรวมผ่าน `SELECT platform_stats();` ซึ่งคืนจำนวนร้าน ลูกค้า ออเดอร์ GMV และยอดรายร้าน โดยไม่เปิดเผยรายละเอียดออเดอร์หรือข้อมูลลูกค้า

## ดัชนีที่วางไว้

| ดัชนี | ใช้ตอน |
|---|---|
| `orders_shop_queue_idx (shop_id, status, placed_at)` | คิวออเดอร์ของร้าน เรียงตามเวลาสั่ง |
| `orders_customer_idx (customer_id, placed_at DESC)` | ออเดอร์ของฉัน |
| `orders_calendar_idx (shop_id, confirmed_date)` | ปฏิทินวันจัดส่ง |
| `orders_report_idx (shop_id, delivered_at)` | รายงานยอดขาย/กำไร |
| `messages_thread_idx (shop_id, customer_id, created_at)` | ห้องแชท |
| `products_shop_idx (shop_id, is_active, sort_order)` | รายการสินค้าหน้าร้าน |

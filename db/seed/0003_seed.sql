-- =====================================================================
-- เปี๊ยะอิ่มสุข — 0003_seed  (ข้อมูลตั้งต้น รันซ้ำได้)
-- ร้านถูกสร้างไว้ใต้เจ้าของชั่วคราว 'seed_owner_imsuk'
-- เจ้าของตัวจริงสมัครสมาชิกแล้วเรียก claim_shop('piah-imsuk') เพื่อรับโอนร้าน
-- =====================================================================

INSERT INTO profiles (id, role, full_name, email, phone, address) VALUES
  ('seed_owner_imsuk', 'shop', 'เจ้าของร้านเปี๊ยะอิ่มสุข', 'owner@imsuk.local',
   '081-234-5678', '123 ถ.สุขใจ ต.ในเมือง อ.เมือง จ.นครปฐม 73000')
ON CONFLICT (id) DO NOTHING;

INSERT INTO shops (owner_id, name, slug, tagline, theme, cover, phone, address, open_hours) VALUES
  ('seed_owner_imsuk', 'เปี๊ยะอิ่มสุข', 'piah-imsuk',
   'สูตรดั้งเดิม หอมอร่อย...ขนมเปี๊ยะแป้งนุ่ม ไส้แน่น อบสดใหม่ทุกวัน ส่งตรงความอร่อยถึงบ้านคุณ',
   'pink', 'linear-gradient(135deg,#F49BBB,#B3A2E6)', '081-234-5678',
   '123 ถ.สุขใจ ต.ในเมือง อ.เมือง จ.นครปฐม 73000', '08:00 - 18:00 ทุกวัน')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (shop_id, name, description, category, unit, price, cost, stock, icon, sort_order)
SELECT s.id, v.name, v.descr, v.cat, v.unit, v.price, v.cost, v.stock, v.icon, v.ord
FROM shops s, (VALUES
  ('ขนมเปี๊ยะไส้ถั่วไข่เค็ม (กล่อง 6 ชิ้น)','แป้งนุ่ม ไส้ถั่วกวนหอมมัน ไข่เค็มเต็มฟอง อบใหม่ทุกวัน','กล่องของฝาก','กล่อง',180.00, 95.00, 48,'🥮',1),
  ('ขนมเปี๊ยะไส้เผือก (กล่อง 6 ชิ้น)','เผือกแท้กวนละเอียด หอมกลิ่นเผือกชัด ไม่หวานจัด','กล่องของฝาก','กล่อง',170.00, 88.00, 36,'🍠',2),
  ('ขนมเปี๊ยะไส้ทุเรียน (กล่อง 6 ชิ้น)','ทุเรียนหมอนทองแท้ หอมเข้มข้น','กล่องของฝาก','กล่อง',220.00,130.00, 18,'🥮',3),
  ('ขนมเปี๊ยะชิ้นเดี่ยว ไส้ถั่ว','ซื้อชิมก่อนได้ ชิ้นเดียวก็สั่ง','ชิ้นเดี่ยว','ชิ้น',  32.00, 16.00,200,'🥠',4),
  ('เปี๊ยะโมจิ ไส้ชาเขียว (กล่อง 4)','เนื้อโมจิหนึบ ไส้ชาเขียวเข้ม','ของใหม่','กล่อง',150.00, 82.00, 24,'🍵',5),
  ('ชุดของขวัญ 12 ชิ้น คละไส้','กล่องพรีเมียม เหมาะเป็นของฝากเทศกาล','กล่องของฝาก','ชุด',390.00,210.00, 12,'🎁',6)
) AS v(name, descr, cat, unit, price, cost, stock, icon, ord)
WHERE s.slug = 'piah-imsuk'
  AND NOT EXISTS (SELECT 1 FROM products p WHERE p.shop_id = s.id);

INSERT INTO promotions (shop_id, code, name, discount_type, value, min_total, ends_on)
SELECT s.id, v.code, v.name, v.dt::discount_type, v.val, v.minv, current_date + v.days
FROM shops s, (VALUES
  ('IMSUK50',  'ลด 50 บาท เมื่อซื้อครบ 500', 'amount',  50.00, 500.00, 60),
  ('NEWYEAR10','เทศกาลปีใหม่ ลด 10%',        'percent', 10.00, 300.00, 45)
) AS v(code, name, dt, val, minv, days)
WHERE s.slug = 'piah-imsuk'
ON CONFLICT DO NOTHING;

INSERT INTO shop_events (shop_id, name, theme, starts_on, ends_on, note)
SELECT s.id, 'ปีใหม่ ส่งความสุข', 'blue', current_date, current_date + 40,
       'แบนเนอร์ชุดของขวัญ 12 ชิ้น'
FROM shops s WHERE s.slug = 'piah-imsuk'
  AND NOT EXISTS (SELECT 1 FROM shop_events e WHERE e.shop_id = s.id);

INSERT INTO banners (title, subtitle, icon, bg, sort_order)
SELECT * FROM (VALUES
  ('ปีใหม่นี้ ส่งความอร่อยให้คนที่คุณรัก','ชุดของขวัญเริ่มต้น 390.-','🎁','linear-gradient(135deg,#F49BBB,#B3A2E6)',1),
  ('สมัครใหม่วันนี้ รับคูปองส่วนลดทันที','ใส่โค้ด IMSUK50','🎟️','linear-gradient(135deg,#84C1EE,#7FCFA8)',2)
) AS v(title, subtitle, icon, bg, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM banners);

INSERT INTO app_settings (key, value) VALUES
  ('app',      '{"name":"เปี๊ยะอิ่มสุข","version":"Rev.2.00.00","super_email":"monte.ai789@gmail.com"}'::jsonb),
  ('commerce', '{"payment_online":false,"payment_methods":["cod","transfer"],"delivery_fee_default":0,"platform_fee_percent_default":0}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- เจ้าของตัวจริงรับโอนร้านหลังสมัครสมาชิก:  SELECT claim_shop('piah-imsuk');
CREATE OR REPLACE FUNCTION claim_shop(p_slug text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE uid text := auth.user_id(); v_id uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'ต้องเข้าสู่ระบบก่อน'; END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = uid) THEN
    RAISE EXCEPTION 'ยังไม่มีโปรไฟล์ในระบบ';
  END IF;
  SELECT id INTO v_id FROM shops WHERE slug = p_slug AND owner_id LIKE 'seed\_%';
  IF v_id IS NULL THEN RAISE EXCEPTION 'ไม่พบร้านที่รอรับมอบสิทธิ์'; END IF;
  UPDATE shops SET owner_id = uid WHERE id = v_id;
  UPDATE profiles SET role = 'shop' WHERE id = uid AND role = 'customer';
  RETURN v_id;
END $fn$;
GRANT EXECUTE ON FUNCTION claim_shop(text) TO authenticated;

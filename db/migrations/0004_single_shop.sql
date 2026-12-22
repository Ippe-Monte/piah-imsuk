-- =====================================================================
-- เปี๊ยะอิ่มสุข — 0004_single_shop
-- เปลี่ยนจากแอพหลายร้าน เป็นแอพร้านเดียว (ร้านเปี๊ยะอิ่มสุข)
-- เจ้าของร้านไม่ต้องสร้างร้าน แต่ถูกกำหนดจากหน้าเจ้าของแอพ
-- =====================================================================

-- มีร้านได้แถวเดียวเท่านั้น (unique index บนค่าคงที่)
CREATE UNIQUE INDEX IF NOT EXISTS shops_only_one ON shops ((true));

-- ปิดการสร้างร้านจากฝั่งแอพ เหลือแค่แก้ไขร้านที่มีอยู่
DROP POLICY IF EXISTS shops_insert ON shops;

-- claim_shop เลิกใช้ เปลี่ยนเป็น set_shop_owner ที่เจ้าของแอพเป็นคนกำหนด
DROP FUNCTION IF EXISTS claim_shop(text);

-- เจ้าของแอพกำหนดว่าใครคือเจ้าของร้าน (คนนั้นต้องสมัครสมาชิกไว้ก่อน)
CREATE OR REPLACE FUNCTION set_shop_owner(p_email text) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE v_prof profiles%ROWTYPE; v_shop uuid; v_old text;
BEGIN
  IF NOT app_is_super() THEN RAISE EXCEPTION 'เฉพาะเจ้าของแอพเท่านั้นที่ตั้งเจ้าของร้านได้'; END IF;

  SELECT * INTO v_prof FROM profiles WHERE lower(email) = lower(btrim(p_email));
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบผู้ใช้อีเมลนี้ ให้เจ้าของร้านสมัครสมาชิกในแอพก่อน'; END IF;
  IF v_prof.role = 'super' THEN RAISE EXCEPTION 'บัญชีเจ้าของแอพ ตั้งเป็นเจ้าของร้านไม่ได้'; END IF;

  SELECT id, owner_id INTO v_shop, v_old FROM shops LIMIT 1;
  IF v_shop IS NULL THEN RAISE EXCEPTION 'ยังไม่มีร้านในระบบ'; END IF;

  IF v_old IS DISTINCT FROM v_prof.id THEN
    UPDATE profiles SET role = 'customer' WHERE id = v_old AND role = 'shop';   -- คนเดิมกลับเป็นลูกค้า
    UPDATE shops    SET owner_id = v_prof.id WHERE id = v_shop;
    UPDATE profiles SET role = 'shop' WHERE id = v_prof.id;
  END IF;

  RETURN json_build_object('shop_id', v_shop, 'owner_id', v_prof.id,
                           'owner_name', v_prof.full_name, 'owner_email', v_prof.email);
END $fn$;
GRANT EXECUTE ON FUNCTION set_shop_owner(text) TO authenticated;

-- เจ้าของแอพดูได้ว่าตอนนี้ใครถือร้านอยู่
CREATE OR REPLACE FUNCTION shop_owner_info() RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE r json;
BEGIN
  IF NOT app_is_super() THEN RAISE EXCEPTION 'เฉพาะเจ้าของแอพเท่านั้น'; END IF;
  SELECT json_build_object('shop_name', s.name, 'owner_id', s.owner_id,
                           'is_placeholder', s.owner_id LIKE 'seed\_%',
                           'owner_name', p.full_name, 'owner_email', p.email)
    INTO r FROM shops s LEFT JOIN profiles p ON p.id = s.owner_id LIMIT 1;
  RETURN r;
END $fn$;
GRANT EXECUTE ON FUNCTION shop_owner_info() TO authenticated;

-- ---------- เจ้าของแอพมองเห็นข้อมูลร้านและออเดอร์ได้ (อ่านอย่างเดียว) ----------
-- เดิมกันไว้ตาม requirement แรกว่า "ดูได้แค่ยอดใช้งาน" แต่พอเหลือร้านเดียว
-- เจ้าของแอพคือคนดูแลระบบจริง จึงต้องเห็นว่าเกิดอะไรขึ้น
-- หมายเหตุ: ตาราง messages ไม่เปิดให้ เพราะเป็นบทสนทนาส่วนตัวระหว่างลูกค้ากับร้าน
-- สิทธิ์เขียนยังไม่เปิด: products_write / orders_update ยังผูกกับ app_owns_shop() เท่านั้น
DROP POLICY IF EXISTS orders_select ON orders;
CREATE POLICY orders_select ON orders FOR SELECT TO authenticated
  USING (customer_id = auth.user_id() OR app_owns_shop(shop_id) OR app_is_super());

DROP POLICY IF EXISTS order_items_select ON order_items;
CREATE POLICY order_items_select ON order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id
                 AND (o.customer_id = auth.user_id() OR app_owns_shop(o.shop_id) OR app_is_super())));

DROP POLICY IF EXISTS products_select ON products;
CREATE POLICY products_select ON products FOR SELECT TO authenticated
  USING (is_active OR app_owns_shop(shop_id) OR app_is_super());

DROP POLICY IF EXISTS promotions_select ON promotions;
CREATE POLICY promotions_select ON promotions FOR SELECT TO authenticated
  USING (is_active OR app_owns_shop(shop_id) OR app_is_super());

DROP POLICY IF EXISTS shop_events_select ON shop_events;
CREATE POLICY shop_events_select ON shop_events FOR SELECT TO authenticated
  USING (is_active OR app_owns_shop(shop_id) OR app_is_super());

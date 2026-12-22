-- =====================================================================
-- เปี๊ยะอิ่มสุข — 0005_ordering
-- การสั่งซื้อทั้งหมดคิดยอดที่ฝั่งเซิร์ฟเวอร์ ลูกค้าส่งมาแค่ "สินค้าอะไร กี่ชิ้น"
-- =====================================================================

-- เติมชื่อ ไอคอน หน่วย และต้นทุน จากตารางสินค้าให้เอง
-- และปฏิเสธถ้าราคาที่ส่งมาไม่ตรงกับราคาปัจจุบัน (กันหน้าเก่าค้างและกันปลอมราคา)
CREATE OR REPLACE FUNCTION order_items_fill() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE p products%ROWTYPE;
BEGIN
  IF NEW.product_id IS NOT NULL THEN
    SELECT * INTO p FROM products WHERE id = NEW.product_id;
    IF FOUND THEN
      NEW.unit_cost := p.cost;                       -- ต้นทุนมาจากฐานข้อมูลเสมอ ไม่รับจากผู้ใช้
      IF NEW.unit_price IS DISTINCT FROM p.price THEN
        RAISE EXCEPTION 'ราคาสินค้าไม่ตรงกับราคาปัจจุบัน กรุณาโหลดหน้าใหม่แล้วสั่งอีกครั้ง';
      END IF;
      NEW.name := COALESCE(NULLIF(btrim(NEW.name), ''), p.name);
      NEW.icon := p.icon;
      NEW.unit := p.unit;
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS order_items_fill_trg ON order_items;
CREATE TRIGGER order_items_fill_trg BEFORE INSERT ON order_items
  FOR EACH ROW EXECUTE FUNCTION order_items_fill();

-- คิดส่วนลดจากโค้ด: แยกออกมาเพื่อทดสอบได้โดยไม่ต้องสวมรอยเป็นผู้ใช้คนใด
CREATE OR REPLACE FUNCTION promo_discount(p_shop uuid, p_code text, p_subtotal numeric) RETURNS numeric
LANGUAGE plpgsql STABLE SET search_path = public AS $fn$
DECLARE pm promotions%ROWTYPE; v numeric(12,2);
BEGIN
  IF p_code IS NULL OR btrim(p_code) = '' THEN RETURN 0; END IF;
  SELECT * INTO pm FROM promotions
   WHERE shop_id = p_shop AND upper(code) = upper(btrim(p_code))
     AND is_active AND starts_on <= current_date AND (ends_on IS NULL OR ends_on >= current_date);
  IF NOT FOUND THEN RAISE EXCEPTION 'โค้ดส่วนลดนี้ใช้ไม่ได้หรือหมดอายุแล้ว'; END IF;
  IF p_subtotal < pm.min_total THEN RAISE EXCEPTION 'โค้ดนี้ต้องซื้อขั้นต่ำ %', pm.min_total; END IF;
  v := CASE WHEN pm.discount_type = 'percent' THEN round(p_subtotal * pm.value / 100, 2) ELSE pm.value END;
  RETURN LEAST(v, p_subtotal);
END $fn$;
GRANT EXECUTE ON FUNCTION promo_discount(uuid, text, numeric) TO authenticated;

-- สั่งซื้อ: รับแค่ product_id กับ qty แล้วคิดยอดเองทั้งหมดจากราคาจริง
-- ผู้ใช้ถูกระบุจาก auth.user_id() เท่านั้น ไม่มีพารามิเตอร์ให้ระบุตัวคนอื่น
CREATE OR REPLACE FUNCTION place_order(p_requested_date date, p_note text, p_promo text, p_items jsonb)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE uid text := auth.user_id(); v_shop uuid; v_order orders%ROWTYPE; it jsonb;
        v_sub numeric(12,2) := 0; v_disc numeric(12,2) := 0; p products%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'ต้องเข้าสู่ระบบก่อน'; END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = uid) THEN
    RAISE EXCEPTION 'กรุณากรอกโปรไฟล์ให้ครบก่อนสั่งซื้อ'; END IF;
  IF p_requested_date <= current_date THEN
    RAISE EXCEPTION 'กรุณาเลือกวันที่ตั้งแต่พรุ่งนี้เป็นต้นไป'; END IF;
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN RAISE EXCEPTION 'ตะกร้าว่าง'; END IF;

  SELECT id INTO v_shop FROM shops LIMIT 1;
  FOR it IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO p FROM products WHERE id = (it->>'product_id')::uuid AND is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'มีสินค้าบางรายการไม่มีขายแล้ว กรุณาโหลดหน้าใหม่'; END IF;
    IF (it->>'qty')::int <= 0 THEN RAISE EXCEPTION 'จำนวนสินค้าต้องมากกว่า 0'; END IF;
    v_sub := v_sub + p.price * (it->>'qty')::int;
  END LOOP;

  v_disc := promo_discount(v_shop, p_promo, v_sub);

  INSERT INTO orders (shop_id, customer_id, requested_date, subtotal, discount, delivery_fee, total, promo_code, note)
  VALUES (v_shop, uid, p_requested_date, v_sub, v_disc, 0, v_sub - v_disc,
          NULLIF(btrim(COALESCE(p_promo, '')), ''), COALESCE(btrim(p_note), ''))
  RETURNING * INTO v_order;

  FOR it IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO p FROM products WHERE id = (it->>'product_id')::uuid;
    INSERT INTO order_items (order_id, product_id, name, icon, unit, qty, unit_price)
    VALUES (v_order.id, p.id, p.name, p.icon, p.unit, (it->>'qty')::int, p.price);
  END LOOP;

  RETURN json_build_object('id', v_order.id, 'code', v_order.code, 'total', v_order.total,
                           'discount', v_order.discount, 'requested_date', v_order.requested_date);
END $fn$;
GRANT EXECUTE ON FUNCTION place_order(date, text, text, jsonb) TO authenticated;

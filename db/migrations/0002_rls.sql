-- =====================================================================
-- เปี๊ยะอิ่มสุข — 0002_rls
-- ความปลอดภัยทั้งหมดอยู่ที่ชั้นนี้: Neon Data API ไม่มีชั้นสิทธิ์ของตัวเอง
-- ทุกคำขอจากเบราว์เซอร์ถูกตัดสินด้วย GRANT + RLS เท่านั้น
-- =====================================================================

-- ---------- ฟังก์ชันช่วย (SECURITY DEFINER เพื่อเลี่ยง RLS ซ้อนตัวเอง) ----------
CREATE OR REPLACE FUNCTION app_is_super() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $fn$
  SELECT EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.user_id() AND p.role = 'super')
$fn$;

CREATE OR REPLACE FUNCTION app_owns_shop(p_shop uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $fn$
  SELECT EXISTS (SELECT 1 FROM shops s WHERE s.id = p_shop AND s.owner_id = auth.user_id())
$fn$;

-- ร้านค้าเห็นโปรไฟล์ได้เฉพาะลูกค้าที่เคยสั่งกับร้านตัวเอง
CREATE OR REPLACE FUNCTION app_is_my_customer(p_profile text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $fn$
  SELECT EXISTS (SELECT 1 FROM orders o JOIN shops s ON s.id = o.shop_id
                 WHERE o.customer_id = p_profile AND s.owner_id = auth.user_id())
$fn$;

-- อีเมลจริงจากผู้ให้บริการ auth (ไม่ใช่ค่าที่ผู้ใช้พิมพ์เอง)
CREATE OR REPLACE FUNCTION app_auth_email() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth, neon_auth AS $fn$
  SELECT lower(COALESCE(
    (SELECT u.email FROM neon_auth."user" u WHERE u.id::text = auth.user_id()),
    auth.jwt() ->> 'email'))
$fn$;

-- ---------- trigger กันการยกระดับสิทธิ์ ----------
CREATE OR REPLACE FUNCTION profiles_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
BEGIN
  IF auth.user_id() IS NULL THEN RETURN NEW; END IF;   -- ต่อตรงด้วยรหัสฐานข้อมูล (migration)
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT app_is_super() THEN
    RAISE EXCEPTION 'ไม่อนุญาตให้เปลี่ยนบทบาทผู้ใช้เอง';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'ไม่อนุญาตให้เปลี่ยนรหัสผู้ใช้';
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS profiles_guard_trg ON profiles;
CREATE TRIGGER profiles_guard_trg BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION profiles_guard();

-- ---------- trigger จำกัดว่าใครแก้อะไรในออเดอร์ได้ ----------
CREATE OR REPLACE FUNCTION orders_guard_update() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE uid text := auth.user_id();
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF;

  IF app_owns_shop(OLD.shop_id) THEN            -- ร้านค้า: แก้สถานะ/วันส่งได้ แต่แตะเงินไม่ได้
    IF NEW.shop_id <> OLD.shop_id OR NEW.customer_id <> OLD.customer_id
       OR NEW.subtotal <> OLD.subtotal OR NEW.total <> OLD.total OR NEW.discount <> OLD.discount THEN
      RAISE EXCEPTION 'ร้านค้าแก้ยอดเงินของออเดอร์ไม่ได้';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.customer_id = uid THEN                 -- ลูกค้า: ยอมรับวันส่ง หรือยกเลิกตอนร้านยังไม่รับ
    IF NEW.status NOT IN (OLD.status, 'cancelled') THEN
      RAISE EXCEPTION 'ลูกค้าเปลี่ยนสถานะนี้ไม่ได้';
    END IF;
    IF NEW.status = 'cancelled' AND OLD.status <> 'pending' THEN
      RAISE EXCEPTION 'ยกเลิกได้เฉพาะตอนที่ร้านยังไม่รับออเดอร์';
    END IF;
    IF NEW.shop_id <> OLD.shop_id OR NEW.subtotal <> OLD.subtotal OR NEW.total <> OLD.total
       OR NEW.discount <> OLD.discount OR NEW.requested_date <> OLD.requested_date
       OR NEW.confirmed_date IS DISTINCT FROM OLD.confirmed_date THEN
      RAISE EXCEPTION 'ลูกค้าแก้ไขข้อมูลส่วนนี้ไม่ได้';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'ไม่มีสิทธิ์แก้ไขออเดอร์นี้';
END $fn$;
DROP TRIGGER IF EXISTS orders_guard_trg ON orders;
CREATE TRIGGER orders_guard_trg BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_guard_update();

-- ---------- trigger ผลข้างเคียงของออเดอร์: นับโปรโมชัน + ตัดสต็อก ----------
CREATE OR REPLACE FUNCTION orders_after_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.promo_code IS NOT NULL AND btrim(NEW.promo_code) <> '' THEN
      UPDATE promotions SET used_count = used_count + 1
       WHERE shop_id = NEW.shop_id AND upper(code) = upper(NEW.promo_code);
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status = 'delivered' AND OLD.status <> 'delivered' THEN
    UPDATE products p SET stock = GREATEST(0, p.stock - oi.qty)
      FROM order_items oi WHERE oi.order_id = NEW.id AND p.id = oi.product_id;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS orders_after_insert_trg ON orders;
CREATE TRIGGER orders_after_insert_trg AFTER INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_after_change();
DROP TRIGGER IF EXISTS orders_after_update_trg ON orders;
CREATE TRIGGER orders_after_update_trg AFTER UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_after_change();

-- ---------- ยอดใช้งานสำหรับเจ้าของแอพ ----------
-- เจ้าของแอพไม่มีสิทธิ์อ่านตาราง orders โดยตรง (ตาม requirement: ดูได้แค่ยอดใช้งาน)
-- จึงเปิดเป็นฟังก์ชันรวมยอดแทน
CREATE OR REPLACE FUNCTION platform_stats() RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $fn$
BEGIN
  IF NOT app_is_super() THEN RAISE EXCEPTION 'เฉพาะเจ้าของแอพเท่านั้น'; END IF;
  RETURN json_build_object(
    'shops',             (SELECT count(*) FROM shops),
    'customers',         (SELECT count(*) FROM profiles WHERE role = 'customer'),
    'orders_total',      (SELECT count(*) FROM orders WHERE status <> 'rejected'),
    'orders_this_month', (SELECT count(*) FROM orders WHERE placed_at >= date_trunc('month', now())),
    'gmv',               (SELECT COALESCE(sum(total), 0) FROM orders WHERE status = 'delivered'),
    'per_shop', (SELECT COALESCE(json_agg(t), '[]'::json) FROM (
        SELECT s.id, s.name,
               count(o.id) FILTER (WHERE o.status = 'delivered') AS delivered,
               COALESCE(sum(o.total) FILTER (WHERE o.status = 'delivered'), 0) AS revenue
          FROM shops s LEFT JOIN orders o ON o.shop_id = s.id
         GROUP BY s.id, s.name ORDER BY revenue DESC) t));
END $fn$;

-- ---------- เปิด RLS ----------
ALTER TABLE profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE shops        ENABLE ROW LEVEL SECURITY;
ALTER TABLE products     ENABLE ROW LEVEL SECURITY;
ALTER TABLE promotions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_events  ENABLE ROW LEVEL SECURITY;
ALTER TABLE banners      ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders       ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items  ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews      ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- ---------- policies ----------
CREATE POLICY profiles_select ON profiles FOR SELECT TO authenticated
  USING (id = auth.user_id() OR app_is_super() OR app_is_my_customer(id));
CREATE POLICY profiles_insert ON profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.user_id()
              AND lower(email) = COALESCE(app_auth_email(), lower(email))
              AND (role <> 'super' OR app_auth_email() = 'monte.ai789@gmail.com'));
CREATE POLICY profiles_update ON profiles FOR UPDATE TO authenticated
  USING (id = auth.user_id() OR app_is_super())
  WITH CHECK (id = auth.user_id() OR app_is_super());

CREATE POLICY shops_select ON shops FOR SELECT TO authenticated
  USING (is_active OR owner_id = auth.user_id() OR app_is_super());
CREATE POLICY shops_insert ON shops FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.user_id());
CREATE POLICY shops_update ON shops FOR UPDATE TO authenticated
  USING (owner_id = auth.user_id() OR app_is_super())
  WITH CHECK (owner_id = auth.user_id() OR app_is_super());

CREATE POLICY products_select ON products FOR SELECT TO authenticated
  USING (is_active OR app_owns_shop(shop_id));
CREATE POLICY products_write ON products FOR ALL TO authenticated
  USING (app_owns_shop(shop_id)) WITH CHECK (app_owns_shop(shop_id));

CREATE POLICY promotions_select ON promotions FOR SELECT TO authenticated
  USING (is_active OR app_owns_shop(shop_id));
CREATE POLICY promotions_write ON promotions FOR ALL TO authenticated
  USING (app_owns_shop(shop_id)) WITH CHECK (app_owns_shop(shop_id));

CREATE POLICY shop_events_select ON shop_events FOR SELECT TO authenticated
  USING (is_active OR app_owns_shop(shop_id));
CREATE POLICY shop_events_write ON shop_events FOR ALL TO authenticated
  USING (app_owns_shop(shop_id)) WITH CHECK (app_owns_shop(shop_id));

CREATE POLICY banners_select ON banners FOR SELECT TO authenticated
  USING (is_active OR app_is_super());
CREATE POLICY banners_write ON banners FOR ALL TO authenticated
  USING (app_is_super()) WITH CHECK (app_is_super());

CREATE POLICY orders_select ON orders FOR SELECT TO authenticated
  USING (customer_id = auth.user_id() OR app_owns_shop(shop_id));
CREATE POLICY orders_insert ON orders FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.user_id() AND status = 'pending' AND confirmed_date IS NULL);
CREATE POLICY orders_update ON orders FOR UPDATE TO authenticated
  USING (customer_id = auth.user_id() OR app_owns_shop(shop_id))
  WITH CHECK (customer_id = auth.user_id() OR app_owns_shop(shop_id));
-- ไม่มี policy DELETE: ออเดอร์ลบไม่ได้ ใช้สถานะ cancelled/rejected แทน

CREATE POLICY order_items_select ON order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id
                 AND (o.customer_id = auth.user_id() OR app_owns_shop(o.shop_id))));
CREATE POLICY order_items_insert ON order_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id
                      AND o.customer_id = auth.user_id() AND o.status = 'pending'));

CREATE POLICY messages_select ON messages FOR SELECT TO authenticated
  USING (customer_id = auth.user_id() OR app_owns_shop(shop_id));
CREATE POLICY messages_insert ON messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.user_id()
              AND ((sender_role = 'customer' AND customer_id = auth.user_id())
                OR (sender_role = 'shop' AND app_owns_shop(shop_id))));
CREATE POLICY messages_update ON messages FOR UPDATE TO authenticated
  USING (customer_id = auth.user_id() OR app_owns_shop(shop_id))
  WITH CHECK (customer_id = auth.user_id() OR app_owns_shop(shop_id));

CREATE POLICY reviews_select ON reviews FOR SELECT TO authenticated USING (true);
CREATE POLICY reviews_insert ON reviews FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.user_id()
              AND EXISTS (SELECT 1 FROM orders o WHERE o.id = reviews.order_id
                          AND o.customer_id = auth.user_id() AND o.status = 'delivered'
                          AND o.shop_id = reviews.shop_id));
CREATE POLICY reviews_update ON reviews FOR UPDATE TO authenticated
  USING (customer_id = auth.user_id()) WITH CHECK (customer_id = auth.user_id());
CREATE POLICY reviews_delete ON reviews FOR DELETE TO authenticated
  USING (customer_id = auth.user_id() OR app_is_super());

CREATE POLICY app_settings_select ON app_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY app_settings_write ON app_settings FOR ALL TO authenticated
  USING (app_is_super()) WITH CHECK (app_is_super());

-- ---------- grants ----------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION app_is_super(), app_owns_shop(uuid), app_is_my_customer(text),
                          app_auth_email(), platform_stats() TO authenticated;

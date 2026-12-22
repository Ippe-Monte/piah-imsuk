-- =====================================================================
-- เปี๊ยะอิ่มสุข (Piah Im Suk) — 0001_init
-- โครงสร้างฐานข้อมูลหลัก: โปรไฟล์ ร้านค้า สินค้า ออเดอร์ แชท รีวิว
-- ใช้กับ Neon Postgres 17 + Neon Auth (Better Auth) + Data API
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- enums ----------
DO $$ BEGIN CREATE TYPE user_role      AS ENUM ('customer','shop','super');                          EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE order_status   AS ENUM ('pending','accepted','delivered','rejected','cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE date_mode      AS ENUM ('as_requested','proposed','confirmed');              EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE discount_type  AS ENUM ('percent','amount');                                 EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_method AS ENUM ('cod','transfer');                                   EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_status AS ENUM ('unpaid','paid','refunded');                         EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE sender_role    AS ENUM ('customer','shop');                                  EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- updated_at ----------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ---------- profiles ----------
-- id = JWT "sub" ของ Neon Auth (ไม่ผูก FK กับ neon_auth.users_sync เพราะตารางนั้น sync แบบ async)
CREATE TABLE IF NOT EXISTS profiles (
  id          text PRIMARY KEY DEFAULT (auth.user_id()),
  role        user_role   NOT NULL DEFAULT 'customer',
  full_name   text        NOT NULL CHECK (length(btrim(full_name)) BETWEEN 1 AND 120),
  email       text        NOT NULL CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  phone       text        NOT NULL CHECK (phone ~ '^[0-9+\-[:space:]]{9,15}$'),
  address     text        NOT NULL DEFAULT '',
  photo_url   text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  -- สิทธิ์เจ้าของแอพสงวนไว้ที่อีเมลเดียว (ข้อกำหนดของเจ้าของแอพ)
  CONSTRAINT profiles_super_email_chk
    CHECK (role <> 'super' OR lower(email) = 'monte.ai789@gmail.com')
);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_key ON profiles (lower(email));
CREATE INDEX IF NOT EXISTS profiles_role_idx ON profiles (role);
DROP TRIGGER IF EXISTS profiles_touch ON profiles;
CREATE TRIGGER profiles_touch BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- shops ----------
CREATE TABLE IF NOT EXISTS shops (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  slug       text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  tagline    text NOT NULL DEFAULT '',
  logo_url   text,
  cover      text NOT NULL DEFAULT 'linear-gradient(135deg,#F49BBB,#B3A2E6)',
  theme      text NOT NULL DEFAULT 'pink' CHECK (theme IN ('pink','green','blue','purple','yellow')),
  phone      text NOT NULL DEFAULT '',
  address    text NOT NULL DEFAULT '',
  open_hours text NOT NULL DEFAULT '',
  -- ค่าธรรมเนียมแพลตฟอร์ม เผื่อไว้สำหรับรายได้เจ้าของแอพ (ยังไม่เปิดใช้: ค่าเริ่มต้น 0)
  platform_fee_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (platform_fee_percent BETWEEN 0 AND 100),
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shops_owner_idx  ON shops (owner_id);
CREATE INDEX IF NOT EXISTS shops_active_idx ON shops (is_active) WHERE is_active;
DROP TRIGGER IF EXISTS shops_touch ON shops;
CREATE TRIGGER shops_touch BEFORE UPDATE ON shops FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- products ----------
CREATE TABLE IF NOT EXISTS products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id     uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  category    text NOT NULL DEFAULT 'ทั่วไป',
  unit        text NOT NULL DEFAULT 'ชิ้น',
  price       numeric(10,2) NOT NULL CHECK (price > 0),
  cost        numeric(10,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  stock       integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  icon        text NOT NULL DEFAULT '🥮',
  image_url   text,
  is_active   boolean NOT NULL DEFAULT true,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_shop_idx ON products (shop_id, is_active, sort_order);
DROP TRIGGER IF EXISTS products_touch ON products;
CREATE TRIGGER products_touch BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- promotions ----------
CREATE TABLE IF NOT EXISTS promotions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id       uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  code          text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{3,24}$'),
  name          text NOT NULL,
  discount_type discount_type NOT NULL,
  value         numeric(10,2) NOT NULL CHECK (value > 0),
  min_total     numeric(10,2) NOT NULL DEFAULT 0 CHECK (min_total >= 0),
  starts_on     date NOT NULL DEFAULT current_date,
  ends_on       date,
  usage_limit   integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  used_count    integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT promotions_percent_chk CHECK (discount_type <> 'percent' OR value <= 90),
  CONSTRAINT promotions_dates_chk   CHECK (ends_on IS NULL OR ends_on >= starts_on)
);
CREATE UNIQUE INDEX IF NOT EXISTS promotions_shop_code_key ON promotions (shop_id, upper(code));
DROP TRIGGER IF EXISTS promotions_touch ON promotions;
CREATE TRIGGER promotions_touch BEFORE UPDATE ON promotions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- shop_events (แคมเปญ / เทศกาล) ----------
CREATE TABLE IF NOT EXISTS shop_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id    uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  theme      text NOT NULL DEFAULT 'pink' CHECK (theme IN ('pink','green','blue','purple','yellow')),
  starts_on  date NOT NULL,
  ends_on    date NOT NULL,
  note       text NOT NULL DEFAULT '',
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shop_events_dates_chk CHECK (ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS shop_events_shop_idx ON shop_events (shop_id, is_active);
DROP TRIGGER IF EXISTS shop_events_touch ON shop_events;
CREATE TRIGGER shop_events_touch BEFORE UPDATE ON shop_events FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- banners (โฆษณาทั้งแอพ — เจ้าของแอพเท่านั้น) ----------
CREATE TABLE IF NOT EXISTS banners (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title      text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  subtitle   text NOT NULL DEFAULT '',
  icon       text NOT NULL DEFAULT '📢',
  bg         text NOT NULL DEFAULT 'linear-gradient(135deg,#F49BBB,#B3A2E6)',
  link_url   text,
  is_active  boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  starts_on  date,
  ends_on    date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT banners_dates_chk CHECK (starts_on IS NULL OR ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS banners_active_idx ON banners (is_active, sort_order);
DROP TRIGGER IF EXISTS banners_touch ON banners;
CREATE TRIGGER banners_touch BEFORE UPDATE ON banners FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- orders ----------
CREATE SEQUENCE IF NOT EXISTS order_code_seq START 1001;
CREATE TABLE IF NOT EXISTS orders (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code           text NOT NULL UNIQUE DEFAULT ('IMS' || nextval('order_code_seq')),
  shop_id        uuid NOT NULL REFERENCES shops(id)    ON DELETE RESTRICT,
  customer_id    text NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  status         order_status NOT NULL DEFAULT 'pending',
  requested_date date NOT NULL,
  confirmed_date date,
  date_mode      date_mode,
  subtotal       numeric(12,2) NOT NULL CHECK (subtotal     >= 0),
  discount       numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount     >= 0),
  delivery_fee   numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total          numeric(12,2) NOT NULL CHECK (total        >= 0),
  promo_code     text,
  note           text NOT NULL DEFAULT '',
  reject_reason  text NOT NULL DEFAULT '',
  payment_method payment_method NOT NULL DEFAULT 'cod',
  payment_status payment_status NOT NULL DEFAULT 'unpaid',
  placed_at      timestamptz NOT NULL DEFAULT now(),
  accepted_at    timestamptz,
  delivered_at   timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_total_chk     CHECK (total = subtotal - discount + delivery_fee),
  CONSTRAINT orders_discount_chk  CHECK (discount <= subtotal),
  -- รับออเดอร์แล้วต้องมีวันจัดส่งเสมอ
  CONSTRAINT orders_accepted_chk  CHECK (status NOT IN ('accepted','delivered') OR confirmed_date IS NOT NULL),
  CONSTRAINT orders_delivered_chk CHECK (status <> 'delivered' OR delivered_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS orders_shop_queue_idx ON orders (shop_id, status, placed_at);
CREATE INDEX IF NOT EXISTS orders_customer_idx   ON orders (customer_id, placed_at DESC);
CREATE INDEX IF NOT EXISTS orders_calendar_idx   ON orders (shop_id, confirmed_date) WHERE confirmed_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_report_idx     ON orders (shop_id, delivered_at)   WHERE status = 'delivered';
DROP TRIGGER IF EXISTS orders_touch ON orders;
CREATE TRIGGER orders_touch BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- order_items (เก็บชื่อ/ราคา/ต้นทุน ณ วันสั่ง ไม่อ้างอิงราคาปัจจุบัน) ----------
CREATE TABLE IF NOT EXISTS order_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   uuid NOT NULL REFERENCES orders(id)   ON DELETE CASCADE,
  product_id uuid          REFERENCES products(id) ON DELETE SET NULL,
  name       text NOT NULL,
  icon       text NOT NULL DEFAULT '🥮',
  unit       text NOT NULL DEFAULT 'ชิ้น',
  qty        integer       NOT NULL CHECK (qty > 0),
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  unit_cost  numeric(10,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  line_total numeric(12,2) GENERATED ALWAYS AS (unit_price * qty) STORED
);
CREATE INDEX IF NOT EXISTS order_items_order_idx   ON order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_product_idx ON order_items (product_id);

-- ---------- messages ----------
CREATE TABLE IF NOT EXISTS messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id     uuid NOT NULL REFERENCES shops(id)    ON DELETE CASCADE,
  customer_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  order_id    uuid          REFERENCES orders(id)   ON DELETE SET NULL,
  sender_role sender_role NOT NULL,
  sender_id   text NOT NULL,
  body        text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 2000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  read_at     timestamptz
);
CREATE INDEX IF NOT EXISTS messages_thread_idx ON messages (shop_id, customer_id, created_at);
CREATE INDEX IF NOT EXISTS messages_unread_idx ON messages (shop_id, customer_id) WHERE read_at IS NULL;

-- ---------- reviews ----------
CREATE TABLE IF NOT EXISTS reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  shop_id     uuid NOT NULL REFERENCES shops(id)    ON DELETE CASCADE,
  customer_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating      smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_shop_idx ON reviews (shop_id, created_at DESC);
DROP TRIGGER IF EXISTS reviews_touch ON reviews;
CREATE TRIGGER reviews_touch BEFORE UPDATE ON reviews FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- app_settings ----------
CREATE TABLE IF NOT EXISTS app_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS app_settings_touch ON app_settings;
CREATE TRIGGER app_settings_touch BEFORE UPDATE ON app_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- ยอดรวมต้องตรงกับรายการสินค้า ตอนออกจากสถานะ pending ----------
CREATE OR REPLACE FUNCTION orders_check_totals() RETURNS trigger
LANGUAGE plpgsql AS $fn$
DECLARE v_sum numeric(12,2);
BEGIN
  IF NEW.status <> 'pending' AND OLD.status = 'pending' THEN
    SELECT COALESCE(sum(line_total), 0) INTO v_sum FROM order_items WHERE order_id = NEW.id;
    IF v_sum = 0 THEN
      RAISE EXCEPTION 'ออเดอร์นี้ยังไม่มีรายการสินค้า';
    END IF;
    IF v_sum <> NEW.subtotal THEN
      RAISE EXCEPTION 'ยอดรวม (%) ไม่ตรงกับผลรวมรายการสินค้า (%)', NEW.subtotal, v_sum;
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS orders_check_totals_trg ON orders;
CREATE TRIGGER orders_check_totals_trg BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_check_totals();

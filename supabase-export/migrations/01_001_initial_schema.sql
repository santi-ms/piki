
-- ============================================================
-- PIKI - Initial Schema
-- Multi-category delivery platform for Obera, Misiones
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('customer', 'business', 'rider', 'admin');
CREATE TYPE business_status AS ENUM ('pending_approval', 'active', 'suspended', 'rejected');
CREATE TYPE rider_status AS ENUM ('pending_approval', 'active', 'suspended', 'rejected');
CREATE TYPE rider_availability AS ENUM ('offline', 'online', 'on_delivery');
CREATE TYPE order_status AS ENUM (
  'pending_payment',
  'pending_business',
  'rejected_by_business',
  'preparing',
  'ready_for_pickup',
  'awaiting_rider',
  'picked_up',
  'in_transit',
  'delivered',
  'cancelled'
);
CREATE TYPE payment_method AS ENUM ('mercadopago', 'cash');
CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');
CREATE TYPE vehicle_type AS ENUM ('moto', 'auto', 'bicicleta', 'a_pie');
CREATE TYPE coupon_type AS ENUM ('percentage', 'fixed_amount', 'free_delivery');

-- ============================================================
-- PROFILES (extends auth.users)
-- ============================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'customer',
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON profiles(role);

-- ============================================================
-- ADDRESSES (customer saved addresses)
-- ============================================================

CREATE TABLE addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL, -- "Casa", "Trabajo", etc
  street TEXT NOT NULL,
  number TEXT,
  apartment TEXT,
  neighborhood TEXT,
  city TEXT NOT NULL DEFAULT 'Oberá',
  province TEXT NOT NULL DEFAULT 'Misiones',
  reference TEXT, -- "Casa portón rojo, al lado del kiosco"
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_addresses_user_id ON addresses(user_id);
CREATE INDEX idx_addresses_location ON addresses USING GIST(location);

-- ============================================================
-- CATEGORIES (Comida, Farmacia, Super, etc.)
-- ============================================================

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  icon TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- BUSINESSES
-- ============================================================

CREATE TABLE businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  street TEXT NOT NULL,
  number TEXT,
  neighborhood TEXT,
  city TEXT NOT NULL DEFAULT 'Oberá',
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  status business_status NOT NULL DEFAULT 'pending_approval',
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 20.00, -- %
  min_order_amount NUMERIC(10,2) DEFAULT 0,
  avg_prep_time_minutes INTEGER DEFAULT 30,
  rating_avg NUMERIC(3,2),
  rating_count INTEGER NOT NULL DEFAULT 0,
  is_open_now BOOLEAN NOT NULL DEFAULT FALSE,
  accepts_scheduled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_businesses_owner_id ON businesses(owner_id);
CREATE INDEX idx_businesses_category_id ON businesses(category_id);
CREATE INDEX idx_businesses_status ON businesses(status);
CREATE INDEX idx_businesses_location ON businesses USING GIST(location);

-- ============================================================
-- BUSINESS HOURS
-- ============================================================

CREATE TABLE business_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday
  opens_at TIME NOT NULL,
  closes_at TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_business_hours_business_id ON business_hours(business_id);

-- ============================================================
-- PRODUCT CATEGORIES (per-business: Pizzas, Empanadas, etc.)
-- ============================================================

CREATE TABLE product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_categories_business_id ON product_categories(business_id);

-- ============================================================
-- PRODUCTS
-- ============================================================

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  image_url TEXT,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_business_id ON products(business_id);
CREATE INDEX idx_products_category_id ON products(product_category_id);

-- ============================================================
-- RIDERS
-- ============================================================

CREATE TABLE riders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  dni TEXT UNIQUE NOT NULL,
  vehicle_type vehicle_type NOT NULL,
  vehicle_plate TEXT,
  license_url TEXT,
  dni_front_url TEXT,
  dni_back_url TEXT,
  vehicle_photo_url TEXT,
  status rider_status NOT NULL DEFAULT 'pending_approval',
  availability rider_availability NOT NULL DEFAULT 'offline',
  current_location GEOGRAPHY(POINT, 4326),
  last_location_update TIMESTAMPTZ,
  rating_avg NUMERIC(3,2),
  rating_count INTEGER NOT NULL DEFAULT 0,
  total_deliveries INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_riders_status ON riders(status);
CREATE INDEX idx_riders_availability ON riders(availability);
CREATE INDEX idx_riders_location ON riders USING GIST(current_location);

-- ============================================================
-- COUPONS
-- ============================================================

CREATE TABLE coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  type coupon_type NOT NULL,
  value NUMERIC(10,2) NOT NULL,
  min_order_amount NUMERIC(10,2) DEFAULT 0,
  max_discount NUMERIC(10,2),
  max_uses INTEGER,
  max_uses_per_user INTEGER DEFAULT 1,
  uses_count INTEGER NOT NULL DEFAULT 0,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coupons_code ON coupons(code);
CREATE INDEX idx_coupons_active ON coupons(is_active);

-- ============================================================
-- ORDERS
-- ============================================================

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number SERIAL UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES profiles(id),
  business_id UUID NOT NULL REFERENCES businesses(id),
  rider_id UUID REFERENCES riders(id),
  delivery_address_id UUID NOT NULL REFERENCES addresses(id),

  -- Snapshot of address at order time (in case user deletes it)
  delivery_address_snapshot JSONB NOT NULL,

  -- Money
  subtotal NUMERIC(10,2) NOT NULL,
  delivery_fee NUMERIC(10,2) NOT NULL,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL,
  coupon_id UUID REFERENCES coupons(id),
  commission_amount NUMERIC(10,2) NOT NULL, -- platform commission
  business_payout NUMERIC(10,2) NOT NULL,   -- subtotal - commission

  -- Distance
  distance_km NUMERIC(5,2),

  -- Status & payment
  status order_status NOT NULL DEFAULT 'pending_payment',
  payment_method payment_method NOT NULL,
  payment_status payment_status NOT NULL DEFAULT 'pending',
  mercadopago_payment_id TEXT,
  cash_change_for NUMERIC(10,2), -- "abona con $20000"

  -- Notes
  customer_notes TEXT,
  rejection_reason TEXT,

  -- Scheduling
  is_scheduled BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_for TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  ready_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_business_id ON orders(business_id);
CREATE INDEX idx_orders_rider_id ON orders(rider_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);

-- ============================================================
-- ORDER ITEMS
-- ============================================================

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_image_url TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- ============================================================
-- RATINGS
-- ============================================================

CREATE TABLE ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id),
  business_id UUID NOT NULL REFERENCES businesses(id),
  rider_id UUID REFERENCES riders(id),
  business_stars INTEGER CHECK (business_stars BETWEEN 1 AND 5),
  business_comment TEXT,
  rider_stars INTEGER CHECK (rider_stars BETWEEN 1 AND 5),
  rider_comment TEXT,
  rider_customer_thumbs_up BOOLEAN, -- rider rates customer
  rider_customer_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ratings_business_id ON ratings(business_id);
CREATE INDEX idx_ratings_rider_id ON ratings(rider_id);

-- ============================================================
-- COUPON USAGES
-- ============================================================

CREATE TABLE coupon_usages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES coupons(id),
  user_id UUID NOT NULL REFERENCES profiles(id),
  order_id UUID UNIQUE NOT NULL REFERENCES orders(id),
  discount_applied NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coupon_usages_coupon_id ON coupon_usages(coupon_id);
CREATE INDEX idx_coupon_usages_user_id ON coupon_usages(user_id);

-- ============================================================
-- PLATFORM SETTINGS
-- ============================================================

CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES profiles(id)
);

INSERT INTO platform_settings (key, value, description) VALUES
  ('delivery_fee_base', '2000', 'Tarifa base de envío en ARS'),
  ('delivery_fee_per_km', '500', 'Costo adicional por km en ARS'),
  ('delivery_fee_base_radius_km', '2', 'Km incluidos en la tarifa base'),
  ('default_commission_rate', '20', 'Comisión por defecto al comercio (%)'),
  ('city_name', '"Oberá"', 'Ciudad operativa'),
  ('city_center_location', '{"lat": -27.4878, "lng": -55.1199}', 'Centro de la ciudad'),
  ('service_radius_km', '15', 'Radio de servicio desde el centro');

-- ============================================================
-- CHAT MESSAGES (support chat)
-- ============================================================

CREATE TABLE chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id),
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  content TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_messages_conversation_id ON chat_messages(conversation_id);

-- ============================================================
-- FAVORITES
-- ============================================================

CREATE TABLE favorites (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, business_id)
);

-- ============================================================
-- TRIGGERS: updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at_profiles BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at_businesses BEFORE UPDATE ON businesses FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at_products BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at_riders BEFORE UPDATE ON riders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at_orders BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- TRIGGER: create profile on user signup
-- ============================================================

CREATE OR REPLACE FUNCTION handle_new_user() RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuario'),
    NEW.raw_user_meta_data->>'phone',
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'customer')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- SEED: Default categories
-- ============================================================

INSERT INTO categories (slug, name, icon, display_order) VALUES
  ('comida', 'Comida', 'utensils', 1),
  ('farmacia', 'Farmacia', 'pill', 2),
  ('super', 'Supermercado', 'shopping-cart', 3),
  ('bebidas', 'Bebidas', 'wine', 4),
  ('mascotas', 'Mascotas', 'dog', 5),
  ('floreria', 'Florería', 'flower', 6),
  ('regalos', 'Regalos', 'gift', 7),
  ('otros', 'Otros', 'package', 8);

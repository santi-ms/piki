
-- ============================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE riders ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_usages ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;

-- Helper function: is user admin?
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Helper function: get user role
CREATE OR REPLACE FUNCTION my_role() RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- ============================================================
-- PROFILES
-- ============================================================
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT
  USING (auth.uid() = id OR is_admin());

CREATE POLICY "profiles_select_public_basic" ON profiles FOR SELECT
  USING (true); -- name/avatar visible to all (for showing rider/customer name on orders)

CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- ============================================================
-- ADDRESSES
-- ============================================================
CREATE POLICY "addresses_owner_all" ON addresses FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "addresses_admin_all" ON addresses FOR ALL
  USING (is_admin());

-- ============================================================
-- CATEGORIES (public read)
-- ============================================================
CREATE POLICY "categories_public_read" ON categories FOR SELECT USING (true);
CREATE POLICY "categories_admin_write" ON categories FOR ALL USING (is_admin());

-- ============================================================
-- BUSINESSES
-- ============================================================
CREATE POLICY "businesses_public_read_active" ON businesses FOR SELECT
  USING (status = 'active' OR owner_id = auth.uid() OR is_admin());

CREATE POLICY "businesses_owner_update" ON businesses FOR UPDATE
  USING (owner_id = auth.uid());

CREATE POLICY "businesses_owner_insert" ON businesses FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "businesses_admin_all" ON businesses FOR ALL USING (is_admin());

-- ============================================================
-- BUSINESS HOURS
-- ============================================================
CREATE POLICY "business_hours_public_read" ON business_hours FOR SELECT USING (true);

CREATE POLICY "business_hours_owner_write" ON business_hours FOR ALL
  USING (
    business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid())
  );

CREATE POLICY "business_hours_admin_all" ON business_hours FOR ALL USING (is_admin());

-- ============================================================
-- PRODUCT CATEGORIES
-- ============================================================
CREATE POLICY "product_categories_public_read" ON product_categories FOR SELECT USING (true);

CREATE POLICY "product_categories_owner_write" ON product_categories FOR ALL
  USING (
    business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid())
  );

CREATE POLICY "product_categories_admin_all" ON product_categories FOR ALL USING (is_admin());

-- ============================================================
-- PRODUCTS
-- ============================================================
CREATE POLICY "products_public_read" ON products FOR SELECT USING (true);

CREATE POLICY "products_owner_write" ON products FOR ALL
  USING (
    business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid())
  );

CREATE POLICY "products_admin_all" ON products FOR ALL USING (is_admin());

-- ============================================================
-- RIDERS
-- ============================================================
CREATE POLICY "riders_own_select" ON riders FOR SELECT
  USING (user_id = auth.uid() OR is_admin());

CREATE POLICY "riders_basic_read" ON riders FOR SELECT
  USING (true); -- needed so customers can see assigned rider info

CREATE POLICY "riders_own_update" ON riders FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "riders_own_insert" ON riders FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "riders_admin_all" ON riders FOR ALL USING (is_admin());

-- ============================================================
-- COUPONS
-- ============================================================
CREATE POLICY "coupons_public_read_active" ON coupons FOR SELECT
  USING (is_active = true);

CREATE POLICY "coupons_admin_all" ON coupons FOR ALL USING (is_admin());

-- ============================================================
-- ORDERS
-- ============================================================
CREATE POLICY "orders_customer_select" ON orders FOR SELECT
  USING (customer_id = auth.uid());

CREATE POLICY "orders_business_select" ON orders FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid()));

CREATE POLICY "orders_rider_select" ON orders FOR SELECT
  USING (
    rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid())
    OR (rider_id IS NULL AND status = 'awaiting_rider')
  );

CREATE POLICY "orders_customer_insert" ON orders FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "orders_customer_update" ON orders FOR UPDATE
  USING (customer_id = auth.uid());

CREATE POLICY "orders_business_update" ON orders FOR UPDATE
  USING (business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid()));

CREATE POLICY "orders_rider_update" ON orders FOR UPDATE
  USING (rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid()));

CREATE POLICY "orders_admin_all" ON orders FOR ALL USING (is_admin());

-- ============================================================
-- ORDER ITEMS
-- ============================================================
CREATE POLICY "order_items_via_order" ON order_items FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE
        customer_id = auth.uid()
        OR business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid())
        OR rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "order_items_insert_own_order" ON order_items FOR INSERT
  WITH CHECK (
    order_id IN (SELECT id FROM orders WHERE customer_id = auth.uid())
  );

CREATE POLICY "order_items_admin_all" ON order_items FOR ALL USING (is_admin());

-- ============================================================
-- RATINGS
-- ============================================================
CREATE POLICY "ratings_public_read" ON ratings FOR SELECT USING (true);

CREATE POLICY "ratings_customer_insert" ON ratings FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "ratings_rider_update_own" ON ratings FOR UPDATE
  USING (rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid()));

CREATE POLICY "ratings_admin_all" ON ratings FOR ALL USING (is_admin());

-- ============================================================
-- COUPON USAGES
-- ============================================================
CREATE POLICY "coupon_usages_own_select" ON coupon_usages FOR SELECT
  USING (user_id = auth.uid() OR is_admin());

CREATE POLICY "coupon_usages_own_insert" ON coupon_usages FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "coupon_usages_admin_all" ON coupon_usages FOR ALL USING (is_admin());

-- ============================================================
-- PLATFORM SETTINGS
-- ============================================================
CREATE POLICY "settings_public_read" ON platform_settings FOR SELECT USING (true);
CREATE POLICY "settings_admin_write" ON platform_settings FOR ALL USING (is_admin());

-- ============================================================
-- CHAT
-- ============================================================
CREATE POLICY "chat_conversations_own" ON chat_conversations FOR ALL
  USING (user_id = auth.uid() OR is_admin());

CREATE POLICY "chat_messages_own" ON chat_messages FOR ALL
  USING (
    conversation_id IN (
      SELECT id FROM chat_conversations WHERE user_id = auth.uid()
    ) OR is_admin()
  );

-- ============================================================
-- FAVORITES
-- ============================================================
CREATE POLICY "favorites_own" ON favorites FOR ALL USING (user_id = auth.uid());

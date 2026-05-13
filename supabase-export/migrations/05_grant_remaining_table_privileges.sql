
GRANT SELECT ON public.riders TO anon, authenticated;
GRANT INSERT, UPDATE ON public.riders TO authenticated;

GRANT SELECT ON public.ratings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ratings TO authenticated;

GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;

GRANT SELECT ON public.coupons TO anon, authenticated;
GRANT SELECT, INSERT ON public.coupon_usages TO authenticated;

GRANT SELECT ON public.platform_settings TO anon, authenticated;

GRANT SELECT, INSERT ON public.chat_conversations TO authenticated;
GRANT SELECT, INSERT ON public.chat_messages TO authenticated;

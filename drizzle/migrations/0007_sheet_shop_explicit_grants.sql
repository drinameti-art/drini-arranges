REVOKE ALL ON public.user_roles FROM anon,authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
REVOKE ALL ON public.shop_purchases FROM anon,authenticated;
GRANT SELECT ON public.shop_purchases TO authenticated;
REVOKE ALL ON public.shop_checkouts,public.shop_price_catalog FROM anon,authenticated;
REVOKE ALL ON public.shop_products FROM anon,authenticated;
GRANT SELECT ON public.shop_products TO anon,authenticated;
GRANT INSERT,UPDATE ON public.shop_products TO authenticated;

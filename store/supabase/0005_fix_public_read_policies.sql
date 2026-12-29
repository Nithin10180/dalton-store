-- Separate public active-row SELECT policies from authenticated admin SELECT policies
-- so anon never needs EXECUTE privilege on public.is_admin(uuid).
DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products FOR SELECT USING (active = TRUE);
CREATE POLICY products_admin_read ON public.products FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS variants_public_read ON public.product_variants;
CREATE POLICY variants_public_read ON public.product_variants FOR SELECT USING (active = TRUE);
CREATE POLICY variants_admin_read ON public.product_variants FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS pincodes_public_read ON public.serviceable_pincodes;
CREATE POLICY pincodes_public_read ON public.serviceable_pincodes FOR SELECT USING (active = TRUE);
CREATE POLICY pincodes_admin_read ON public.serviceable_pincodes FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS coupons_public_read ON public.coupons;
CREATE POLICY coupons_public_read ON public.coupons FOR SELECT USING (active = TRUE);
CREATE POLICY coupons_admin_read ON public.coupons FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS reviews_public_read ON public.reviews;
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT USING (moderation_status = 'published');
CREATE POLICY reviews_owner_admin_read ON public.reviews FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

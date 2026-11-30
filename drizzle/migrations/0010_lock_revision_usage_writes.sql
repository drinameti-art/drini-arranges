REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.revision_usage FROM authenticated, anon;
REVOKE ALL ON public.revision_usage FROM anon;
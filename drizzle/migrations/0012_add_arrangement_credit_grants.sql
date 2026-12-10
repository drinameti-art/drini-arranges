CREATE TABLE public.arrangement_credit_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('production', 'sandbox')),
  source_id text NOT NULL,
  plan text NOT NULL CHECK (plan IN ('pro', 'studio')),
  credits integer NOT NULL CHECK (credits > 0),
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (environment, source_id)
);

GRANT SELECT ON public.arrangement_credit_grants TO authenticated;
GRANT ALL ON public.arrangement_credit_grants TO service_role;
REVOKE INSERT, UPDATE, DELETE ON public.arrangement_credit_grants FROM anon, authenticated;

ALTER TABLE public.arrangement_credit_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY arrangement_credit_grants_select_own
ON public.arrangement_credit_grants
FOR SELECT
TO authenticated
USING (user_id = (select auth.uid()));

CREATE INDEX arrangement_credit_grants_user_environment_expires_idx
ON public.arrangement_credit_grants (user_id, environment, expires_at);

ALTER TABLE public.arrangement_usage
ADD COLUMN grant_id uuid NULL REFERENCES public.arrangement_credit_grants(id) ON DELETE SET NULL;

CREATE INDEX arrangement_usage_grant_id_idx
ON public.arrangement_usage (grant_id);
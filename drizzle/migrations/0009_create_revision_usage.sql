CREATE TABLE public.revision_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  arrangement_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('chat','fix')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX revision_usage_user_arrangement_kind_idx ON public.revision_usage (user_id, arrangement_id, kind);
GRANT SELECT ON public.revision_usage TO authenticated;
GRANT ALL ON public.revision_usage TO service_role;
ALTER TABLE public.revision_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY revision_usage_select_own ON public.revision_usage
FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
-- Only the signed Edge Function accesses these encrypted records.
CREATE TABLE IF NOT EXISTS public.raport_owner_vault (
  username text PRIMARY KEY CHECK (username IN ('lionxmumtaz','liyazsyarifuddin')),
  document text NOT NULL CHECK (length(document) <= 18000),
  version integer NOT NULL CHECK (version > 0)
);
ALTER TABLE public.raport_owner_vault ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.raport_owner_vault FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.raport_owner_vault TO service_role;

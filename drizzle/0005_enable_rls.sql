-- Supabase exposes every table in the "public" schema through its REST API
-- (PostgREST) to anyone holding the project's anon key. Laurin never uses that
-- API: the server connects straight to Postgres as the table owner, and table
-- owners bypass Row-Level Security. Enabling RLS with no policies therefore
-- locks the REST API out completely while the app keeps full access.
--
-- The loop covers every current table in "public" instead of a hard-coded
-- list, so nothing is missed. Tables created by later migrations must enable
-- RLS themselves.
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target.tablename);
  END LOOP;
END
$$;

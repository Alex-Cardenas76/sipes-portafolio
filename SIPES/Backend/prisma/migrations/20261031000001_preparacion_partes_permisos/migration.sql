ALTER TABLE public."PreparacionParte" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."PreparacionParte" TO sipes_app;
CREATE POLICY sipes_app_select ON public."PreparacionParte" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."PreparacionParte" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."PreparacionParte" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);
CREATE POLICY sipes_app_delete ON public."PreparacionParte" FOR DELETE TO sipes_app USING (true);
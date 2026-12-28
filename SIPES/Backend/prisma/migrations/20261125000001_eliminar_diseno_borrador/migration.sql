DO $$
DECLARE
  tabla TEXT;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['DisenoVersion', 'ConfiguracionDiseno', 'ValorConfiguracionDiseno']
  LOOP
    EXECUTE format('GRANT DELETE ON TABLE public.%I TO sipes_app', tabla);
    EXECUTE format('CREATE POLICY sipes_app_delete ON public.%I FOR DELETE TO sipes_app USING (true)', tabla);
  END LOOP;
END;
$$;

GRANT DELETE ON TABLE public."Diseno" TO sipes_app;
CREATE POLICY sipes_app_delete ON public."Diseno" FOR DELETE TO sipes_app
USING (NOT EXISTS (SELECT 1 FROM public."Prenda" p WHERE p."disenoId" = "Diseno".id));

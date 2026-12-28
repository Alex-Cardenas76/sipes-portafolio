BEGIN;

DO $$
DECLARE
  v_tabla text;
  v_operacion text;
  v_permisos jsonb := jsonb_build_object(
    'Proforma', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'ProformaItem', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Pago', ARRAY['INSERT'],
    'DatosEntrega', ARRAY['INSERT', 'UPDATE'],
    'PreparacionProduccion', ARRAY['INSERT', 'UPDATE'],
    'PreparacionProduccionDetalle', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'ControlProduccion', ARRAY['INSERT', 'UPDATE'],
    'Nesting', ARRAY['INSERT', 'UPDATE'],
    'NestingParte', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Notificacion', ARRAY['INSERT', 'UPDATE'],
    'SolicitudCambio', ARRAY['INSERT', 'UPDATE']
  );
BEGIN
  FOR v_tabla IN SELECT jsonb_object_keys(v_permisos) LOOP
    FOR v_operacion IN SELECT jsonb_array_elements_text(v_permisos -> v_tabla) LOOP
      EXECUTE format('GRANT %s ON TABLE public.%I TO sipes_app', v_operacion, v_tabla);

      IF v_operacion = 'INSERT' THEN
        EXECUTE format(
          'CREATE POLICY sipes_app_insert ON public.%I FOR INSERT TO sipes_app WITH CHECK (true)',
          v_tabla
        );
      ELSIF v_operacion = 'UPDATE' THEN
        EXECUTE format(
          'CREATE POLICY sipes_app_update ON public.%I FOR UPDATE TO sipes_app USING (true) WITH CHECK (true)',
          v_tabla
        );
      ELSE
        EXECUTE format(
          'CREATE POLICY sipes_app_delete ON public.%I FOR DELETE TO sipes_app USING (true)',
          v_tabla
        );
      END IF;
    END LOOP;
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION sipes_intentar_cierre_comercial(TEXT) TO sipes_app;

COMMIT;

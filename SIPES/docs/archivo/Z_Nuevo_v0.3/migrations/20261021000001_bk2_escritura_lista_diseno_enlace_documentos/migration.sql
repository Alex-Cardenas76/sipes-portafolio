BEGIN;

DO $$
DECLARE
  v_tabla text;
  v_operacion text;
  v_permisos jsonb := jsonb_build_object(
    'Grupo', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Participante', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Prenda', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'ExcepcionPrenda', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Personalizacion', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Diseno', ARRAY['INSERT', 'UPDATE'],
    'ConfiguracionDiseno', ARRAY['INSERT', 'UPDATE'],
    'ValorConfiguracionDiseno', ARRAY['INSERT', 'UPDATE'],
    'DisenoTipoProducto', ARRAY['INSERT', 'DELETE'],
    'DisenoVersion', ARRAY['INSERT', 'UPDATE'],
    'ColorPedido', ARRAY['INSERT', 'UPDATE'],
    'DisenoVersionColor', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'EnlaceClientePedido', ARRAY['INSERT', 'UPDATE'],
    'DocumentoFuentePedido', ARRAY['INSERT'],
    'RegistroCambio', ARRAY['INSERT']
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

GRANT EXECUTE ON FUNCTION sipes_bloque_cerrado(TEXT, "TipoBloque") TO sipes_app;
GRANT EXECUTE ON FUNCTION sipes_es_version_vigente_bloque(TEXT, "TipoBloque", TEXT) TO sipes_app;
GRANT EXECUTE ON FUNCTION sipes_pedido_bloquea_edicion(TEXT) TO sipes_app;
GRANT EXECUTE ON FUNCTION sipes_validar_rol(TEXT, "RolUsuario"[]) TO sipes_app;

COMMIT;

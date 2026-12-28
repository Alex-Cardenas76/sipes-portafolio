BEGIN;

-- Rol exclusivamente interno del backend. El JWT lo valida NestJS; esta
-- política permite leer todas las filas solo a quien reciba este rol.
-- No se concede LOGIN ni membresía a anon, authenticated o service_role.
GRANT USAGE ON SCHEMA public TO sipes_app;

DO $$
DECLARE
  v_tabla text;
  v_tablas text[] := ARRAY[
    'Usuario', 'Cliente', 'ClienteContacto', 'Pedido',
    'BloquePedido', 'VersionBloque', 'AcuseVersionBloque',
    'TipoProducto', 'TallaCatalogo', 'Atributo', 'ValorAtributo',
    'UbicacionPersonalizacion', 'UbicacionTipoProducto',
    'Grupo', 'Participante', 'Prenda', 'Diseno',
    'ConfiguracionDiseno', 'ValorConfiguracionDiseno', 'DisenoVersion',
    'DisenoTipoProducto', 'ColorPedido', 'DisenoVersionColor',
    'ExcepcionPrenda', 'Personalizacion', 'Tarifa',
    'Proforma', 'ProformaItem', 'Pago', 'DatosEntrega',
    'EnlaceClientePedido', 'DocumentoFuentePedido',
    'PreparacionProduccion', 'PreparacionProduccionDetalle',
    'ControlProduccion', 'Notificacion', 'Nesting',
    'NestingParte', 'RegistroCambio', 'SolicitudCambio'
  ];
BEGIN
  IF array_length(v_tablas, 1) <> 40 THEN
    RAISE EXCEPTION 'Se esperaban exactamente 40 tablas de SIPES';
  END IF;

  FOREACH v_tabla IN ARRAY v_tablas LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = v_tabla
        AND c.relkind IN ('r', 'p') AND c.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'Falta la tabla SIPES con RLS: %', v_tabla;
    END IF;

    EXECUTE format('GRANT SELECT ON TABLE public.%I TO sipes_app', v_tabla);
    EXECUTE format(
      'CREATE POLICY sipes_app_select ON public.%I FOR SELECT TO sipes_app USING (true)',
      v_tabla
    );
  END LOOP;
END $$;

-- Ningún permiso INSERT/UPDATE/DELETE ni EXECUTE se concede aquí. Las
-- operaciones mutantes necesitan una migración específica y pruebas de rol.
COMMIT;

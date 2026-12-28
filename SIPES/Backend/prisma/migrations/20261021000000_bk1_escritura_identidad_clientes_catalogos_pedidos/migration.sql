BEGIN;

CREATE OR REPLACE FUNCTION sipes_crear_bloques_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO "BloquePedido" (id, "pedidoId", tipo) VALUES
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'DISENO'),
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'LISTA'),
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'COMERCIAL');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_crear_bloques_pedido
AFTER INSERT ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_crear_bloques_pedido();

CREATE OR REPLACE FUNCTION sipes_avanzar_estado_pedido(
  p_pedido_id TEXT,
  p_nuevo_estado "EstadoPedido",
  p_usuario_id TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_roles "RolUsuario"[];
BEGIN
  v_roles := CASE
    WHEN p_nuevo_estado IN ('EN_CONFIGURACION', 'EN_RECOLECCION', 'EN_REVISION', 'EN_DISENO')
      THEN ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado = 'COLA_PRODUCCION'
      THEN ARRAY['DISENO', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA')
      THEN ARRAY['OPERARIO_PRODUCCION', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado = 'ENTREGADO'
      THEN ARRAY['DESPACHO']::"RolUsuario"[]
    ELSE NULL
  END;

  IF v_roles IS NULL THEN
    RAISE EXCEPTION 'El estado % no se alcanza mediante esta operación', p_nuevo_estado;
  END IF;
  IF NOT sipes_validar_rol(p_usuario_id, v_roles) THEN
    RAISE EXCEPTION 'Usuario no autorizado para pasar el pedido a %', p_nuevo_estado;
  END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado IS NULL THEN
    RAISE EXCEPTION 'Pedido inexistente';
  END IF;

  IF p_nuevo_estado = 'ENTREGADO' THEN
    UPDATE "Pedido"
    SET estado = p_nuevo_estado, "entregadoPorId" = p_usuario_id,
        "entregadoEn" = CURRENT_TIMESTAMP, "actualizadoEn" = CURRENT_TIMESTAMP
    WHERE id = p_pedido_id;
  ELSE
    UPDATE "Pedido"
    SET estado = p_nuevo_estado, "actualizadoEn" = CURRENT_TIMESTAMP
    WHERE id = p_pedido_id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION sipes_crear_bloques_pedido() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION sipes_avanzar_estado_pedido(TEXT, "EstadoPedido", TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION sipes_avanzar_estado_pedido(TEXT, "EstadoPedido", TEXT) TO sipes_app;
GRANT EXECUTE ON FUNCTION sipes_cerrar_bloque(TEXT, "TipoBloque", "CanalCierre", TEXT, TEXT, JSONB, TEXT) TO sipes_app;
GRANT EXECUTE ON FUNCTION sipes_cancelar_pedido(TEXT, TEXT, TEXT) TO sipes_app;
GRANT EXECUTE ON FUNCTION sipes_reabrir_bloque(TEXT, "TipoBloque", TEXT, TEXT) TO sipes_app;

DO $$
DECLARE
  v_tabla text;
  v_operacion text;
  v_permisos jsonb := jsonb_build_object(
    'Usuario', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'Cliente', ARRAY['INSERT', 'UPDATE', 'DELETE'],
    'ClienteContacto', ARRAY['INSERT', 'UPDATE'],
    'Pedido', ARRAY['INSERT'],
    'TipoProducto', ARRAY['INSERT', 'UPDATE'],
    'TallaCatalogo', ARRAY['INSERT', 'UPDATE'],
    'Atributo', ARRAY['INSERT', 'UPDATE'],
    'ValorAtributo', ARRAY['INSERT', 'UPDATE'],
    'UbicacionPersonalizacion', ARRAY['INSERT', 'UPDATE'],
    'UbicacionTipoProducto', ARRAY['INSERT', 'DELETE'],
    'Tarifa', ARRAY['INSERT', 'UPDATE'],
    'AcuseVersionBloque', ARRAY['INSERT']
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

GRANT UPDATE ("contactoClienteId", "responsableInternoId", "fechaCompromiso", observaciones, "actualizadoEn")
  ON TABLE public."Pedido" TO sipes_app;
CREATE POLICY sipes_app_update ON public."Pedido" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);

COMMIT;

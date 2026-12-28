CREATE OR REPLACE FUNCTION public.sipes_proteger_datos_bloque()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  r JSONB;
  v_pedido TEXT;
  v_tipo "TipoBloque";
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;

  IF TG_TABLE_NAME = 'Grupo' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Participante' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Grupo" WHERE id = r->>'grupoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Prenda' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Grupo" WHERE id = r->>'grupoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME IN ('ExcepcionPrenda', 'Personalizacion') THEN
    SELECT g."pedidoId" INTO v_pedido
    FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
    WHERE p.id = r->>'prendaId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Diseno' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ConfiguracionDiseno' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ValorConfiguracionDiseno' THEN
    SELECT d."pedidoId" INTO v_pedido
    FROM "ConfiguracionDiseno" cd JOIN "Diseno" d ON d.id = cd."disenoId"
    WHERE cd.id = r->>'configuracionDisenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoVersion' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoTipoProducto' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoVersionColor' THEN
    SELECT d."pedidoId" INTO v_pedido
    FROM "DisenoVersion" dv JOIN "Diseno" d ON d.id = dv."disenoId"
    WHERE dv.id = r->>'disenoVersionId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ColorPedido' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'DISENO';
  END IF;

  IF v_pedido IS NULL THEN
    RAISE EXCEPTION 'No se pudo resolver el pedido para proteger %', TG_TABLE_NAME;
  END IF;
  -- Todas las mutaciones del pedido toman el mismo candado que cierre/reapertura.
  -- Así una escritura que empezó antes no puede confirmar después de un snapshot.
  PERFORM 1 FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF sipes_pedido_bloquea_edicion(v_pedido) THEN
    RAISE EXCEPTION 'No se permiten cambios desde EN_PRODUCCION ni en estados terminales';
  END IF;
  IF sipes_bloque_cerrado(v_pedido, v_tipo) THEN
    RAISE EXCEPTION 'El bloque % está cerrado', v_tipo;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

ALTER TABLE "DatosEntrega" ADD COLUMN "entregadoAgenciaEn" TIMESTAMP(3), ADD COLUMN "entregadoAgenciaPorId" TEXT, ADD COLUMN "costoEnvio" DECIMAL(10,2), ADD COLUMN "pagoEnvio" TEXT;
ALTER TABLE "DatosEntrega" ADD CONSTRAINT "datos_entrega_costo_envio_valido" CHECK ("costoEnvio" IS NULL OR "costoEnvio" >= 0), ADD CONSTRAINT "datos_entrega_pago_envio_valido" CHECK ("pagoEnvio" IS NULL OR "pagoEnvio" IN ('DESTINATARIO', 'PAGADO'));
CREATE OR REPLACE FUNCTION sipes_validar_transicion_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_permitida BOOLEAN := FALSE;
  v_pagado NUMERIC(10,2);
  v_adelanto NUMERIC(10,2);
BEGIN
  IF NEW.estado = OLD.estado THEN
    IF OLD.estado IN ('CANCELADO', 'ENTREGADO') THEN
      RAISE EXCEPTION 'Un pedido terminal es inmutable';
    END IF;
    RETURN NEW;
  END IF;

  v_permitida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado IN ('EN_CONFIGURACION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_CONFIGURACION' AND NEW.estado IN ('EN_RECOLECCION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_RECOLECCION' AND NEW.estado IN ('EN_REVISION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_REVISION' AND NEW.estado IN ('EN_DISENO', 'EN_RECOLECCION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_DISENO' AND NEW.estado = 'COLA_PRODUCCION' THEN TRUE
    WHEN OLD.estado = 'COLA_PRODUCCION' AND NEW.estado IN ('EN_PRODUCCION', 'EN_DISENO') THEN TRUE
    WHEN OLD.estado = 'EN_PRODUCCION' AND NEW.estado = 'LISTO_PARA_ENTREGA' THEN TRUE
    WHEN OLD.estado = 'LISTO_PARA_ENTREGA' AND NEW.estado = 'ENTREGADO' THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_permitida THEN RAISE EXCEPTION 'Transición de pedido no permitida: % -> %', OLD.estado, NEW.estado; END IF;

  IF NEW.estado = 'CANCELADO' AND CURRENT_SETTING('sipes.cancelacion_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'La cancelación debe ejecutarse mediante sipes_cancelar_pedido';
  END IF;
  IF OLD.estado = 'EN_REVISION' AND NEW.estado = 'EN_RECOLECCION'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'El retroceso requiere una reapertura autorizada';
  END IF;
  IF OLD.estado = 'COLA_PRODUCCION' AND NEW.estado = 'EN_DISENO'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'El retroceso requiere una reapertura autorizada';
  END IF;

  IF NEW.estado = 'EN_REVISION' AND (
    NOT sipes_bloque_cerrado(NEW.id, 'DISENO') OR NOT sipes_bloque_cerrado(NEW.id, 'LISTA')
  ) THEN RAISE EXCEPTION 'EN_REVISION exige Diseño y Lista cerrados'; END IF;

  IF NEW.estado = 'EN_DISENO' AND OLD.estado = 'EN_REVISION' THEN
    SELECT "montoAdelantoRequerido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'EN_DISENO exige proforma firmada y adelanto completo';
    END IF;
  END IF;
  IF NEW.estado = 'COLA_PRODUCCION' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccion" pp
      WHERE pp."pedidoId" = NEW.id AND pp.estado = 'APROBADA'
        AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pp."versionBloqueDisenoId")
        AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pp."versionBloqueListaId")
    ) THEN RAISE EXCEPTION 'COLA_PRODUCCION exige preparación aprobada sobre cierres vigentes'; END IF;
    SELECT "montoAdelantoRequerido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'COLA_PRODUCCION exige proforma vigente firmada y adelanto completo';
    END IF;
  END IF;
  IF NEW.estado = 'EN_PRODUCCION' AND NOT EXISTS (
    SELECT 1 FROM "ControlProduccion" WHERE "pedidoId" = NEW.id AND "iniciadoEn" IS NOT NULL
  ) THEN RAISE EXCEPTION 'EN_PRODUCCION exige registrar el inicio'; END IF;
  IF NEW.estado = 'LISTO_PARA_ENTREGA' AND NOT EXISTS (
    SELECT 1 FROM "ControlProduccion" WHERE "pedidoId" = NEW.id AND "finalizadoEn" IS NOT NULL
  ) THEN RAISE EXCEPTION 'LISTO_PARA_ENTREGA exige registrar la finalización'; END IF;
  IF NEW.estado = 'ENTREGADO' THEN
    IF NOT sipes_bloque_cerrado(NEW.id, 'COMERCIAL') THEN RAISE EXCEPTION 'ENTREGADO exige Comercial cerrado'; END IF;
    IF NOT EXISTS (SELECT 1 FROM "DatosEntrega" d WHERE d."pedidoId" = NEW.id AND (
      (d.modalidad = 'RECOJO_EN_LOCAL' AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['DESPACHO']::"RolUsuario"[])) OR
      (d.modalidad <> 'RECOJO_EN_LOCAL' AND d."entregadoAgenciaEn" IS NOT NULL AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]))
    )) THEN RAISE EXCEPTION 'La modalidad de entrega o el usuario no permiten confirmar el pedido'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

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
      THEN ARRAY['DESPACHO', 'RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]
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

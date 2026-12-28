-- Recepcionista y Administrador también confirman la entrega de un recojo en local (antes solo Despacho).
-- Provincia no cambia: exige la entrega a la agencia y la confirman Recepcionista o Administrador.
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
    SELECT "adelantoExigido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'EN_DISENO exige confirmación firmada y adelanto completo';
    END IF;
  END IF;
  IF NEW.estado = 'COLA_PRODUCCION' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccion" pp
      WHERE pp."pedidoId" = NEW.id AND pp.estado = 'APROBADA'
        AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pp."versionBloqueDisenoId")
        AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pp."versionBloqueListaId")
    ) THEN RAISE EXCEPTION 'COLA_PRODUCCION exige preparación aprobada sobre cierres vigentes'; END IF;
    SELECT "adelantoExigido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'COLA_PRODUCCION exige confirmación vigente firmada y adelanto completo';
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
      (d.modalidad = 'RECOJO_EN_LOCAL' AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['DESPACHO', 'RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[])) OR
      (d.modalidad <> 'RECOJO_EN_LOCAL' AND d."entregadoAgenciaEn" IS NOT NULL AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]))
    )) THEN RAISE EXCEPTION 'La modalidad de entrega o el usuario no permiten confirmar el pedido'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Reapertura desde EN_DISENO y preparación técnica (acuerdo de pedido, paso 10).
-- 1. Si el pedido estaba EN_DISENO, reabrir Lista o Diseño lo devuelve a EN_RECOLECCION (antes quedaba en EN_DISENO con los
--    bloques abiertos). Desde COLA_PRODUCCION las reaperturas ordinarias siguen bloqueadas. No se agregan estados.
-- 2. La preparación técnica anterior queda INVALIDADA (sin recuperar su aprobación) y sus partes se conservan: al crear la nueva
--    preparación se copian como "pendientes de verificación" y el diseñador debe verificarlas o corregirlas antes de enviarla.

ALTER TABLE "PreparacionProduccion" ADD COLUMN "heredaDeId" TEXT;
ALTER TABLE "PreparacionProduccion"
  ADD CONSTRAINT "PreparacionProduccion_heredaDeId_fkey" FOREIGN KEY ("heredaDeId") REFERENCES "PreparacionProduccion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PreparacionParte"
  ADD COLUMN "heredadaDeParteId" TEXT,
  ADD COLUMN "pendienteVerificacion" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "imagenPreviewCompartida" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "PreparacionParte"
  ADD CONSTRAINT "PreparacionParte_heredadaDeParteId_fkey" FOREIGN KEY ("heredadaDeParteId") REFERENCES "PreparacionParte"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "preparacion_parte_pendiente_es_heredada" CHECK (NOT "pendienteVerificacion" OR "heredadaDeParteId" IS NOT NULL);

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
    WHEN OLD.estado = 'EN_DISENO' AND NEW.estado IN ('COLA_PRODUCCION', 'EN_RECOLECCION') THEN TRUE
    WHEN OLD.estado = 'COLA_PRODUCCION' AND NEW.estado IN ('EN_PRODUCCION', 'EN_DISENO') THEN TRUE
    WHEN OLD.estado = 'EN_PRODUCCION' AND NEW.estado = 'LISTO_PARA_ENTREGA' THEN TRUE
    WHEN OLD.estado = 'LISTO_PARA_ENTREGA' AND NEW.estado = 'ENTREGADO' THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_permitida THEN RAISE EXCEPTION 'Transición de pedido no permitida: % -> %', OLD.estado, NEW.estado; END IF;

  IF NEW.estado = 'CANCELADO' AND CURRENT_SETTING('sipes.cancelacion_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'La cancelación debe ejecutarse mediante sipes_cancelar_pedido';
  END IF;
  IF OLD.estado IN ('EN_REVISION', 'EN_DISENO') AND NEW.estado = 'EN_RECOLECCION'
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

CREATE OR REPLACE FUNCTION sipes_reabrir_bloque(
  p_pedido_id TEXT, p_tipo "TipoBloque", p_usuario_id TEXT, p_motivo TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_requiere_acuse BOOLEAN := FALSE;
BEGIN
  IF p_tipo NOT IN ('DISENO', 'LISTA') THEN RAISE EXCEPTION 'Comercial no admite reapertura ordinaria'; END IF;
  IF NOT sipes_validar_rol(p_usuario_id, ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Usuario no autorizado para reabrir';
  END IF;
  IF NULLIF(BTRIM(p_motivo), '') IS NULL THEN RAISE EXCEPTION 'El motivo es obligatorio'; END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado IN ('COLA_PRODUCCION', 'EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'No se admiten reaperturas desde %', v_estado;
  END IF;
  IF NOT sipes_bloque_cerrado(p_pedido_id, p_tipo) THEN RAISE EXCEPTION 'El bloque no está cerrado'; END IF;

  SELECT (v."requiereAcuseDiseno" AND NOT EXISTS (
    SELECT 1 FROM "AcuseVersionBloque" a WHERE a."versionBloqueId" = v.id AND a.area = 'DISENO'
  )) OR EXISTS (
    SELECT 1 FROM "PreparacionProduccion" p WHERE p."pedidoId" = p_pedido_id
      AND ((p_tipo = 'LISTA' AND p."versionBloqueListaId" = v.id)
        OR (p_tipo = 'DISENO' AND p."versionBloqueDisenoId" = v.id))
  ) INTO v_requiere_acuse
  FROM "VersionBloque" v JOIN "BloquePedido" b ON b.id = v."bloqueId"
  WHERE b."pedidoId" = p_pedido_id AND b.tipo = p_tipo
  ORDER BY v.numero DESC LIMIT 1;

  UPDATE "Proforma" SET estado = 'ANULADA'
  WHERE "pedidoId" = p_pedido_id AND estado = 'BORRADOR';
  UPDATE "Proforma" SET estado = 'REEMPLAZADA'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('GENERADA', 'ENVIADA', 'FIRMADA');
  UPDATE "CostosPedido" SET estado = 'REEMPLAZADO'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('BORRADOR', 'CONFIRMADO');

  UPDATE "BloquePedido" SET estado = 'ABIERTO', "canalCierre" = NULL,
    "cerradoPorUsuarioId" = NULL, "cerradoPorEnlaceId" = NULL, "cerradoEn" = NULL,
    "reabiertoPorId" = p_usuario_id, "reabiertoEn" = CURRENT_TIMESTAMP,
    "motivoReapertura" = BTRIM(p_motivo), "requiereAcuseDiseno" = COALESCE(v_requiere_acuse, FALSE)
  WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo;

  PERFORM SET_CONFIG('sipes.reapertura_autorizada', '1', TRUE);

  UPDATE "PreparacionProduccion" SET estado = 'INVALIDADA'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('BORRADOR', 'PARA_REVISION', 'OBSERVADA', 'APROBADA');

  IF v_estado IN ('EN_REVISION', 'EN_DISENO') THEN
    UPDATE "Pedido" SET estado = 'EN_RECOLECCION' WHERE id = p_pedido_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_partes_estado() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.formato = 'PARTES' AND NEW.estado IN ('PARA_REVISION', 'APROBADA') AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM NEW.estado) THEN
    IF NOT EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND tipo = 'TELA') THEN
      RAISE EXCEPTION 'La preparación requiere al menos una parte de tela';
    END IF;
    IF EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND "imagenPreviewUrl" IS NULL) THEN
      RAISE EXCEPTION 'Cada parte requiere vista previa antes de enviar a revisión';
    END IF;
    IF EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND "pendienteVerificacion") THEN
      RAISE EXCEPTION 'Verifique o corrija las partes heredadas de la preparación anterior antes de enviar a revisión';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

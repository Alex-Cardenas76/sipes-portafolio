CREATE TYPE "TipoDocumentoComercial" AS ENUM ('PROFORMA', 'CONFIRMACION');
CREATE TYPE "CanalFirmaConfirmacion" AS ENUM ('CAPTURA', 'BOTON');

ALTER TABLE "Pedido"
 ADD COLUMN "indicacionesCliente" TEXT,
 ADD COLUMN "banderolaRegaloAnchoCm" INTEGER;

ALTER TABLE "Pedido"
 ADD CONSTRAINT "pedido_banderola_ancho" CHECK (
  "banderolaRegaloAnchoCm" IS NULL OR ("pideRegalo" AND "banderolaRegaloAnchoCm" > 0 AND "banderolaRegaloAnchoCm" <= 1000)
 );

GRANT UPDATE ("indicacionesCliente", "banderolaRegaloAnchoCm") ON TABLE public."Pedido" TO sipes_app;

ALTER TABLE "Proforma"
 ADD COLUMN "tipo" "TipoDocumentoComercial",
 ADD COLUMN "adelantoExigido" DECIMAL(10,2),
 ADD COLUMN "canalFirma" "CanalFirmaConfirmacion",
 ADD COLUMN "firmadoPorNombre" TEXT,
 ADD COLUMN "firmadoPorTelefono" TEXT;

ALTER TABLE "Proforma" DISABLE TRIGGER trg_validar_ciclo_proforma;
ALTER TABLE "Proforma" DISABLE TRIGGER trg_proteger_comercial_proforma;
ALTER TABLE "Proforma" DISABLE TRIGGER trg_validar_proforma;

DO $relleno$
DECLARE
  a_confirmacion integer;
  a_proforma integer;
BEGIN
  UPDATE "Proforma" pf SET "tipo" = 'CONFIRMACION'
  WHERE pf.estado = 'FIRMADA' OR pf."confirmadaEn" IS NOT NULL
    OR EXISTS (SELECT 1 FROM "Pago" pg WHERE pg."proformaId" = pf.id);
  GET DIAGNOSTICS a_confirmacion = ROW_COUNT;
  UPDATE "Proforma" SET "tipo" = 'PROFORMA' WHERE "tipo" IS NULL;
  GET DIAGNOSTICS a_proforma = ROW_COUNT;
  UPDATE "Proforma" SET "adelantoExigido" = "montoAdelantoRequerido";
  UPDATE "Proforma" SET "canalFirma" = 'CAPTURA' WHERE "pdfFirmadoUrl" IS NOT NULL;
  RAISE NOTICE 'Confirmación de pedido: % documentos pasan a CONFIRMACION y % quedan como PROFORMA', a_confirmacion, a_proforma;
END
$relleno$;

ALTER TABLE "Proforma"
 ALTER COLUMN "tipo" SET NOT NULL,
 ALTER COLUMN "adelantoExigido" SET NOT NULL;

ALTER TABLE "Proforma" ENABLE TRIGGER trg_validar_ciclo_proforma;
ALTER TABLE "Proforma" ENABLE TRIGGER trg_proteger_comercial_proforma;
ALTER TABLE "Proforma" ENABLE TRIGGER trg_validar_proforma;

ALTER TABLE "Proforma"
 DROP CONSTRAINT proforma_firma_coherente,
 DROP CONSTRAINT proforma_numero_coherente;

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_adelanto_exigido_valido CHECK (
    "adelantoExigido" > 0 AND "adelantoExigido" <= "montoAdelantoRequerido"
  ),
  ADD CONSTRAINT proforma_solo_confirmacion_se_firma CHECK (
    tipo = 'CONFIRMACION' OR estado <> 'FIRMADA'
  ),
  ADD CONSTRAINT proforma_firma_coherente CHECK (
    (estado = 'FIRMADA'
      AND "confirmadaPorId" IS NOT NULL AND "confirmadaEn" IS NOT NULL AND "canalFirma" IS NOT NULL
      AND (
        ("canalFirma" = 'CAPTURA' AND "pdfFirmadoUrl" IS NOT NULL)
        OR ("canalFirma" = 'BOTON'
          AND NULLIF(BTRIM("firmadoPorNombre"), '') IS NOT NULL
          AND NULLIF(BTRIM("firmadoPorTelefono"), '') IS NOT NULL)
      ))
    OR estado <> 'FIRMADA'
  );

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_numero_coherente CHECK (
    (estado = 'BORRADOR' AND "numeroCotizacion" IS NULL AND "documentoCongelado" IS NULL)
    OR estado = 'ANULADA'
    OR (estado NOT IN ('BORRADOR', 'ANULADA') AND (
      ("numeroCotizacion" IS NOT NULL AND "documentoCongelado" IS NOT NULL)
      OR ("numeroCotizacion" IS NULL AND "documentoCongelado" IS NULL)
      OR (tipo = 'CONFIRMACION' AND "numeroCotizacion" IS NULL)
    ))
  );

DROP INDEX proforma_unica_activa_por_pedido;
CREATE UNIQUE INDEX proforma_unica_activa_por_pedido_y_tipo
ON "Proforma" ("pedidoId", "tipo")
WHERE estado IN ('GENERADA', 'ENVIADA', 'FIRMADA');

CREATE INDEX "Proforma_pedidoId_tipo_estado_idx" ON "Proforma"("pedidoId", "tipo", "estado");

CREATE OR REPLACE FUNCTION sipes_validar_ciclo_proforma()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  IF NEW.tipo IS DISTINCT FROM OLD.tipo THEN
    RAISE EXCEPTION 'El tipo de documento es inmutable';
  END IF;

  IF NEW.estado = OLD.estado THEN
    IF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Un documento emitido es inmutable';
    END IF;
    RETURN NEW;
  END IF;

  v_transicion_valida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado IN ('GENERADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'GENERADA' AND NEW.estado IN ('ENVIADA', 'REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'GENERADA' AND NEW.estado IN ('FIRMADA', 'RECHAZADA') AND NEW.tipo = 'CONFIRMACION' THEN TRUE
    WHEN OLD.estado = 'ENVIADA' AND NEW.estado IN ('FIRMADA', 'RECHAZADA', 'REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'FIRMADA' AND NEW.estado IN ('REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'RECHAZADA' AND NEW.estado IN ('REEMPLAZADA', 'ANULADA') THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_transicion_valida THEN
    RAISE EXCEPTION 'Transición de documento no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;

  IF OLD.estado <> 'BORRADOR' AND (
    to_jsonb(NEW) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','adelantoExigido']
  ) IS DISTINCT FROM (
    to_jsonb(OLD) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','adelantoExigido']
  ) THEN
    RAISE EXCEPTION 'Un documento emitido no admite cambios de contenido';
  END IF;
  RETURN NEW;
END;
$$;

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
      (d.modalidad = 'RECOJO_EN_LOCAL' AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['DESPACHO']::"RolUsuario"[])) OR
      (d.modalidad <> 'RECOJO_EN_LOCAL' AND d."entregadoAgenciaEn" IS NOT NULL AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]))
    )) THEN RAISE EXCEPTION 'La modalidad de entrega o el usuario no permiten confirmar el pedido'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_produccion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_pagado NUMERIC(10,2);
  v_adelanto NUMERIC(10,2);
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = NEW."pedidoId";

  IF TG_OP = 'UPDATE' AND NEW.estado = 'INVALIDADA'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) = '1' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND v_estado <> 'EN_DISENO' THEN
    RAISE EXCEPTION 'La preparación solo se crea durante EN_DISENO';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.estado <> 'BORRADOR' THEN
    RAISE EXCEPTION 'La preparación debe crearse en BORRADOR';
  END IF;
  IF v_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'La preparación no se modifica desde Producción ni en estados terminales';
  END IF;
  IF v_estado = 'COLA_PRODUCCION'
    AND NOT (TG_OP = 'UPDATE' AND NEW.estado = 'INVALIDADA'
      AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) = '1') THEN
    RAISE EXCEPTION 'Para corregir una preparación debe volver el pedido a EN_DISENO';
  END IF;

  IF NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'DISENO', NEW."versionBloqueDisenoId")
    OR NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'LISTA', NEW."versionBloqueListaId") THEN
    RAISE EXCEPTION 'La preparación debe consumir los cierres vigentes de Diseño y Lista';
  END IF;

  SELECT "adelantoExigido" INTO v_adelanto FROM "Proforma"
  WHERE "pedidoId" = NEW."pedidoId" AND estado = 'FIRMADA'
    AND "versionBloqueDisenoId" = NEW."versionBloqueDisenoId"
    AND "versionBloqueListaId" = NEW."versionBloqueListaId";
  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
    RAISE EXCEPTION 'La preparación exige confirmación vigente firmada y adelanto completo';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId"
      OR NEW.numero IS DISTINCT FROM OLD.numero
      OR NEW."versionBloqueDisenoId" IS DISTINCT FROM OLD."versionBloqueDisenoId"
      OR NEW."versionBloqueListaId" IS DISTINCT FROM OLD."versionBloqueListaId"
      OR NEW."creadoPorId" IS DISTINCT FROM OLD."creadoPorId"
      OR NEW.formato IS DISTINCT FROM OLD.formato THEN
      RAISE EXCEPTION 'La identidad y fuentes de una preparación son inmutables';
    END IF;
    IF NEW.estado <> OLD.estado THEN
      v_transicion_valida := CASE
        WHEN OLD.estado = 'BORRADOR' AND NEW.estado = 'PARA_REVISION' THEN TRUE
        WHEN OLD.estado = 'PARA_REVISION' AND NEW.estado IN ('OBSERVADA', 'APROBADA') THEN TRUE
        WHEN OLD.estado = 'OBSERVADA' AND NEW.estado = 'PARA_REVISION' THEN TRUE
        ELSE FALSE
      END;
      IF NOT v_transicion_valida THEN
        RAISE EXCEPTION 'Transición de preparación no permitida: % -> %', OLD.estado, NEW.estado;
      END IF;
    END IF;
  END IF;

  IF NOT sipes_validar_rol(NEW."creadoPorId", ARRAY['DISENO','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Solo Diseño o Administración pueden crear una preparación';
  END IF;
  IF NEW.estado = 'PARA_REVISION' AND NOT sipes_validar_rol(
    NEW."enviadoPorId", ARRAY['DISENO','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'El envío a revisión requiere un actor de Diseño';
  END IF;
  IF NEW.estado IN ('OBSERVADA', 'APROBADA') AND NOT sipes_validar_rol(
    NEW."revisadoPorId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'La revisión de la preparación corresponde a Recepción';
  END IF;
  IF NEW.estado = 'APROBADA' AND NEW.formato = 'LEGADO' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccionDetalle"
      WHERE "preparacionProduccionId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'La preparación aprobada necesita al menos un detalle por diseño';
    END IF;
    IF EXISTS (
      SELECT DISTINCT p."disenoId"
      FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId" AND p."disenoId" IS NOT NULL
      EXCEPT
      SELECT d."disenoId" FROM "PreparacionProduccionDetalle" d
      WHERE d."preparacionProduccionId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'Falta detalle técnico para un diseño usado por las prendas';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION sipes_validar_pago()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_subtotal NUMERIC(10,2);
  v_pagado NUMERIC(10,2);
  v_original "Pago"%ROWTYPE;
BEGIN
  PERFORM 1 FROM "Pedido" WHERE id = NEW."pedidoId" FOR UPDATE;
  IF (SELECT estado FROM "Pedido" WHERE id = NEW."pedidoId") IN ('CANCELADO', 'ENTREGADO') THEN
    RAISE EXCEPTION 'No se admiten pagos en un pedido terminal';
  END IF;
  IF NOT sipes_validar_rol(NEW."registradoPorId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]) THEN
    IF NOT sipes_validar_rol(NEW."registradoPorId", ARRAY['DESPACHO']::"RolUsuario"[])
      OR NEW."anulaAPagoId" IS NOT NULL
      OR NOT EXISTS (
        SELECT 1 FROM "Pedido" p JOIN "DatosEntrega" d ON d."pedidoId" = p.id
        WHERE p.id = NEW."pedidoId" AND p.estado = 'LISTO_PARA_ENTREGA' AND d.modalidad = 'RECOJO_EN_LOCAL'
      ) THEN
      RAISE EXCEPTION 'Despacho solo puede registrar pagos de pedidos listos para recojo en local';
    END IF;
  END IF;

  IF NEW."anulaAPagoId" IS NOT NULL THEN
    SELECT * INTO v_original FROM "Pago" WHERE id = NEW."anulaAPagoId";
    IF NOT FOUND OR v_original."pedidoId" <> NEW."pedidoId" THEN
      RAISE EXCEPTION 'La anulación debe referirse a un pago del mismo pedido';
    END IF;
    IF v_original."anulaAPagoId" IS NOT NULL THEN
      RAISE EXCEPTION 'Una anulación no se puede anular';
    END IF;
    IF EXISTS (SELECT 1 FROM "Pago" WHERE "anulaAPagoId" = v_original.id) THEN
      RAISE EXCEPTION 'El pago ya fue anulado';
    END IF;
    IF NEW.monto <> -v_original.monto OR NEW."proformaId" <> v_original."proformaId" THEN
      RAISE EXCEPTION 'La anulación debe compensar exactamente el pago original';
    END IF;
    RETURN NEW;
  END IF;

  SELECT subtotal INTO v_subtotal FROM "Proforma"
  WHERE id = NEW."proformaId" AND "pedidoId" = NEW."pedidoId" AND estado = 'FIRMADA';
  IF v_subtotal IS NULL THEN
    RAISE EXCEPTION 'El pago requiere una confirmación firmada del mismo pedido';
  END IF;

  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_pagado + NEW.monto > v_subtotal THEN
    RAISE EXCEPTION 'El pago supera el subtotal pendiente';
  END IF;
  RETURN NEW;
END;
$$;

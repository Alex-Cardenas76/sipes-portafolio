-- Proforma y confirmación leen de una versión de costos confirmada, y la aceptación del cliente se registra con su
-- fecha y su canal (acuerdo de pedido, paso 5).

CREATE TYPE "CanalAceptacion" AS ENUM ('WHATSAPP', 'LLAMADA', 'PRESENCIAL', 'OTRO');

ALTER TABLE "Proforma"
  ADD COLUMN "costosId" TEXT,
  ADD COLUMN "fechaAceptacion" TIMESTAMP(3),
  ADD COLUMN "canalAceptacion" "CanalAceptacion";

ALTER TABLE "Proforma"
  ADD CONSTRAINT "Proforma_costosId_fkey" FOREIGN KEY ("costosId") REFERENCES "CostosPedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Proforma_costosId_idx" ON "Proforma"("costosId");

-- Los documentos nuevos exigen costos; NOT VALID no revisa las filas anteriores a esta migración.
ALTER TABLE "Proforma" ADD CONSTRAINT proforma_exige_costos CHECK ("costosId" IS NOT NULL) NOT VALID;

-- Un descuento resta: su importe es negativo.
ALTER TABLE "ProformaItem" DROP CONSTRAINT proforma_item_subtotal_calculado;
ALTER TABLE "ProformaItem"
  ADD CONSTRAINT proforma_item_subtotal_calculado CHECK (
    subtotal = CASE WHEN tipo = 'DESCUENTO' THEN -ROUND(cantidad * "precioUnitario", 2) ELSE ROUND(cantidad * "precioUnitario", 2) END
  );

-- Aceptación del cliente. Desde el 2026-11-11 exige nombre, DNI, fecha y canal con cualquier medio; la captura es opcional.
-- Las aceptaciones anteriores conservan las reglas con las que se registraron.
ALTER TABLE "Proforma" DROP CONSTRAINT proforma_firma_coherente;
ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_firma_coherente CHECK (
    estado <> 'FIRMADA'
    OR (
      "confirmadaPorId" IS NOT NULL AND "confirmadaEn" IS NOT NULL AND "canalFirma" IS NOT NULL
      AND (
        (
          "confirmadaEn" >= TIMESTAMP '2026-11-11 00:00:00'
          AND NULLIF(BTRIM("firmadoPorNombre"), '') IS NOT NULL AND "firmadoPorDni" IS NOT NULL
          AND "fechaAceptacion" IS NOT NULL AND "canalAceptacion" IS NOT NULL
          AND ("canalFirma" <> 'CAPTURA' OR "pdfFirmadoUrl" IS NOT NULL)
        )
        OR (
          "confirmadaEn" < TIMESTAMP '2026-11-11 00:00:00'
          AND (
            ("canalFirma" = 'CAPTURA' AND "pdfFirmadoUrl" IS NOT NULL)
            OR ("canalFirma" = 'BOTON'
              AND NULLIF(BTRIM("firmadoPorNombre"), '') IS NOT NULL
              AND (
                "firmadoPorDni" IS NOT NULL
                OR (NULLIF(BTRIM("firmadoPorTelefono"), '') IS NOT NULL AND "confirmadaEn" < TIMESTAMP '2026-11-10 00:00:00')
              ))
          )
        )
      )
    )
  );
ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_aceptacion_fecha_valida CHECK (
    "fechaAceptacion" IS NULL OR ("confirmadaEn" IS NOT NULL AND "fechaAceptacion" <= "confirmadaEn")
  );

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
    IF OLD.estado = 'FIRMADA' AND OLD."canalFirma" = 'BOTON' AND OLD."pdfFirmadoUrl" IS NULL
      AND NEW."pdfFirmadoUrl" IS NOT NULL
      AND (to_jsonb(NEW) - 'pdfFirmadoUrl') IS NOT DISTINCT FROM (to_jsonb(OLD) - 'pdfFirmadoUrl') THEN
      RETURN NEW;
    END IF;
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
    to_jsonb(NEW) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','firmadoPorDni','adelantoExigido','fechaAceptacion','canalAceptacion']
  ) IS DISTINCT FROM (
    to_jsonb(OLD) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','firmadoPorDni','adelantoExigido','fechaAceptacion','canalAceptacion']
  ) THEN
    RAISE EXCEPTION 'Un documento emitido no admite cambios de contenido';
  END IF;
  RETURN NEW;
END;
$$;

-- El documento usa la misma versión de costos: confirmada, del mismo pedido, con los mismos cierres e importes.
CREATE OR REPLACE FUNCTION sipes_validar_costos_documento() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_costos "CostosPedido"%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW."costosId" IS DISTINCT FROM OLD."costosId" THEN
      RAISE EXCEPTION 'La versión de costos de un documento es inmutable';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW."costosId" IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO v_costos FROM "CostosPedido" WHERE id = NEW."costosId";
  IF NOT FOUND OR v_costos."pedidoId" <> NEW."pedidoId" THEN
    RAISE EXCEPTION 'Los costos del documento no pertenecen al pedido';
  END IF;
  IF v_costos.estado <> 'CONFIRMADO' THEN
    RAISE EXCEPTION 'El documento exige unos costos confirmados';
  END IF;
  IF v_costos."versionBloqueDisenoId" <> NEW."versionBloqueDisenoId" OR v_costos."versionBloqueListaId" <> NEW."versionBloqueListaId"
    OR v_costos.subtotal <> NEW.subtotal OR v_costos."porcentajeAdelanto" <> NEW."porcentajeAdelanto"
    OR v_costos."montoAdelantoRequerido" <> NEW."montoAdelantoRequerido" THEN
    RAISE EXCEPTION 'El documento debe usar los cierres, el total y el adelanto de sus costos';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_costos_documento BEFORE INSERT OR UPDATE ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_costos_documento();

CREATE OR REPLACE FUNCTION sipes_validar_ciclo_costos() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Una versión de costos no se elimina';
  END IF;
  IF NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId" OR NEW."version" IS DISTINCT FROM OLD."version" THEN
    RAISE EXCEPTION 'El pedido y la versión de los costos son inmutables';
  END IF;
  IF NEW.estado = OLD.estado THEN
    IF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Una versión de costos confirmada o reemplazada es inmutable';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT (
    (OLD.estado = 'BORRADOR' AND NEW.estado IN ('CONFIRMADO', 'REEMPLAZADO'))
    OR (OLD.estado = 'CONFIRMADO' AND NEW.estado = 'REEMPLAZADO')
  ) THEN
    RAISE EXCEPTION 'Transición de costos no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;
  IF OLD.estado = 'CONFIRMADO' AND NEW.estado = 'REEMPLAZADO'
    AND EXISTS (SELECT 1 FROM "Proforma" WHERE "costosId" = NEW.id AND estado = 'FIRMADA') THEN
    RAISE EXCEPTION 'Los costos aceptados por el cliente están protegidos; un cambio exige reabrir Lista o Diseño';
  END IF;
  IF OLD.estado <> 'BORRADOR' AND (to_jsonb(NEW) - 'estado') IS DISTINCT FROM (to_jsonb(OLD) - 'estado') THEN
    RAISE EXCEPTION 'Al reemplazar una versión de costos solo cambia su estado';
  END IF;
  IF NEW.estado = 'CONFIRMADO' THEN
    IF EXISTS (SELECT 1 FROM "CostosPedidoItem" WHERE "costosId" = NEW.id AND "pendienteRevision") THEN
      RAISE EXCEPTION 'Resuelva los ajustes pendientes de revisión antes de confirmar los costos';
    END IF;
    IF NEW.subtotal IS DISTINCT FROM (SELECT COALESCE(SUM(subtotal), 0) FROM "CostosPedidoItem" WHERE "costosId" = NEW.id) THEN
      RAISE EXCEPTION 'El subtotal de los costos no coincide con la suma de sus ítems';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

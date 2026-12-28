-- La firma de la confirmación con el botón pasa a ser el nombre y el DNI del cliente (antes nombre y teléfono).
-- Las firmas anteriores (antes del 2026-11-10) conservan el teléfono; las nuevas exigen el DNI de 8 dígitos.
-- Además, un documento FIRMADA con el botón admite fijar una sola vez el PDF firmado que sube el frontend.
ALTER TABLE "Proforma" ADD COLUMN "firmadoPorDni" TEXT;

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_dni_firma_valido CHECK ("firmadoPorDni" IS NULL OR "firmadoPorDni" ~ '^[0-9]{8}$');

ALTER TABLE "Proforma" DROP CONSTRAINT proforma_firma_coherente;
ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_firma_coherente CHECK (
    (estado = 'FIRMADA'
      AND "confirmadaPorId" IS NOT NULL AND "confirmadaEn" IS NOT NULL AND "canalFirma" IS NOT NULL
      AND (
        ("canalFirma" = 'CAPTURA' AND "pdfFirmadoUrl" IS NOT NULL)
        OR ("canalFirma" = 'BOTON'
          AND NULLIF(BTRIM("firmadoPorNombre"), '') IS NOT NULL
          AND (
            "firmadoPorDni" IS NOT NULL
            OR (NULLIF(BTRIM("firmadoPorTelefono"), '') IS NOT NULL AND "confirmadaEn" < TIMESTAMP '2026-11-10 00:00:00')
          ))
      ))
    OR estado <> 'FIRMADA'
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
    to_jsonb(NEW) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','firmadoPorDni','adelantoExigido']
  ) IS DISTINCT FROM (
    to_jsonb(OLD) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','firmadoPorDni','adelantoExigido']
  ) THEN
    RAISE EXCEPTION 'Un documento emitido no admite cambios de contenido';
  END IF;
  RETURN NEW;
END;
$$;
